import {auth,db,features} from '../assets/terracle-firebase.js?v=4';
import {onAuthStateChanged,signInWithEmailAndPassword,signOut,setPersistence,browserSessionPersistence} from 'https://www.gstatic.com/firebasejs/13.5.0/firebase-auth.js';
import {collection,doc,query,where,orderBy,limit,startAfter,documentId,Timestamp,onSnapshot,getDocs,getCountFromServer,runTransaction,serverTimestamp} from 'https://www.gstatic.com/firebasejs/13.5.0/firebase-firestore.js';
const $=id=>document.getElementById(id);
const safe=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const num=v=>Number.isFinite(Number(v))?Number(v).toLocaleString('ko-KR'):'—';
const statusName={new:'신규',read:'확인',in_progress:'처리 중',done:'완료'};
const typeName={product:'제품 문의',technology:'기술·재활용 테스트',partnership:'사업 제휴',investment:'투자 문의',other:'기타 문의'};
const pageName={home:'Home',about:'About us',technology:'Technology',monomer:'Recycled Monomer',blacktio2:'BlackTiO₂',service:'Service',news:'News',contact:'Contact',meeting:'Meeting',recruit:'Recruit'};
const langName={ko:'한국어',en:'English',zh:'中文'};
const sourceName={direct:'직접/내부 유입',search:'검색',social:'소셜',referral:'외부 추천',campaign:'캠페인',other:'기타·미분류'};
const deviceName={desktop:'PC',mobile:'모바일',tablet:'태블릿',other:'기타·미분류'};
const eventName={page_view:'페이지 조회',meeting_click:'미팅 링크 클릭'};
const dayKey=(ms=Date.now())=>new Date(ms+9*3600000).toISOString().slice(0,10);
const addDay=(day,offset)=>new Date(Date.parse(day+'T00:00:00Z')+offset*86400000).toISOString().slice(0,10);
const stamp=x=>x?.toDate?new Intl.DateTimeFormat('ko-KR',{timeZone:'Asia/Seoul',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(x.toDate()):'—';
const range=day=>[Timestamp.fromDate(new Date(day+'T00:00:00+09:00')),Timestamp.fromDate(new Date(addDay(day,1)+'T00:00:00+09:00'))];
const items=s=>s.docs.map(d=>({id:d.id,...d.data()}));
const sortNewest=(a,b)=>(b.createdAt?.toMillis?.()||0)-(a.createdAt?.toMillis?.()||0);
const state={user:null,authorized:false,epoch:0,day:dayKey(),tab:'overview',stats:null,inquiries:null,visits:null,extraVisits:[],lastVisit:null,report:null,rangeStats:null,detailId:null,errors:new Map(),unsub:[],roleUnsub:null,visitUnsub:null,inquiryUnsub:null,detailUnsub:null,toastTimer:null};
function message(text){$('adminMessage').hidden=!text;$('adminMessage').textContent=text||''}
function error(section,e){state.errors.set(section,section+' 조회 실패 ('+(e?.code||'연결 오류')+'). Firebase 설정 및 권한을 확인해 주세요.');message([...state.errors.values()].join(' / '))}
function ok(section){state.errors.delete(section);message([...state.errors.values()].join(' / '))}
function stopData(){
  for(const stop of state.unsub)stop();state.unsub=[];
  state.visitUnsub?.();state.visitUnsub=null;state.inquiryUnsub?.();state.inquiryUnsub=null;state.detailUnsub?.();state.detailUnsub=null;
  state.epoch++;state.stats=state.inquiries=state.visits=state.report=state.rangeStats=null;state.extraVisits=[];state.lastVisit=null;state.detailId=null;
  state.errors.clear();connectionChecks.clear();message('');
  if($('inquiryDialog').open)$('inquiryDialog').close();
  $('detailContent').replaceChildren();$('detailNote').value='';$('audit').replaceChildren();$('toast').hidden=true;
}
function resetView(){
  for(const id of ['dailyViews','weeklyViews','monthlyViews','dailyMeetings','statInquiries','statPending','periodSessions','periodVisits','periodExternal','periodViews','periodMeeting','dailyContext','coverage','viewGoal'])$(id).textContent='—';
  for(const id of ['recent','inquiryList','visitList','report','chart','breakdowns'])$(id).textContent='조회 중…';
  $('moreVisits').hidden=true;$('inquiryLimit').textContent='';
}
function showLogin(text){
  state.authorized=false;stopData();resetView();$('dashboard').hidden=true;$('account').hidden=true;$('loginPanel').hidden=false;$('loginMessage').textContent=text||'관리자 계정으로 로그인해 주세요.';$('loginButton').disabled=false;$('loginForm').reset();
}
function showDashboard(user){
  state.authorized=true;$('loginPanel').hidden=true;$('account').hidden=false;$('dashboard').hidden=false;$('accountEmail').textContent=user.email||'관리자';
  renderConnection();
  $('date').max=dayKey();$('date').value=state.day;refreshAll();
}
$('loginForm').addEventListener('submit',async e=>{
  e.preventDefault();const form=e.currentTarget,data=new FormData(form);$('loginButton').disabled=true;$('loginMessage').textContent='로그인 확인 중…';
  try{await setPersistence(auth,browserSessionPersistence);await signInWithEmailAndPassword(auth,String(data.get('email')).trim(),String(data.get('password')));form.reset()}
  catch(err){$('loginMessage').textContent=err.code==='auth/operation-not-allowed'?'Firebase 이메일/비밀번호 로그인을 활성화해 주세요.':err.code==='auth/invalid-api-key'?'Firebase 연결 설정을 확인해 주세요.':'로그인에 실패했습니다. 계정 정보 및 인증 설정을 확인해 주세요.';$('loginButton').disabled=false}
  finally{form.elements.password.value=''}
});
$('logout').addEventListener('click',async()=>{try{await signOut(auth)}catch{message('로그아웃을 완료하지 못했습니다. 다시 시도해 주세요.')}});
let authVersion=0,authNotice="",audio=null,soundEnabled=false,notificationDay="";
onAuthStateChanged(auth,user=>{
  const version=++authVersion;
  state.roleUnsub?.();state.roleUnsub=null;state.user=user;state.authorized=false;stopData();resetView();$('dashboard').hidden=true;$('account').hidden=true;
  if(!user){showLogin(authNotice);authNotice='';return}
  $('loginPanel').hidden=false;$('loginButton').disabled=true;$('loginMessage').textContent='관리자 권한 확인 중…';
  state.roleUnsub=onSnapshot(doc(db,'admins',user.uid),{includeMetadataChanges:true},snap=>{
    if(version!==authVersion)return;
    if(snap.metadata.fromCache)return;
    if(!snap.exists()||snap.data().active!==true){authNotice='이 계정에 관리자 권한이 없습니다. Firebase에서 권한을 등록해 주세요.';showLogin(authNotice);signOut(auth).catch(()=>{});return}
    if(!state.authorized)showDashboard(user);
  },()=>{if(version===authVersion){authNotice='관리자 권한 조회 실패. Firestore 생성 및 보안 규칙을 확인해 주세요.';showLogin(authNotice);signOut(auth).catch(()=>{})}});
},()=>showLogin('인증 서비스에 연결할 수 없습니다.'));
const connectionChecks=new Set();
function renderConnection(){}
function watch(q,fn,label){
  const epoch=state.epoch;
  return onSnapshot(q,s=>{if(epoch!==state.epoch||!state.authorized)return;if(!s.metadata.fromCache){connectionChecks.add(label);renderConnection()}ok(label);fn(s)},e=>{if(epoch===state.epoch&&state.authorized)error(label,e)})
}
async function pendingCount(epoch){
  try{const snap=await getCountFromServer(query(collection(db,'inquiries'),where('status','in',['new','read','in_progress'])));if(epoch===state.epoch&&state.authorized){$('statPending').textContent=num(snap.data().count);state.pending=snap.data().count;buildReport();ok('미처리 문의 수')}}
  catch(e){if(epoch===state.epoch){$('statPending').textContent='—';error('미처리 문의 수',e)}}
}
function visitorCount(s){return s?.visitorIds?.size?num(s.visitorIds.size):s?.pageViews?'미집계':'0';}
function rangeVisitors(length){const start=addDay(state.day,1-length);return mergeStats(Object.entries(state.rangeStats||{}).filter(([d])=>d>=start&&d<=state.day).map(([,v])=>v));}
function visitContext(s){
  const unknown=Number(s.bySource?.other||0);
  return '영문 '+num(s.byLanguage?.en||0)+'회 · 중문 '+num(s.byLanguage?.zh||0)+'회 (페이지 언어 기준) · 확인된 외부 유입 '+num(s.sessions)+'회 · 출처 미분류 '+num(unknown)+'회 · 문의 페이지 조회 '+num(s.byPage?.contact||0)+'회'+(unknown?' (미분류 조회의 유입 경로와 방문 인원은 알 수 없습니다.)':'');
}
function statRender(){
  const s=state.stats;if(!s)return;
  $('dailyViews').textContent=num(s.pageViews)+'회';
  $('viewGoal').textContent='일 50회 조회 목표 · '+(s.pageViews>=50?'달성':num(50-s.pageViews)+'회 남음');
  $('dailyContext').textContent='선택일 동의 순방문자 '+visitorCount(s)+' · '+visitContext(s)+' 반복 조회 포함';
  $('weeklyViews').textContent=num(rangeVisitors(7).pageViews)+'회';
  $('monthlyViews').textContent=num(rangeVisitors(30).pageViews)+'회';
  $('dailyMeetings').textContent=num(s.meetingClicks)+'회';
  $('statInquiries').textContent=state.dayInquiryCount==null?'—':num(state.dayInquiryCount);
}
function toast(text){
  $('toast').textContent=text;$('toast').hidden=false;clearTimeout(state.toastTimer);state.toastTimer=setTimeout(()=>$('toast').hidden=true,5500);
}
function watchInquiries(){
  state.inquiryUnsub?.();state.inquiries=null;$('recent').textContent=$('inquiryList').textContent='조회 중…';
  const epoch=state.epoch,scope=$('inquiryScope').value,[from,to]=range(state.day);
  const q=scope==='pending'?query(collection(db,'inquiries'),where('status','in',['new','read','in_progress']),limit(300)):query(collection(db,'inquiries'),where('createdAt','>=',from),where('createdAt','<',to),orderBy('createdAt','desc'),limit(300));
  state.inquiryUnsub=watch(q,snap=>{
    state.inquiries=items(snap).sort(sortNewest);renderInquiries();
    void pendingCount(epoch);void countDay(epoch);
  },'문의 목록');
}
function watchVisits(){
  state.visitUnsub?.();state.visits=null;state.extraVisits=[];state.lastVisit=null;$('visitList').textContent='조회 중…';$('moreVisits').hidden=true;
  const [from,to]=range(state.day);
  const q=query(collection(db,'anonymousVisits'),where('createdAt','>=',from),where('createdAt','<',to),orderBy('createdAt','desc'),limit(200));
  state.visitUnsub=watch(q,s=>{state.visits=items(s);state.extraVisits=[];state.lastVisit=s.docs.at(-1)||null;$('moreVisits').hidden=s.size<200;renderVisits()},'방문 로그');
}
async function loadMoreVisits(){
  if(!state.lastVisit||!state.authorized)return;
  const epoch=state.epoch,[from,to]=range(state.day);$('moreVisits').disabled=true;
  try{
    const snap=await getDocs(query(collection(db,'anonymousVisits'),where('createdAt','>=',from),where('createdAt','<',to),orderBy('createdAt','desc'),startAfter(state.lastVisit),limit(200)));
    if(epoch!==state.epoch||!state.authorized)return;
    state.extraVisits.push(...items(snap));state.lastVisit=snap.docs.at(-1)||null;$('moreVisits').hidden=snap.size<200;renderVisits();ok('추가 방문 로그');
  }catch(e){if(epoch===state.epoch)error('추가 방문 로그',e)}finally{$('moreVisits').disabled=false}
}
$('soundToggle').addEventListener('click',async()=>{
  if(soundEnabled){soundEnabled=false;$('soundToggle').textContent='알림음 끔';$('soundToggle').setAttribute('aria-pressed','false');return}
  try{const C=window.AudioContext||window.webkitAudioContext;if(!C)throw Error();audio=audio||new C();await audio.resume();soundEnabled=true;$('soundToggle').textContent='알림음 켬';$('soundToggle').setAttribute('aria-pressed','true')}
  catch{toast('이 브라우저에서 알림음을 사용할 수 없습니다.')}
});
function chime(){
  if(!soundEnabled||!audio||audio.state!=='running')return;
  try{const t=audio.currentTime,o=audio.createOscillator(),g=audio.createGain();o.type='sine';o.frequency.setValueAtTime(740,t);o.frequency.setValueAtTime(980,t+.12);g.gain.setValueAtTime(.001,t);g.gain.exponentialRampToValueAtTime(.09,t+.025);g.gain.exponentialRampToValueAtTime(.001,t+.32);o.connect(g);g.connect(audio.destination);o.start(t);o.stop(t+.34)}catch{}
}
function watchNewInquiries(){
  notificationDay=dayKey();const [from,to]=range(notificationDay);
  let first=true;const seen=new Set();
  state.unsub.push(watch(query(collection(db,'inquiries'),where('createdAt','>=',from),where('createdAt','<',to),orderBy('createdAt','desc'),limit(30)),s=>{
    if(s.metadata.fromCache)return;
    let count=0;for(const d of s.docs){if(!first&&!seen.has(d.id)&&d.data().status==='new')count++;seen.add(d.id)}
    if(count){toast('신규 홈페이지 문의 '+count+'건이 접수되었습니다.');chime();void pendingCount(state.epoch);void countDay(state.epoch)}
    first=false;
  },'신규 문의 알림'));
}
setInterval(()=>{if(state.authorized&&notificationDay!==dayKey())refreshAll()},60000);
function buildReport(){
  if(!state.stats||state.dayInquiryCount==null||state.pending==null)return;
  state.stats.inquiries=state.dayInquiryCount;statRender();renderConnection();
  state.report={...state.stats,day:state.day,pending:state.pending};renderReport();
}
function aggregateVisits(snap){
  const days={};
  for(const d of snap.docs){
    const v=d.data(),ms=v.createdAt?.toMillis?.();if(!Number.isFinite(ms))continue;
    const day=dayKey(ms),s=days[day]||(days[day]={visitorIds:new Set(),sessionIds:new Set(),sessions:0,pageViews:0,meetingClicks:0,byPage:{},byLanguage:{},byDevice:{},bySource:{}});
    if(v.event==='meeting_click'){s.meetingClicks++;continue}if(v.event!=='page_view')continue;
    s.pageViews++;if(['search','social','referral','campaign'].includes(v.source))s.sessions++;if(typeof v.visitor==='string')s.visitorIds.add(v.visitor);if(typeof v.session==='string')s.sessionIds.add(v.session);
    for(const [key,val] of [['byPage',v.page],['byLanguage',v.lang],['byDevice',v.device],['bySource',v.source]]){if(typeof val==='string'&&!['__proto__','constructor','prototype'].includes(val))s[key][val]=(s[key][val]||0)+1}
  }
  state.rangeStats=days;state.stats={...mergeStats([days[state.day]||{}]),inquiries:state.dayInquiryCount??0};statRender();renderChart();renderPeriod();buildReport();
  $('aggregationLimit').textContent='방문 기록은 페이지를 열 때마다 1회씩 집계하며, 같은 사람의 반복 조회도 포함합니다.'+(snap.note.includes('조회 불가')?' 이전 기록 확인 중 또는 조회 불가.':'');
}
async function countDay(epoch){
  const [from,to]=range(state.day);
  try{const s=await getCountFromServer(query(collection(db,'inquiries'),where('createdAt','>=',from),where('createdAt','<',to)));if(epoch===state.epoch&&state.authorized){state.dayInquiryCount=s.data().count;buildReport();ok('일일 문의 수')}}
  catch(e){if(epoch===state.epoch)error('일일 문의 수',e)}
}
function refreshAll(){
  if(!state.authorized)return;
  stopData();resetView();renderConnection();const epoch=state.epoch;
  state.dayInquiryCount=null;state.pending=null;
  const [from]=range(addDay(state.day,-29)),[,to]=range(state.day);
  const logs=new Map();
  const refreshStats=()=>{
    if(!logs.has('anonymousVisits'))return;
    const current=logs.get('anonymousVisits'),old=logs.get('visitLogs');
    const unique=new Map([...(old?.docs||[]),...current.docs].map(d=>[d.id,d]));
    state.legacyVisits=(old?.docs||[]).filter(d=>dayKey(d.data().createdAt?.toMillis?.())===state.day).map(d=>({...d.data(),id:d.id}));
    aggregateVisits({docs:[...unique.values()],note:old?'최근 30일 구형 로그 '+num(old.size)+'건 확인':'구형 로그 확인 중 또는 조회 불가'});
    renderVisits();
  };
  state.legacyVisits=[];
  for(const name of ['anonymousVisits','visitLogs']){
    const q=query(collection(db,name),where('createdAt','>=',from),where('createdAt','<',to),orderBy('createdAt','desc'));
    state.unsub.push(watch(q,s=>{logs.set(name,s);refreshStats()},name==='visitLogs'?'구형 로그':'기간 통계'));
  }
  void countDay(epoch);
  watchInquiries();watchVisits();watchNewInquiries();void pendingCount(epoch);
}
function switchTab(tab){
  const names={overview:'대시보드',inquiries:'문의 관리',visits:'방문자 분석',reports:'일간 보고서'};
  if(!names[tab])return;state.tab=tab;$('pageTitle').textContent=names[tab];
  document.querySelectorAll('.tab-panel').forEach(x=>x.hidden=x.id!==tab);document.querySelectorAll('.nav-btn').forEach(x=>x.classList.toggle('active',x.dataset.tab===tab));
}
document.addEventListener('click',e=>{const t=e.target.closest('[data-tab]');if(t&&state.authorized)switchTab(t.dataset.tab);const row=e.target.closest('[data-inquiry]');if(row&&state.authorized)openDetail(row.dataset.inquiry)});
$('date').addEventListener('change',()=>{if(!/^\d{4}-\d{2}-\d{2}$/.test($('date').value)||$('date').value>dayKey()){$('date').value=state.day;return}state.day=$('date').value;refreshAll()});
$('today').addEventListener('click',()=>{state.day=dayKey();$('date').value=state.day;refreshAll()});
$('refresh').addEventListener('click',refreshAll);
$('inquiryScope').addEventListener('change',watchInquiries);
$('statusFilter').addEventListener('change',renderInquiries);
$('search').addEventListener('input',renderInquiries);
$('period').addEventListener('change',renderPeriod);
$('moreVisits').addEventListener('click',loadMoreVisits);
function table(headers,rows){return rows.length?'<div class="table-scroll"><table><thead><tr>'+headers.map(h=>'<th scope="col">'+safe(h)+'</th>').join('')+'</tr></thead><tbody>'+rows.map(cells=>'<tr>'+cells.map(c=>'<td>'+c+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>':'<p class="empty">표시할 데이터가 없습니다.</p>'}
function statusBadge(s){return '<span class="status '+safe(Object.hasOwn(statusName,s)?s:'')+'">'+safe(statusName[s]||s||'—')+'</span>'}
function selectedInquiries(){const f=$('statusFilter').value,k=$('search').value.trim().toLowerCase();return (state.inquiries||[]).filter(i=>(f==='all'||i.status===f)&&(!k||[i.name,i.email,i.phone,i.message,typeName[i.type]].some(s=>String(s||'').toLowerCase().includes(k))))}
function inquiryTable(list){return table(['접수 시간','문의 유형','이름 / 이메일','언어','상태'],list.map(i=>[safe(stamp(i.createdAt)),safe(typeName[i.type]||i.type),'<button class="link" data-inquiry="'+safe(i.id)+'">'+safe(i.name)+'</button><br><small>'+safe(i.email)+'</small>',safe(langName[i.lang]||i.lang),statusBadge(i.status)]))}
function renderInquiries(){if(!state.inquiries)return;$('recent').innerHTML=inquiryTable(state.inquiries.slice(0,6));const list=selectedInquiries();$('inquiryList').innerHTML=inquiryTable(list);$('inquiryLimit').textContent='조회 '+state.inquiries.length+'건 · 표시 '+list.length+'건 · 표시된 문의 중 영문 '+list.filter(i=>i.lang==='en').length+'건 · 중문 '+list.filter(i=>i.lang==='zh').length+'건'+(state.inquiries.length>=300?' · 최대 300건 조회. 기준일을 좁혀 확인해 주세요.':'')}
function renderChart(){
  if(!state.rangeStats)return;
  const days=Array.from({length:7},(_,i)=>addDay(state.day,i-6)),values=days.map(d=>state.rangeStats[d]?.pageViews||0),max=Math.max(1,...values);
  $('chart').innerHTML=days.map((d,i)=>'<div class="bar-col"><b>'+num(values[i])+'회</b><div class="bar-track"><div class="bar" style="height:'+Math.round(values[i]/max*100)+'%"></div></div>'+safe(d.slice(5))+'</div>').join('');
}
function mergeStats(list){const total={visitorIds:new Set(),sessionIds:new Set(),sessions:0,pageViews:0,meetingClicks:0,byPage:{},byLanguage:{},byDevice:{},bySource:{}};for(const s of list){for(const id of s.visitorIds||[])total.visitorIds.add(id);for(const id of s.sessionIds||[])total.sessionIds.add(id);for(const k of ['sessions','pageViews','meetingClicks'])total[k]+=Number(s[k])||0;for(const k of ['byPage','byLanguage','byDevice','bySource'])for(const [name,n] of Object.entries(s[k]||{}))total[k][name]=(total[k][name]||0)+(Number(n)||0)}return total}
function breakdown(title,map,labels){const entries=Object.entries(map||{}).sort((a,b)=>b[1]-a[1]);const max=Math.max(1,...entries.map(x=>Number(x[1])||0));return '<div class="breakdown"><h3>'+safe(title)+'</h3>'+(entries.length?entries.map(([k,v])=>'<div class="metric"><span>'+safe(labels[k]||k)+'</span><div class="meter"><i style="width:'+Math.min(100,Math.max(0,(Number(v)||0)/max*100))+'%"></i></div><b>'+num(v)+'</b></div>').join(''):'<p class="muted">데이터 없음</p>')+'</div>'}
function renderPeriod(){if(!state.rangeStats)return;const length=Number($('period').value),start=addDay(state.day,1-length),s=mergeStats(Object.entries(state.rangeStats).filter(([d])=>d>=start&&d<=state.day).map(([,v])=>v));$('coverage').textContent=visitContext(s);$('periodSessions').textContent=visitorCount(s);$('periodVisits').textContent=s.sessionIds.size?num(s.sessionIds.size):'—';$('periodExternal').textContent=num(s.sessions);$('periodViews').textContent=num(s.pageViews)+'회';$('periodMeeting').textContent=num(s.meetingClicks);$('breakdowns').innerHTML=breakdown('페이지별 조회',s.byPage,pageName)+breakdown('언어별 조회',s.byLanguage,langName)+breakdown('기기별 조회',s.byDevice,deviceName)+breakdown('유입 분류별 조회',s.bySource,sourceName)}
function visits(){return [...new Map([...(state.visits||[]),...state.extraVisits,...(state.legacyVisits||[])].map(i=>[i.id,i])).values()].sort((a,b)=>b.createdAt?.toMillis?.()-a.createdAt?.toMillis?.())}
function renderVisits(){if(!state.visits)return;$('visitList').innerHTML=table(['접속 시간','페이지','이벤트','언어','기기','유입 분류','기록 방식'],visits().map(i=>[safe(stamp(i.createdAt)),safe(pageName[i.page]||i.page),safe(eventName[i.event]||i.event),safe(langName[i.lang]||i.lang),safe(deviceName[i.device]||i.device),safe(sourceName[i.source]||i.source),i.visitor?'동의 방문':i.session?'세션 기록':'비식별 조회']))}
function renderReport(){if(state.report===null)return;const s=state.report;if(!s){$('report').innerHTML='<p class="empty">선택일에 생성된 보고서가 없습니다.</p>';return}$('report').innerHTML=table(['일자','동의 순방문자','기록된 세션','외부 유입 조회','방문 기록(페이지 조회)','신규 문의','현재 미처리','미팅 클릭'],[[safe(s.day),s.visitorIds?.size?num(s.visitorIds.size):'—',s.sessionIds?.size?num(s.sessionIds.size):'—',num(s.sessions),num(s.pageViews),num(s.inquiries),num(s.pending),num(s.meetingClicks)]])+'<div class="breakdowns">'+breakdown('페이지별 조회',s.byPage,pageName)+breakdown('언어별 조회',s.byLanguage,langName)+breakdown('기기별 조회',s.byDevice,deviceName)+breakdown('유입 분류별 조회',s.bySource,sourceName)+'</div>'}
function openDetail(id){
  const i=state.inquiries?.find(x=>x.id===id);if(!i)return;
  state.detailUnsub?.();state.detailId=id;
  const fields=[['접수 시간',stamp(i.createdAt)],['이름',i.name],['연락처',i.phone],['이메일',i.email],['문의 유형',typeName[i.type]||i.type],['언어',langName[i.lang]||i.lang],['문의 내용',i.message],['개인정보 동의',i.consent?'동의 · '+(i.privacyVersion||''):'—']];
  $('detailContent').innerHTML='<dl>'+fields.map(([k,v])=>'<dt>'+safe(k)+'</dt><dd>'+safe(v)+'</dd>').join('')+'</dl>';
  $('detailStatus').value=i.status;$('detailNote').value=i.note||'';$('detailMessage').textContent='';$('audit').textContent='조회 중…';
  $('inquiryDialog').showModal();
  state.detailUnsub=watch(query(collection(db,'inquiries',id,'audit'),orderBy('createdAt','desc'),limit(30)),s=>{$('audit').innerHTML=s.size?s.docs.map(d=>{const a=d.data();return '<div class="audit-entry">'+safe(stamp(a.createdAt))+' · '+safe(statusName[a.previousStatus]||a.previousStatus)+' → '+safe(statusName[a.status]||a.status)+(a.noteChanged?' · 메모 변경':'')+'</div>'}).join(''):'<p class="muted">처리 이력 없음</p>'},'처리 이력');
}
$('closeDetail').addEventListener('click',()=>$('inquiryDialog').close());
$('inquiryDialog').addEventListener('close',()=>{state.detailUnsub?.();state.detailUnsub=null;state.detailId=null;$('detailContent').replaceChildren();$('detailNote').value='';$('audit').replaceChildren()});
$('detailForm').addEventListener('submit',async e=>{e.preventDefault();if(!state.authorized||!state.detailId)return;$('saveDetail').disabled=true;$('detailMessage').textContent='저장 중…';const id=state.detailId,epoch=state.epoch;try{const status=$('detailStatus').value,note=$('detailNote').value,uid=auth.currentUser.uid,ref=doc(db,'inquiries',id),audit=doc(collection(ref,'audit'));
    await runTransaction(db,async tx=>{const snap=await tx.get(ref);if(!snap.exists())throw Error('Missing inquiry');const old=snap.data();if(old.status===status&&old.note===note)return;tx.update(ref,{status,note,updatedAt:serverTimestamp(),updatedBy:uid});tx.set(audit,{previousStatus:old.status,status,noteChanged:old.note!==note,actor:uid,createdAt:serverTimestamp()})});if(epoch===state.epoch&&state.detailId===id){$('detailMessage').textContent='저장되었습니다.';toast('문의 처리 정보를 저장했습니다.')}}catch{if(epoch===state.epoch&&state.detailId===id)$('detailMessage').textContent='저장하지 못했습니다. Firestore 규칙 및 관리자 권한을 확인해 주세요.'}finally{$('saveDetail').disabled=false}});
function csv(name,rows){if(!state.authorized||!rows.length)return;const esc=v=>{let s=String(v??'');if(/^[\s]*[=+\-@]/.test(s)||/^[\t\r]/.test(s))s="'"+s;return '"'+s.replace(/"/g,'""')+'"'};const text='\uFEFF'+rows.map(row=>row.map(esc).join(',')).join('\r\n');const url=URL.createObjectURL(new Blob([text],{type:'text/csv;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download=name+'-'+state.day+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}
$('inquiryCsv').addEventListener('click',()=>{if(!state.inquiries)return;csv('terracle-inquiries',[['접수 시간','이름','연락처','이메일','유형','언어','상태','문의 내용','내부 메모'],...selectedInquiries().map(i=>[stamp(i.createdAt),i.name,i.phone,i.email,typeName[i.type]||i.type,i.lang,statusName[i.status]||i.status,i.message,i.note])])});
$('visitCsv').addEventListener('click',()=>{if(!state.visits)return;csv('terracle-visit-logs',[['시간','페이지','이벤트','언어','기기','유입','기록 방식'],...visits().map(i=>[stamp(i.createdAt),i.page,i.event,i.lang,i.device,i.source,i.visitor?'동의 방문':i.session?'세션 기록':'비식별 조회'])])});
$('reportCsv').addEventListener('click',()=>{const s=state.report;if(!s)return;csv('terracle-report',[['일자','동의 순방문자','기록된 세션','외부 유입 조회','방문 기록(페이지 조회)','신규 문의','미처리','미팅 클릭'],[s.day,s.visitorIds?.size||'',s.sessionIds?.size||'',s.sessions,s.pageViews,s.inquiries,s.pending,s.meetingClicks],[],['분류','항목','조회'],...['byPage','byLanguage','byDevice','bySource'].flatMap(k=>Object.entries(s[k]||{}).map(([name,count])=>[k,name,count]))])});
