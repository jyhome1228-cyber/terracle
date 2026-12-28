(()=>{
 const page=document.querySelector('.tc-textile-page')
 if(!page || !('IntersectionObserver' in window))return
 const motion=matchMedia('(prefers-reduced-motion: reduce)')
 const items=page.querySelectorAll('.tx-hero-copy,.tx-head,.tx-split>.tx-copy,.tf,.tx-grid article,.tx-chem>div,.tx-table-wrap,.tx-process,.tx-product,.tx-industry article,.tx-contact>div')
 const seen=new WeakSet(),running=new Set()
 page.querySelectorAll('.tx-step,.tf-track i').forEach(el=>{
   const order=el.matches('i')?[...el.parentNode.querySelectorAll('i')].indexOf(el):[...el.parentNode.children].indexOf(el)
   el.style.setProperty('--order',order)
 })
 const io=new IntersectionObserver(entries=>{
   for(const {target:el,isIntersecting} of entries){
     el.classList.toggle('tx-on',isIntersecting)
     if(!isIntersecting||seen.has(el)||motion.matches||!el.animate)continue
     seen.add(el)
     const index=el.matches('article,.tx-chem>div,.tx-product')?[...el.parentNode.children].indexOf(el):0
     const anim=el.animate([{opacity:.12,transform:'translateY(16px)'},{opacity:1,transform:'translateY(0)'}],{duration:550,delay:Math.min(index,5)*65,easing:'cubic-bezier(.22,1,.36,1)',fill:'backwards'})
     running.add(anim)
     anim.onfinish=anim.oncancel=()=>running.delete(anim)
   }
 },{threshold:0})
 items.forEach(el=>io.observe(el))
 motion.addEventListener?.('change',()=>{if(motion.matches)running.forEach(a=>a.cancel())})
})()