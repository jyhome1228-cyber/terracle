import {features} from './terracle-features.js?v=4';
let store;
if(features.inquiries||features.analytics){
  try{
    const [{db},sdk]=await Promise.all([import('./terracle-firebase.js?v=4'),import('https://www.gstatic.com/firebasejs/13.5.0/firebase-firestore.js')]);
    store={db,...sdk};
  }catch{/* Preserve the original email form when initialization fails. */}
}
function write(collection,id,data){
  const {db,doc,setDoc,serverTimestamp}=store;
  return setDoc(doc(db,collection,id),{...data,createdAt:serverTimestamp()});
}
const kstDay=()=>new Date(Date.now()+9*3600000).toISOString().slice(0,10);
const query=new URLSearchParams((document.documentElement.dataset.route||location.search));
const lang=['en','zh'].includes(query.get('lang'))?query.get('lang'):'ko';
const content={
 ko:{heading:'개인정보 수집·이용 안내',privacy:'문의 접수와 회신을 위해 이름, 연락처, 이메일, 문의 유형 및 내용을 서버에 저장합니다. 문의 처리 및 후속 대응 목적에 한해 접근 권한이 있는 담당자가 사용하며, 목적 달성 후 관련 법령과 회사의 개인정보 처리방침에 따라 파기합니다. 동의를 거부할 수 있으나 온라인 문의 접수가 제한됩니다.',agree:'개인정보 수집 및 이용에 동의합니다.',submit:'문의 접수하기',ready:'문의 접수 후 담당자가 확인하여 회신드립니다.',sending:'문의 접수 중입니다.',success:'문의가 접수되었습니다. 담당자가 확인 후 회신드리겠습니다.',fail:'문의 접수 결과를 확인하지 못했습니다. 입력 내용은 유지됩니다. 다시 시도해 주세요.',email:'직접 이메일로 문의',consent:'선택 전에는 페이지와 언어별 조회수만 집계합니다. 동의하면 기기·유입 유형과 무작위 브라우저·방문 ID로 순방문과 미팅 클릭도 집계합니다. 거부하면 이후 집계를 중단합니다.',yes:'동의',no:'거부',settings:'방문 통계 설정'},
 en:{heading:'Personal information collection and use',privacy:'Your name, contact number, email, inquiry type and message are stored on the server to receive and respond to inquiries. Only authorized staff use these data for inquiry handling and follow-up. Data are deleted after the purpose is fulfilled, in accordance with applicable laws and company privacy policy. You may refuse consent, but online inquiry submission will be unavailable.',agree:'I consent to collection and use of personal information.',submit:'Submit inquiry',ready:'Our team will review and respond to your inquiry.',sending:'Submitting your inquiry.',success:'Your inquiry has been received. Our team will respond.',fail:'Submission could not be confirmed. Your entries are retained. Please try again.',email:'Contact by email directly',consent:'Before you choose, we count page views by page and language only. Allow optional browser and session IDs, device and source categories, and meeting clicks. Declining stops further counts.',yes:'Allow',no:'Decline',settings:'Visitor statistics settings'},
 zh:{heading:'个人信息收集与使用说明',privacy:'为受理及回复咨询，我们将在服务器保存您的姓名、联系方式、电子邮箱、咨询类型和内容。仅授权工作人员可为处理咨询及后续沟通使用相关信息，目的达成后将依照适用法律及公司隐私政策删除。您可以拒绝同意，但将无法在线提交咨询。',agree:'我同意收集及使用个人信息。',submit:'提交咨询',ready:'工作人员将确认并回复您的咨询。',sending:'正在提交咨询。',success:'咨询已提交，工作人员将确认并回复。',fail:'无法确认提交结果。已保留输入内容，请重试。',email:'直接发送电子邮件',consent:'选择前仅按页面和语言统计浏览量。同意后使用随机浏览器和会话标识统计访客、设备类别、来源及会议点击。拒绝后停止统计。',yes:'同意',no:'拒绝',settings:'访客统计设置'}
}[lang];
const allowed=['about','technology','monomer','blacktio2','service','news','contact','meeting','recruit'];
const page=allowed.includes(query.get('page'))?query.get('page'):'home';
function setupInquiry(){
  if(!store||!features.inquiries)return;
  const form=document.getElementById('tcContactForm');
  if(!form||form.dataset.serverReady)return;
  const consent=document.getElementById('tc-contact-agree'),notice=document.getElementById('tc-contact-privacy'),btn=form.querySelector('[type="submit"]'),feedback=document.getElementById('tcContactFeedback');
  if(!consent||!notice||!btn||!feedback)return;
  const title=document.createElement('strong');title.textContent=content.heading;
  const p=document.createElement('p');p.textContent=content.privacy;
  notice.replaceChildren(title,p);notice.dataset.noTranslate='true';
  const label=form.querySelector('.tc-contact-agree span');if(label){label.textContent=content.agree;label.dataset.noTranslate='true'}
  btn.textContent=content.submit;btn.dataset.noTranslate='true';
  feedback.textContent=content.ready;feedback.dataset.noTranslate='true';consent.checked=false;
  const email=document.createElement('a');email.href='mailto:info@terracle.im';email.textContent=content.email;email.dataset.noTranslate='true';email.style.cssText='display:inline-block;margin-top:8px;font-size:13px;text-decoration:underline';feedback.after(email);
  const limits={name:100,phone:40,email:254,message:5000};for(const [name,max] of Object.entries(limits)){const el=form.elements.namedItem(name);if(el)el.maxLength=max}
  feedback.setAttribute('aria-live','polite');form.dataset.serverReady='true';
  let busy=false,requestId='',lastPayload='';
  form.addEventListener('submit',async e=>{
    e.preventDefault();e.stopImmediatePropagation();
    if(busy||!form.reportValidity()||!consent.checked)return;
    const data=new FormData(form),payload={name:String(data.get('name')||'').trim(),phone:String(data.get('phone')||'').trim(),email:String(data.get('email')||'').trim(),type:String(data.get('type')||''),message:String(data.get('message')||'').trim(),lang,consent:true,privacyVersion:'2026-12-15-v1'};
    const json=JSON.stringify(payload);if(json!==lastPayload||!requestId){requestId=crypto.randomUUID();lastPayload=json}
    busy=true;btn.disabled=true;feedback.textContent=content.sending;
    const slow=setTimeout(()=>{
      feedback.textContent=({ko:'서버 응답을 기다리고 있습니다. 아직 접수가 확인되지 않았습니다. 중복 제출을 피하려면 이 창을 유지해 주세요.',en:'Waiting for the server. Receipt is not confirmed yet. Please keep this page open to avoid duplicate submissions.',zh:'正在等待服务器响应，尚未确认收件。请保持此页面打开，避免重复提交。'})[lang];
    },12000);
    try{await write('inquiries',requestId,{...payload,status:'new',note:''});feedback.textContent=content.success;form.reset();requestId='';lastPayload=''}
    catch{feedback.textContent=content.fail}
    finally{clearTimeout(slow);busy=false;btn.disabled=false}
  },true);
}
const consentKey='terracle-analytics-consent-v2',sessionKey='terracle-analytics-session-v1',sourceKey='terracle-analytics-source-v1';
const get=(store,key)=>{try{return store.getItem(key)}catch{return null}};
const put=(store,key,value)=>{try{store.setItem(key,value)}catch{}};
let memoryChoice=null,sessionId='',initialSource='',sentPage=false;
function doNotTrack(){return navigator.globalPrivacyControl===true||navigator.doNotTrack==='1'||window.doNotTrack==='1'}
function sourceCategory(){
  const incoming=new URLSearchParams(location.search);
  if(incoming.has('utm_source')||incoming.has('utm_medium'))return 'campaign';
  try{const u=new URL(document.referrer),h=u.hostname.toLowerCase();if(h===location.hostname||/(^|\.)terracle\.im$/.test(h))return 'direct';if(/(^|\.)(google\.[a-z.]+|naver\.com|daum\.net|bing\.com|duckduckgo\.com|baidu\.com|yahoo\.com)$/.test(h))return 'search';if(/(^|\.)(linkedin\.com|youtube\.com|facebook\.com|instagram\.com|x\.com|twitter\.com|t\.co|kakao\.com)$/.test(h))return 'social';return 'referral'}catch{return 'direct'}
}
function deviceCategory(){const ua=navigator.userAgent||'';return /iPad|Tablet|Android(?!.*Mobile)/i.test(ua)||(/Macintosh/.test(ua)&&navigator.maxTouchPoints>1)?'tablet':/Mobi|iPhone|Android/i.test(ua)?'mobile':'desktop'}
function choice(){try{return memoryChoice||get(localStorage,consentKey)||(get(localStorage,'terracle-analytics-consent-v1')==='no'?'no':null)}catch{return memoryChoice}}
function canTrack(){return features.analytics&&!doNotTrack()&&choice()==='yes'}
const visitorKey='terracle-analytics-visitor-v2',activityKey='terracle-analytics-activity-v2';
function trackingIds(){
 if(choice()!=='yes')return {};
 let v=get(localStorage,visitorKey);if(!v){v=crypto.randomUUID();put(localStorage,visitorKey,v)}
 const now=Date.now();let session;try{session=JSON.parse(get(sessionStorage,activityKey)||'null')}catch{}
 if(!session||now-session.last>1800000)session={id:crypto.randomUUID(),last:now};session.last=now;put(sessionStorage,activityKey,JSON.stringify(session));return {visitor:v,session:session.id};
}
async function record(event){
  if(!store||!features.analytics||doNotTrack()||choice()==='no')return false;
  if(!canTrack()){
    if(event!=='page_view')return false;
    try{
      await write('anonymousVisits',crypto.randomUUID(),{event,page,lang,device:'other',source:'other'});
      return true;
    }catch(e){console.warn('Terracle page count unavailable',e?.code);return false}
  }
  try{const id=crypto.randomUUID(),data={event,page,lang,device:deviceCategory(),source:sourceCategory()};const ids=trackingIds();try{await write('anonymousVisits',id,{...data,...ids})}catch(e){if(e?.code==='permission-denied'&&ids.visitor){console.warn('Terracle visitor fields rejected: check published Firestore rules');throw e}else throw e}return true}catch(e){console.warn('Terracle statistics write failed:',e?.code||'connection-error');return false}
}
function pageView(){if(!doNotTrack()&&choice()!=='no'&&!sentPage){sentPage=true;void record('page_view').then(ok=>{if(!ok)sentPage=false})}}
function banner(){
  if(!features.analytics||doNotTrack()||document.getElementById('tc-analytics-consent'))return;
  const box=document.createElement('aside');box.id='tc-analytics-consent';box.setAttribute('role','region');box.setAttribute('aria-label',content.settings);box.dataset.noTranslate='true';
  box.style.cssText='position:fixed;bottom:16px;left:16px;right:16px;max-width:570px;z-index:1200;padding:18px;background:#111719;border:1px solid #455658;color:#fff;box-shadow:0 4px 24px #0005;font:14px/1.6 Pretendard,Arial,sans-serif';
  const p=document.createElement('p');p.textContent=content.consent;p.style.margin='0 0 12px';box.append(p);
  for(const [value,text] of [['yes',content.yes],['no',content.no]]){
    const b=document.createElement('button');b.type='button';b.textContent=text;b.style.cssText='background:#fff;color:#111;border:0;padding:9px 18px;cursor:pointer;margin-right:8px;font:inherit';b.addEventListener('click',()=>{memoryChoice=value;try{put(localStorage,consentKey,value)}catch{}box.remove();if(value==='yes'){pageView()}else{try{sessionStorage.removeItem(sessionKey+':'+kstDay());sessionStorage.removeItem(sourceKey);sessionStorage.removeItem(activityKey);localStorage.removeItem(visitorKey)}catch{}sessionId='';initialSource=''}});box.append(b)
  }
  document.body.append(box);
}
function setupAnalytics(){
  if(!store||!features.analytics||doNotTrack())return;
  pageView();
  // Keep optional visitor tracking opt-in via the existing footer settings.
  const footer=document.querySelector('#tc-compact-footer')||document.querySelector('footer');
  if(footer&&!document.getElementById('tc-analytics-settings')){
    const b=document.createElement('button');b.id='tc-analytics-settings';b.type='button';b.textContent=content.settings;b.dataset.noTranslate='true';b.style.cssText='display:block;margin:12px auto;background:transparent;color:inherit;border:0;text-decoration:underline;font:inherit;font-size:12px;cursor:pointer';b.addEventListener('click',banner);footer.append(b);const info=document.createElement('small');info.dataset.noTranslate='true';info.style.cssText='display:block;text-align:center;font-size:11px;padding:0 16px 12px;color:inherit';info.textContent=content.consent;footer.append(info)
  }
  document.addEventListener('click',e=>{
    if(!canTrack())return;
    const a=e.target.closest?.('a[href]');if(!a)return;
    try{const u=new URL(a.href);if((u.hostname==='calendar.google.com'||u.hostname==='meet.google.com')&&page==='meeting')void record('meeting_click')}catch{}
  },{passive:true});
}
if(document.readyState==='loading'){document.addEventListener('DOMContentLoaded',()=>{setupInquiry();setupAnalytics()},{once:true})}else{setupInquiry();setupAnalytics()}
