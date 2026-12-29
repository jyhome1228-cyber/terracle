(()=>{
 const topic=new URLSearchParams(location.search).get('topic');if(!['esg','uniform','uniform-esg'].includes(topic))return;
 const templates={
 ko:['기업 ESG 자원순환 협력 문의','기업·기관명','대상 소재와 구성','예상 물량 및 배출 주기','배출 지역','협력 목표 및 필요한 증빙'],
 en:['Corporate ESG recycling partnership','Organisation','Materials and composition','Quantity and frequency','Location','Goals and documentation needed'],
 zh:['企业 ESG 资源循环合作','企业或机构名称','材料与成分','预计数量和频率','所在地区','合作目标和所需资料']};
 function prepare(){
 const form=document.getElementById('tcContactForm');if(!form)return;
 const type=form.elements.namedItem('type'),message=form.elements.namedItem('message');if(!type||!message)return;
 if(!type.value)type.value=topic==='uniform'?'technology':'partnership';
 if(!message.value.trim()){
 const [title,...fields]=topic==='uniform-esg'?['폐유니폼 자원순환 ESG 협력 제안','기업·기관명 및 프로젝트 목표','품목별 혼용률과 수량 또는 무게','교체 시기와 배출 지역','로고·명찰 처리 조건','시험 후 필요한 증빙과 협력 범위']:topic==='uniform'?['폐의류 재활용 시험 문의','기업·기관명','의류 종류와 소재 혼용률','품목별 수량 또는 무게','배출 지역 및 희망 시기','로고 처리·증빙 등 요청사항']:templates[document.documentElement.lang.slice(0,2)]||templates.ko;
 message.value='['+title+']\n'+fields.map(f=>f+' : ').join('\n');
 message.rows=8;
 }
 form.style.scrollMarginTop='110px';
 if(location.hash==='#tcContactForm')form.scrollIntoView({block:'start',behavior:'instant'});
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',prepare,{once:true});else prepare();
})();