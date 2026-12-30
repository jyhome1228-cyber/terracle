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

/* Replay data in place, without replacing the text or changing a selected outcome. */
;(() => {
  const page = document.querySelector('.tc-textile-page')
  if (!page) return
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  const running = new Map()
  const supported = !!Element.prototype.animate
  function animate(node, frames, duration, delay=0, easing='cubic-bezier(.22,.75,.28,1)') {
    if (!supported || reduced.matches) return
    running.get(node)?.cancel()
    const animation = node.animate(frames, {duration,delay,easing,fill:'backwards'})
    running.set(node,animation)
    animation.onfinish = animation.oncancel = () => {
      if (running.get(node) === animation) running.delete(node)
    }
  }
  function play(node, delay=0) {
    if (!supported || reduced.matches) return
    if (node.matches('.tx-mass>div')) {
      const bar = node.querySelector('rect')
      const dots = bar.width.baseVal.value / 10
      animate(bar, [{clipPath:'inset(0 100% 0 0) fill-box'}, {clipPath:'inset(0 0% 0 0) fill-box'}],
              dots === 3 ? 420 : 790, delay, 'steps(' + dots + ',end)')
      animate(node.querySelector('b'), [{opacity:.55, transform:'translateY(3px)'}, {opacity:1, transform:'none'}], 420, delay)
    } else if (node.matches('.tx-poly-unit')) {
      const arc = node.querySelector('circle[stroke-dasharray]')
      animate(arc, [{strokeDasharray:'0 100'}, {strokeDasharray:arc.getAttribute('stroke-dasharray')}], 890, delay)
    } else if (node.matches('.tx-benefit-copy>div')) {
      node.querySelectorAll('path').forEach((path, i) => {
        animate(path, [{strokeDasharray:'1 1',strokeDashoffset:1},{strokeDasharray:'1 1',strokeDashoffset:0}], 590, delay + 78*i)
      })
    } else if (node.matches('.tx-records>div')) {
      node.querySelectorAll('b,span').forEach(text => {
        animate(text, [{opacity:.35,transform:'translateY(5px)'},{opacity:1,transform:'none'}], 460, delay)
      })
    } else if (node.matches('.t2-shirts')) {
      node.querySelectorAll('svg').forEach((icon,i) => {
        animate(icon, [{transform:'translateY(3px) scale(.7)'},{transform:'none'}],
                350, Math.floor(i/10)*38 + (i%10)*16)
      })
    }
  }
  const targets = '.tx-mass>div,.tx-poly-unit,.t2-shirts,.tx-records>div,.tx-benefit-copy>div'
  function replay(group) {
    group.querySelectorAll(targets).forEach((node,i) => play(node, i*105))
  }
  const observer = window.IntersectionObserver && new IntersectionObserver(entries => {
    for (const {target,isIntersecting} of entries) {
      if (!isIntersecting) continue
      observer.unobserve(target)
      replay(target)
    }
  }, {threshold:.12})
  page.querySelectorAll('.tx-data-panel,.tx-records,.tx-benefit-copy').forEach(group => {
    observer?.observe(group)
    if (group.matches('.tx-data-panel')) {
      group.addEventListener('pointerenter', e => {
        if (e.pointerType === 'mouse') replay(group)
      })
    }
    group.querySelectorAll(targets).forEach(node => {
      node.addEventListener('pointerenter', e => {
        if (e.pointerType === 'mouse' && (!group.matches('.tx-data-panel') || group.contains(e.relatedTarget))) play(node)
      })
      if (!node.matches('.t2-shirts')) node.addEventListener('click', () => play(node))
    })
  })
  reduced.addEventListener?.('change', () => {
    if (reduced.matches) running.forEach(animation => animation.cancel())
  })

  const chart = page.querySelector('#waste .t2-chart')
  if (!chart) return
  const keys = Array.from(chart.querySelectorAll('.t2-key'))
  const shirts = chart.querySelector('.t2-shirts')
  const icons = shirts.querySelectorAll('svg')
  let selected = null
  let current = null
  function show(key) {
    if (current === key) return
    current = key
    let i = 0
    icons.forEach(icon => {
      const match = key && icon.dataset.group === key.dataset.group
      icon.classList.toggle('tx-dim', !!key && !match)
      if (match) {
        animate(icon, [{transform:'scale(.87)'},{transform:'scale(1.1)'},{transform:'none'}], 390, i++ * 4)
      }
    })
    keys.forEach(item => item.classList.toggle('tx-focus', item === key))
  }
  function select(key) {
    selected = key
    keys.forEach(item => item.setAttribute('aria-pressed', String(item === key)))
    show(key)
  }
  function keyAt(event) {
    const icon = event.target.closest('svg[data-group]')
    return icon && keys.find(item => item.dataset.group === icon.dataset.group)
  }
  shirts.addEventListener('pointerover', e => {
    const key = keyAt(e)
    if (key && e.pointerType === 'mouse') show(key)
  })
  shirts.addEventListener('pointerleave', () => show(selected))
  shirts.addEventListener('click', e => {
    const key = keyAt(e)
    if (key) select(key === selected ? null : key)
    else play(shirts)
  })
  keys.forEach(key => {
    key.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') show(key) })
    key.addEventListener('pointerleave', () => show(selected))
    key.addEventListener('focus', () => { if (key.matches(':focus-visible')) show(key) })
    key.addEventListener('blur', () => show(selected))
    key.addEventListener('click', () => select(key === selected ? null : key))
  })
  chart.addEventListener('keydown', e => { if (e.key === 'Escape') select(null) })
})()

/* Motion 38: sequence the answer and add tactile, repeatable motion.
   No content is removed and all transforms return to their original state. */
;(() => {
  const page = document.querySelector('.tc-textile-page')
  if (!page || !Element.prototype.animate) return
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  const animationMap = new Map(), pulseTimers = new Map()
  function run(el, frames, options) {
    if (!el || reduced.matches) return
    animationMap.get(el)?.cancel()
    const a = el.animate(frames, {fill:'backwards', ...options})
    animationMap.set(el,a)
    a.onfinish = a.oncancel = () => {
      if(animationMap.get(el) === a) animationMap.delete(el)
    }
    return a
  }
  function pulse(el, duration=420) {
    if (!el || reduced.matches) return
    clearTimeout(pulseTimers.get(el))
    el.classList.add('tx-motion-active')
    pulseTimers.set(el,setTimeout(() => {
      el.classList.remove('tx-motion-active');pulseTimers.delete(el)
    },duration))
  }
  const answer = page.querySelector('.tx-guide-question')
  const question = answer?.querySelector('h3'), reply = answer?.querySelector('strong')
  let answerBusy = false
  function playAnswer() {
    if (!answer || reduced.matches || answerBusy) return
    answerBusy = true
    answer.classList.remove('tx-answer-pending')
    run(question,[{opacity:.35,transform:'translateY(6px)'},{opacity:1,transform:'none'}],
      {duration:330,easing:'cubic-bezier(.2,.75,.3,1)'})
    const a = run(reply,[
      {opacity:0,transform:'translateY(-12px) scale(1.055)',textShadow:'0 0 0 transparent',offset:0},
      {opacity:1,transform:'translateY(2px) scale(.985)',textShadow:'0 0 18px #9edbe580',offset:.42},
      {opacity:1,transform:'translateY(-1px) scale(1.012)',textShadow:'0 0 8px #9edbe540',offset:.68},
      {opacity:1,transform:'none',textShadow:'none',offset:1}
    ],{duration:560,delay:420,easing:'cubic-bezier(.2,.7,.3,1)'})
    if(a) {
      const done=()=>{answerBusy=false; if(animationMap.get(reply)===a)animationMap.delete(reply)}
      a.onfinish=a.oncancel=done
    } else answerBusy=false
  }
  function activateStep(step, delay=0) {
    if (reduced.matches) return
    const icon = step.querySelector('.stage-icon') || step
    run(icon,[{transform:'scale(1)'},{transform:'scale(1.085)'},{transform:'none'}],
      {delay,duration:510,easing:'cubic-bezier(.22,.7,.3,1)'})
    if(!delay) pulse(step,560)
  }
  function sequence(group) {
    if (group===answer) {playAnswer();return}
    if (group.matches('.tx-process-scroll')) {
      const box=group.getBoundingClientRect()
      const visible=[...group.querySelectorAll('.tx-step')].filter(el=>{
        const r=el.getBoundingClientRect();return r.right>box.left+12&&r.left<box.right-12
      })
      visible.forEach((el,i)=>activateStep(el,i*115))
    } else if(group.matches('.tf-track')) {
      group.querySelectorAll(':scope>span').forEach((el,i)=>activateStep(el,i*150))
    } else if(group.matches('.tx-years')) {
      group.querySelectorAll(':scope>div').forEach((el,i)=>{
        run(el.querySelector('b'),[{opacity:.35,transform:'translateY(5px)'},{opacity:1,transform:'none'}],
          {duration:400,delay:i*130,easing:'ease-out'})
      })
    } else if(group.matches('.tx-woven')) {
      group.querySelectorAll('tbody td span').forEach((el,i)=>{
        run(el,[{opacity:.4,transform:'translateX(-5px)'},{opacity:1,transform:'none'}],
          {duration:420,delay:i*140,easing:'ease-out'})
      })
    }
  }
  const groups=page.querySelectorAll('.tx-guide-question,.tx-process-scroll,.tf-track,.tx-years,.tx-woven')
  if ('IntersectionObserver' in window) {
    const armed=new WeakSet(groups)
    if(answer && !reduced.matches && answer.getBoundingClientRect().top>innerHeight) answer.classList.add('tx-answer-pending')
    const io=new IntersectionObserver(entries=>{
      entries.forEach(({target,isIntersecting})=>{
        if(isIntersecting && armed.has(target)) {armed.delete(target);sequence(target)}
        else if(!isIntersecting) armed.add(target)
      })
    },{threshold:0.22})
    groups.forEach(el=>io.observe(el))
  }
  groups.forEach(el=>{
    el.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse')sequence(el)})
  })
  answer?.addEventListener('click',playAnswer)
  page.querySelectorAll('.tx-step,.tf-track>span,.tx-years>div').forEach(el=>{
    const play=()=>{
      if(el.matches('.tx-years>div')) {
        pulse(el,550)
        run(el.querySelector('b'),[{transform:'translateY(0)'},{transform:'translateY(-3px)'},{transform:'none'}],{duration:380})
      } else activateStep(el)
    }
    el.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse')play()})
    el.addEventListener('click',play)
  })
  page.querySelectorAll('.tx-grid article,.tx-barriers li,.t2-model,.tx-product,#guide .tx-table tbody tr,.tx-composition tbody tr').forEach(el=>{
    el.addEventListener('pointerenter',e=>{if(e.pointerType==='mouse')pulse(el,650)})
    el.addEventListener('pointerleave',()=>{el.classList.remove('tx-motion-active')})
    el.addEventListener('click',()=>pulse(el,450))
  })
  page.querySelectorAll('#faq details').forEach(el=>{
    el.addEventListener('toggle',()=>{
      const content=el.querySelector('p')
      if(el.open)run(content,[{opacity:.3,transform:'translateY(-5px)'},{opacity:1,transform:'none'}],{duration:300,easing:'ease-out'})
      else animationMap.get(content)?.cancel()
    })
  })
  reduced.addEventListener?.('change',()=>{
    if(!reduced.matches)return
    answer?.classList.remove('tx-answer-pending')
    animationMap.forEach(a=>a.cancel())
    pulseTimers.forEach((timer,el)=>{clearTimeout(timer);el.classList.remove('tx-motion-active')})
    pulseTimers.clear()
  })
})()

/* Observe the separator itself, not the whole chapter. This also works when
   returning to a chapter from below and when the viewport is narrow. */
;(() => {
  const page=document.querySelector('.tc-textile-page')
  if(!page || !('IntersectionObserver' in window) || !CSS.supports('clip-path','inset(0 100% 0 0)'))return
  const observer=new IntersectionObserver(entries=>{
    for(const {target,isIntersecting} of entries){
      target.parentElement.classList.toggle('tx-divider-in',isIntersecting)
    }
  },{threshold:0})
  page.querySelectorAll('#waste,#technology,#circular-process,#industry,#guide,#faq').forEach(section=>{
    const sentinel=document.createElement('span')
    sentinel.className='tx-divider-sentinel'
    sentinel.setAttribute('aria-hidden','true')
    section.append(sentinel)
    section.classList.add('tx-divider-ready')
    observer.observe(sentinel)
  })
})()
