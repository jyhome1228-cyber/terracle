(()=>{
 const page=document.querySelector('.tc-textile-page')
 if(!page || !('IntersectionObserver' in window))return
 const motion=matchMedia('(prefers-reduced-motion: reduce)')
 const items=page.querySelectorAll('.tx-hero-copy,.tx-head,.tf,.tx-grid article,.tx-chem>div,.tx-table-wrap:not(.tx-comparison),.tx-process,.tx-product,.tx-industry article,.tx-contact>div')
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

/* Keep a native swipeable process diagram. Offer the same steps by touch or keyboard. */
;(() => {
  const scroll = document.querySelector('.tc-textile-page .tx-process-scroll')
  if (!scroll) return
  const steps = [...scroll.querySelectorAll('.tx-step')]
  if (steps.length < 2) return
  const labels = {
    ko: ['이전 공정 보기', '다음 공정 보기'],
    en: ['Previous steps', 'Next steps'],
    zh: ['上一步骤', '下一步骤']
  }[document.documentElement.lang.split('-')[0]] || ['Previous steps', 'Next steps']
  const controls = document.createElement('div')
  controls.className = 'tx-step-controls'
  controls.hidden = true
  const range = document.createElement('span')
  range.setAttribute('aria-live', 'polite')
  range.setAttribute('aria-atomic', 'true')
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  const pad = n => String(n).padStart(2, '0')
  function button(i) {
    const btn = document.createElement('button')
    btn.type = 'button'
    btn.setAttribute('aria-label', labels[i])
    btn.setAttribute('aria-controls', scroll.firstElementChild.id)
    btn.addEventListener('click', () => {
      const step = steps[0].getBoundingClientRect().width
      const count = Math.round(scroll.clientWidth / step)
      const first = Math.round(scroll.scrollLeft / step)
      scroll.scrollTo({left: step * (first + (i ? count : -count)), behavior: reduced.matches ? 'instant' : 'smooth'})
    })
    return btn
  }
  const prev = button(0), next = button(1)
  controls.append(prev, range, next)
  scroll.append(controls)
  function sync() {
    const width = scroll.clientWidth
    controls.hidden = !width || scroll.scrollWidth <= width + 1
    if (controls.hidden) return
    const step = steps[0].getBoundingClientRect().width
    const start = Math.round(scroll.scrollLeft / step)
    const end = Math.min(start + Math.round(width / step), steps.length)
    const label = pad(start+1) + ' – ' + pad(end) + ' / ' + pad(steps.length)
    if (label !== range.textContent) range.textContent = label
    prev.disabled = start <= 0
    next.disabled = end >= steps.length
  }
  scroll.addEventListener('scroll', sync, {passive:true})
  if ('ResizeObserver' in window) {
    const observer = new ResizeObserver(sync)
    observer.observe(scroll)
    observer.observe(steps[0])
  } else {
    window.addEventListener('resize', sync)
  }
  sync()
})()

/* Highlight only the shirts belonging to a selected outcome. The full breakdown remains readable. */
;(() => {
  const chart = document.querySelector('#waste .t2-chart')
  if (!chart) return
  const keys = Array.from(chart.querySelectorAll('.t2-key'))
  const shirts = chart.querySelectorAll('.t2-shirts svg')
  let selected = null
  function show(key) {
    shirts.forEach(shirt => shirt.classList.toggle('tx-dim', !!key && shirt.dataset.group !== key.dataset.group))
    keys.forEach(item => item.classList.toggle('tx-focus', item === key))
  }
  function select(key) {
    selected = key
    keys.forEach(item => item.setAttribute('aria-pressed', String(item === key)))
    show(key)
  }
  keys.forEach(key => {
    key.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse' && !selected) show(key) })
    key.addEventListener('pointerleave', () => show(selected))
    key.addEventListener('focus', () => { if (key.matches(':focus-visible')) show(key) })
    key.addEventListener('blur', () => show(selected))
    key.addEventListener('click', () => select(key === selected ? null : key))
  })
  chart.addEventListener('keydown', e => { if (e.key === 'Escape') select(null) })
})()

/* Keep 1,000 dots per sample, with larger spacing on narrow screens. */
;(() => {
  const compact = matchMedia('(max-width: 560px)')
  const plots = document.querySelectorAll('#origins .tx-dot-field')
  function fit() {
    const [width,height] = compact.matches ? [400,250] : [500,200]
    plots.forEach(plot => {
      const amount = plot.querySelector('rect').width.baseVal.value
      plot.setAttribute('viewBox', '0 0 ' + width + ' ' + height)
      plot.querySelector('path').setAttribute('d', 'M0 10H' + amount + 'V0H' + width + 'V' + height + 'H0Z')
    })
  }
  fit()
  compact.addEventListener?.('change', fit)
})()

/* Draw the data once on entry. All figures render at their final values without motion. */
;(() => {
  if (!window.IntersectionObserver || !Element.prototype.animate) return
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  if (reduced.matches) return
  const playing = new Set()
  function draw(node, frames, duration, delay, easing = 'cubic-bezier(.22,.75,.28,1)') {
    const animation = node.animate(frames, {duration, delay, easing, fill:'backwards'})
    playing.add(animation)
    animation.onfinish = animation.oncancel = () => playing.delete(animation)
  }
  const observer = new IntersectionObserver(entries => {
    for (const {target, isIntersecting} of entries) {
      if (!isIntersecting) continue
      observer.unobserve(target)
      if (target.matches('.tx-mass')) {
        target.querySelectorAll('rect').forEach((bar, i) => {
          const count = bar.width.baseVal.value / 10
          draw(bar, [{clipPath:'inset(0 100% 0 0) fill-box'}, {clipPath:'inset(0 0% 0 0) fill-box'}],
               i ? 850 : 375, i * 130, 'steps(' + count + ',end)')
        })
      } else if (target.matches('.t2-shirts')) {
        target.querySelectorAll('svg').forEach((icon, i) => {
          draw(icon, [{transform:'translateY(4px) scale(.82)',opacity:.18}, {transform:'none'}],
               340, Math.floor(i / 10) * 42 + (i % 10) * 16)
        })
      } else if (target.matches('.tx-poly-stats')) {
        target.querySelectorAll('circle[stroke-dasharray]').forEach((ring, i) => {
          draw(ring, [{strokeDasharray:'0 100'}, {strokeDasharray:ring.getAttribute('stroke-dasharray')}], 980, 130 * i)
        })
      } else {
        target.querySelectorAll('b,span').forEach((text, i) => {
          draw(text, [{opacity:.2,transform:'translateY(5px)'},{opacity:1,transform:'none'}], 460, Math.floor(i / 2) * 100)
        })
      }
    }
  }, {threshold:.12})
  document.querySelectorAll('#origins .tx-mass,#waste .t2-shirts,#waste .tx-poly-stats,#technology .tx-records').forEach(node => observer.observe(node))
  reduced.addEventListener?.('change', () => {
    if (!reduced.matches) return
    observer.disconnect()
    playing.forEach(animation => animation.cancel())
  })
})()
