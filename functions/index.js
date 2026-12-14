'use strict';
const {initializeApp} = require('firebase-admin/app');
const {getFirestore, FieldValue, Timestamp} = require('firebase-admin/firestore');
const {onCall, HttpsError} = require('firebase-functions/v2/https');
const {onSchedule} = require('firebase-functions/v2/scheduler');
const {defineSecret, defineString, defineBoolean} = require('firebase-functions/params');
const {createHmac} = require('node:crypto');
initializeApp();
const db = getFirestore();
const secret = defineSecret('TERRACLE_RATE_LIMIT_SECRET');
const notifyTo = defineString('TERRACLE_NOTIFY_TO', {default: ''});
const mailEnabled = defineBoolean('TERRACLE_MAIL_ENABLED', {default: false});
const REGION = 'asia-northeast3';
const ORIGINS = ['https://terracle.im','https://www.terracle.im','https://kr.terracle.im','https://en.terracle.im','https://cn.terracle.im','https://jyhome1228-cyber.github.io'];
const PUBLIC = {region:REGION,cors:ORIGINS,enforceAppCheck:true,secrets:[secret],maxInstances:4,concurrency:20,timeoutSeconds:20};
const ADMIN = {region:REGION,cors:ORIGINS,maxInstances:2,timeoutSeconds:20};
const TYPES = ['product','technology','partnership','investment','other'];
const STATUS = ['new','read','in_progress','done'];
const PAGES = ['home','about','technology','monomer','blacktio2','service','news','contact','meeting','recruit'];
const LANGS = ['ko','en','zh'];
const DEVICES = ['desktop','mobile','tablet','other'];
const SOURCES = ['direct','search','social','referral','campaign','other'];
const uuid = /^[a-f0-9]{8}-[a-f0-9]{4}-[1-8][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;
function str(v,max,min=0) {
  if(typeof v !== 'string') throw new HttpsError('invalid-argument','Invalid text.');
  const s=v.trim();
  if(s.length<min || s.length>max) throw new HttpsError('invalid-argument','Invalid text length.');
  return s;
}
function choice(v,list) { if(!list.includes(v)) throw new HttpsError('invalid-argument','Invalid selection.'); return v; }
function id(v) { if(typeof v!=='string'||!uuid.test(v)) throw new HttpsError('invalid-argument','Invalid ID.'); return v.toLowerCase(); }
function dayKey(ms=Date.now()) { return new Date(ms+9*3600000).toISOString().slice(0,10); }
function expiry(days) { return Timestamp.fromMillis(Date.now()+days*86400000); }
function hash(s) { return createHmac('sha256',secret.value()).update(s).digest('hex'); }
function recipients() {
  if(!mailEnabled.value()) return [];
  return notifyTo.value().split(',').map(x=>x.trim()).filter(x=>/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(x)).slice(0,10);
}
function queue(tx,key,subject,text) {
  const to=recipients();
  if(to.length) tx.create(db.collection('mail').doc(key),{to,message:{subject,text}});
}
async function rate(request,kind,cap,minutes) {
  // Raw IP is used transiently; only a rotating HMAC and a counter are persisted.
  const slot=Math.floor(Date.now()/(minutes*60000));
  const ip=request.rawRequest.ip || 'unknown';
  const ref=db.collection('rateLimits').doc(hash(kind+':'+slot+':'+ip));
  await db.runTransaction(async tx=>{
    const s=await tx.get(ref),n=s.exists?(s.data().count||0):0;
    if(n>=cap) throw new HttpsError('resource-exhausted','Too many requests. Please try again later.');
    tx.set(ref,{count:n+1,expireAt:expiry(2)});
  });
}
async function requireAdmin(req) {
  if(!req.auth) throw new HttpsError('unauthenticated','Sign in required.');
  const a=await db.collection('admins').doc(req.auth.uid).get();
  if(!a.exists||a.data().active!==true) throw new HttpsError('permission-denied','Administrator required.');
  return req.auth.uid;
}
exports.submitInquiry=onCall(PUBLIC,async req=>{
  const d=req.data||{}, key=id(d.id);
  if(d.consent!==true || d.privacyVersion!=='2026-12-15-v1') throw new HttpsError('invalid-argument','Consent required.');
  const name=str(d.name,100,1),phone=str(d.phone,40,3),email=str(d.email,254,3),message=str(d.message,5000,1);
  if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new HttpsError('invalid-argument','Invalid email.');
  const type=choice(d.type,TYPES),lang=choice(d.lang,LANGS);
  const ref=db.collection('inquiries').doc(key),day=dayKey();
  const fingerprint=hash(JSON.stringify({name,phone,email,message,type,lang}));
  await rate(req,'inquiry',8,60);
  await db.runTransaction(async tx=>{
    const existing=await tx.get(ref);
    if(existing.exists){
      if(existing.data().fingerprint!==fingerprint) throw new HttpsError('already-exists','Request ID already used.');
      return;
    }
    tx.create(ref,{name,phone,email,message,type,lang,status:'new',note:'',createdAt:FieldValue.serverTimestamp(),updatedAt:FieldValue.serverTimestamp(),day,consent:true,privacyVersion:d.privacyVersion,fingerprint});
    tx.set(db.collection('dailyStats').doc(day),{day,inquiries:FieldValue.increment(1)},{merge:true});
    queue(tx,'inquiry-'+key,'[Terracle] 신규 홈페이지 문의','신규 '+type+' 문의가 접수되었습니다. 개인정보 보호를 위해 내용은 관리자 페이지에서 확인해 주세요.\nhttps://terracle.im/admin/');
  });
  return {ok:true,id:key};
});
exports.recordVisit=onCall(PUBLIC,async req=>{
  const d=req.data||{},key=id(d.id),sid=id(d.session),event=choice(d.event,['page_view','meeting_click']);
  const page=choice(d.page,PAGES),lang=choice(d.lang,LANGS),device=choice(d.device,DEVICES),source=choice(d.source,SOURCES);
  if(d.consent!==true) throw new HttpsError('invalid-argument','Analytics consent required.');
  await rate(req,'visit',180,15);
  const day=dayKey(), session=hash('session:'+day+':'+sid), log=db.collection('visitLogs').doc(key),
    sessionRef=db.collection('visitSessions').doc(session),stats=db.collection('dailyStats').doc(day);
  await db.runTransaction(async tx=>{
    const old=await tx.get(log);
    if(old.exists) return;
    const seen=await tx.get(sessionRef);
    const delta={day};
    if(event==='page_view'){
      delta.pageViews=FieldValue.increment(1);
      delta.byPage={[page]:FieldValue.increment(1)};
      delta.byLanguage={[lang]:FieldValue.increment(1)};
      delta.byDevice={[device]:FieldValue.increment(1)};
      delta.bySource={[source]:FieldValue.increment(1)};
      if(!seen.exists){
        delta.sessions=FieldValue.increment(1);
        tx.create(sessionRef,{day,expireAt:expiry(2)});
      }
    } else {delta.meetingClicks=FieldValue.increment(1);}
    tx.create(log,{day,session:session.slice(0,16),event,page,lang,device,source,createdAt:FieldValue.serverTimestamp(),expireAt:expiry(30)});
    tx.set(stats,delta,{merge:true});
  });
  return {ok:true};
});
exports.updateInquiry=onCall(ADMIN,async req=>{
  const uid=await requireAdmin(req),d=req.data||{},key=id(d.id),status=choice(d.status,STATUS),note=str(d.note,3000);
  const ref=db.collection('inquiries').doc(key);
  await db.runTransaction(async tx=>{
    const snap=await tx.get(ref);
    if(!snap.exists) throw new HttpsError('not-found','Inquiry not found.');
    const old=snap.data();
    if(old.status===status&&old.note===note)return;
    tx.update(ref,{status,note,updatedAt:FieldValue.serverTimestamp(),updatedBy:uid});
    tx.create(ref.collection('audit').doc(),{previousStatus:old.status,status,noteChanged:old.note!==note,actor:uid,createdAt:FieldValue.serverTimestamp()});
  });
  return {ok:true};
});
exports.dailyReport=onSchedule({region:REGION,schedule:'0 9 * * *',timeZone:'Asia/Seoul',retryCount:3,maxInstances:1,timeoutSeconds:60},async event=>{
  const scheduled=Date.parse(event.scheduleTime||'');
  const day=dayKey((Number.isFinite(scheduled)?scheduled:Date.now())-86400000), statsRef=db.collection('dailyStats').doc(day), report=db.collection('reports').doc(day);
  const pending=await db.collection('inquiries').where('status','in',['new','read','in_progress']).count().get();
  await db.runTransaction(async tx=>{
    const [existing,stats]=await Promise.all([tx.get(report),tx.get(statsRef)]);
    if(existing.exists) return;
    const s=stats.data()||{};
    const counts={day,sessions:s.sessions||0,pageViews:s.pageViews||0,inquiries:s.inquiries||0,meetingClicks:s.meetingClicks||0,pending:pending.data().count,byPage:s.byPage||{},byLanguage:s.byLanguage||{},byDevice:s.byDevice||{},bySource:s.bySource||{}};
    tx.create(report,{...counts,createdAt:FieldValue.serverTimestamp()});
    const top=Object.entries(counts.byPage).sort((a,b)=>b[1]-a[1]).slice(0,5).map(([k,v])=>k+': '+v).join('\n')||'없음';
    const langs=Object.entries(counts.byLanguage).map(([k,v])=>k+': '+v).join('\n')||'없음';
    const sources=Object.entries(counts.bySource).map(([k,v])=>k+': '+v).join('\n')||'없음';
    queue(tx,'daily-'+day,'[Terracle] '+day+' 홈페이지 운영 보고','날짜: '+day+'\n동의 방문 세션: '+counts.sessions+'\n페이지 조회: '+counts.pageViews+'\n신규 문의: '+counts.inquiries+'\n현재 미처리: '+counts.pending+'\n미팅 링크 클릭: '+counts.meetingClicks+'\n주요 페이지:\n'+top+'\n언어별 조회:\n'+langs+'\n유입 분류:\n'+sources+'\nhttps://terracle.im/admin/');
  });
});
