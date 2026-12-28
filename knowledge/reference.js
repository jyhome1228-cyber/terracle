/* Native navigation for static technical reference pages. */
(()=>{const header=document.querySelector('.header'),nav=document.getElementById('main-nav'),toggle=document.querySelector('.menu-toggle'),lang=document.getElementById('terracleLanguage'),trigger=document.getElementById('terracleLanguageButton'),menu=document.getElementById('terracleLanguageMenu');
const locale=document.documentElement.lang,labels=locale==='en'?['Open menu','Close menu']:locale==='zh-CN'?['打开菜单','关闭菜单']:['메뉴 열기','메뉴 닫기'];
function setNav(open){nav.classList.toggle('is-open',open);toggle.setAttribute('aria-expanded',String(open));toggle.setAttribute('aria-label',labels[Number(open)]);if(open)setLang(false)}
function setLang(open){menu.hidden=!open;trigger.setAttribute('aria-expanded',String(open));if(open)setNav(false)}
toggle.addEventListener('click',()=>setNav(!nav.classList.contains('is-open')));
trigger.addEventListener('click',()=>setLang(menu.hidden));
document.addEventListener('click',e=>{if(!lang.contains(e.target))setLang(false);if(!header.contains(e.target))setNav(false)});
document.addEventListener('focusin',e=>{if(!lang.contains(e.target))setLang(false);if(!header.contains(e.target))setNav(false)});
document.addEventListener('keydown',e=>{if(e.key==='Escape'){if(!menu.hidden){setLang(false);trigger.focus()}else if(nav.classList.contains('is-open')){setNav(false);toggle.focus()}}});
trigger.addEventListener('keydown',e=>{if(e.key==='ArrowDown'){e.preventDefault();setLang(true);menu.querySelector('a')?.focus()}});
window.addEventListener('pageshow',()=>{setLang(false);setNav(false)});
const desktop=matchMedia('(min-width:801px)');desktop.addEventListener('change',()=>setNav(false));
const onScroll=()=>header.classList.toggle('is-scrolled',window.scrollY>35);onScroll();window.addEventListener('scroll',onScroll,{passive:true});
const year=document.getElementById('tcCompactYear');if(year)year.textContent=new Date().getFullYear();
document.getElementById('tcCompactTop')?.addEventListener('click',()=>window.scrollTo({top:0,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'}));
})();