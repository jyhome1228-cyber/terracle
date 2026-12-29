(()=>{
 const topic=new URLSearchParams(location.search).get('topic');const localized={"en":{"monomer":["Recycled TPA / MEG sourcing","Company and delivery country","Material and end use","Required specifications and test methods","Trial quantity and annual demand","Target delivery date"],"fashion":["Polyester textile recycling assessment","Company and material location","Fabric composition and coatings","Quantity and frequency","Intended use and project timeline"]},"zh":{"monomer":["再生对苯二甲酸或乙二醇采购咨询","公司名称及交货国家或地区","原料种类与用途","质量指标及检测方法","试用量与年需求量","期望交期"],"fashion":["涤纶废纺织品回收评估","公司与物料所在地","面料成分及涂层","数量与产生频率","预期用途及项目时间表"]}};const topics={monomer:['product','재생 단량체 구매 문의','필요 규격과 수량'],
 "startup": [
  "partnership",
  "자원순환 시범사업 제안",
  "기업·기관명 및 프로젝트 목표",
  "대상 사업장과 품목",
  "월 배출량과 재질",
  "원료 활용 목표와 일정"
 ],
 "esg": [
  "partnership",
  "기업 ESG 자원순환 협력 문의",
  "기업·기관명 및 프로젝트 목표",
  "소재와 배출 지점",
  "예상 물량과 주기",
  "확인할 지표와 필요한 증빙"
 ],
 "uniform-esg": [
  "partnership",
  "폐유니폼 자원순환 ESG 협력 제안",
  "기업·기관명 및 프로젝트 목표",
  "품목별 혼용률과 수량 또는 무게",
  "교체 시기와 배출 지역",
  "로고·명찰 처리 조건",
  "시험 후 필요한 증빙과 협력 범위"
 ],
 "fashion": [
  "partnership",
  "패션 브랜드 재고 의류 협력 문의",
  "기업·기관명 및 프로젝트 목표",
  "품목과 겉감·안감 혼용률",
  "코팅·프린트 및 예상 중량",
  "목표 제품과 원사·원단 협력사 유무",
  "샘플 준비 시기"
 ],
 "pet": [
  "technology",
  "폐PET 재활용 시료 시험 문의",
  "기업·기관명 및 프로젝트 목표",
  "용기·필름 등 형태와 재질",
  "색상·코팅·오염 여부",
  "발생량과 시료 준비 시기",
  "회수 원료 목표 규격"
 ],
 "poc": [
  "partnership",
  "ESG 오픈이노베이션 공동 실증 제안",
  "기업·기관명 및 프로젝트 목표",
  "담당 사업부와 해결 과제",
  "시료 재질과 확보 가능량",
  "성공 기준과 검증 방법",
  "참여사 역할과 희망 일정"
 ],
 "uniform": [
  "technology",
  "폐의류 재활용 시험 문의",
  "기업·기관명",
  "의류 종류와 소재 혼용률",
  "품목별 수량 또는 무게",
  "배출 지역 및 희망 시기",
  "로고 처리·증빙 등 요청사항"
 ]
};
 if(!Object.prototype.hasOwnProperty.call(topics,topic))return;
 const templates={
 ko:['기업 ESG 자원순환 협력 문의','기업·기관명','대상 소재와 구성','예상 물량 및 배출 주기','배출 지역','협력 목표 및 필요한 증빙'],
 en:['Corporate ESG recycling partnership','Organisation','Materials and composition','Quantity and frequency','Location','Goals and documentation needed'],
 zh:['企业 ESG 资源循环合作','企业或机构名称','材料与成分','预计数量和频率','所在地区','合作目标和所需资料']};
 function prepare(){
 const form=document.getElementById('tcContactForm');if(!form)return;
 const type=form.elements.namedItem('type'),message=form.elements.namedItem('message');if(!type||!message)return;
 if(!type.value)type.value=topics[topic][0];
 if(!message.value.trim()){
 const lang=document.documentElement.lang.slice(0,2);
 const [title,...fields]=lang==='ko'?topics[topic].slice(1):(localized[lang]?.[topic]||templates[lang]||templates.ko);
 message.value='['+title+']\n'+fields.map(f=>f+' : ').join('\n');
 message.rows=8;
 const initial=message.value.trim();
 const validate=()=>message.setCustomValidity(message.value.trim()===initial?({ko:'문의 내용을 한 항목 이상 작성해 주세요.',en:'Please add project details.',zh:'请填写项目详情。'}[lang]||'Please add project details.'):'');
 message.addEventListener('input',validate);
 validate();
 }
 form.style.scrollMarginTop='110px';
 if(location.hash==='#tcContactForm')form.scrollIntoView({block:'start',behavior:'instant'});
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',prepare,{once:true});else prepare();
})();