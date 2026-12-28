(()=>{
 const test=document.querySelector('.tc-service-test'),events=document.querySelector('.tc-service-events')
 if(!test||!events)return
 test.id='recycling-test'
 const support=document.createElement('div')
 support.id='business-support'
 support.className='tc-service-inner'
 support.style.paddingTop='clamp(44px,5vw,76px)'
 support.innerHTML='<h2 data-no-translate style="margin:0;color:#9edbe5;font-size:clamp(22px,2vw,32px);letter-spacing:-.03em">Business Support</h2>'
 events.before(support)

 function align(){
   const target=[test,support].find(el=>'#'+el.id===location.hash)
   if(target)target.scrollIntoView({behavior:'instant'})
 }
 if(location.hash)requestAnimationFrame(align)
 window.addEventListener('hashchange',align)
})()