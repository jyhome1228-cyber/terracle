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
;(()=>{
 if(!window.ResizeObserver || !CSS.supports('offset-path','path("M0 0H1")'))return
 const measure=document.createElementNS('http://www.w3.org/2000/svg','path')
 const length=d=>{measure.setAttribute('d',d);return measure.getTotalLength()}
 const resize=new ResizeObserver(entries=>{
   for(const {target:track} of entries){
     const bounds=track.getBoundingClientRect()
     if(!bounds.width)continue
     const nodes=Array.from(track.querySelectorAll('span'),n=>n.getBoundingClientRect())
     const y=bounds.height/2,r=nodes[0].width/2-.5
     let d='M'+(nodes[0].right-bounds.left-.5)+' '+y
     nodes.slice(1).forEach((n,i)=>{
       d+=' H'+(n.left-bounds.left+.5)
       if(i<2)d+=' a'+r+' '+r+' 0 0 0 '+(2*r)+' 0'
     })
     const dot=track.querySelector('.tf-tracer'),back=track.querySelector('.tf-back')
     if(back){
       const forward=length(d),box=back.getBoundingClientRect()
       const bottom=box.bottom-bounds.top-.5,left=box.left-bounds.left+.5,right=box.right-bounds.left-.5
       d+=' A'+r+' '+r+' 0 0 0 '+right+' '+(y+r)+' V'+(bottom-23.5)+' a23.5 23.5 0 0 1 -23.5 23.5 H'+(left+23.5)+' a23.5 23.5 0 0 1 -23.5 -23.5 V'+(y+r)+' A'+r+' '+r+' 0 0 0 '+(left+r)+' '+y
       dot.style.setProperty('--turn',100*forward/length(d)+'%')
     }
     dot.style.offsetPath='path("'+d+'")'
   }
 })
 document.querySelectorAll('#challenge .tf-track').forEach(track=>{
   const dot=document.createElement('div')
   dot.className='tf-tracer'
   dot.setAttribute('aria-hidden','true')
   track.append(dot)
   resize.observe(track)
 })
})()