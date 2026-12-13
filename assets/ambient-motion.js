(function () {
  'use strict';

  const app = document.getElementById('app');
  if (!app || window.__tcAmbientMotion) return;
  window.__tcAmbientMotion = true;
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const tracked = new Map();
  let scheduled = 0;
  const heroSelector = '.tc-unified-hero,.tc-product-detail .tc-product-hero,.tc-technology-hero,.tc-service-hero,.tn-hero,.tc-contact-intro';
  const scopeSelector = heroSelector + ',#terracleHeroV3,.tc-service-cta,.tc-about-vision';
  const stars = [['8%','13%','64px','13s','1.2s'],['72%','8%','85px','17s','4.5s'],['19%','3%','42px','19s','9s'],['83%','29%','50px','23s','12s'],['3%','25%','48px','21s','6s'],['65%','2%','56px','18s','2.8s'],['24%','20%','38px','26s','15s'],['88%','9%','68px','24s','7.5s'],['12%','39%','46px','20s','11s'],['76%','38%','52px','25s','17s'],['30%','5%','40px','28s','19s'],['92%','18%','36px','29s','23s']];
  const twinkles = Array.from({ length: 72 }, function (_, i) {
    return { x: ((i * 37.13) % 97 + 1) + '%', y: ((i * 19.71) % 72 + 3) + '%', size: (i % 7 === 0 ? 2.4 : i % 3 === 0 ? 1.6 : 1) + 'px', period: (8 + i % 9 * 1.1) + 's', delay: (-i * .73) + 's' };
  });

  function sync() {
    const blocked = document.hidden || motion.matches || Boolean(document.querySelector('dialog[open]'));
    tracked.forEach(function (inView, element) {
      const running = inView && !blocked;
      element.classList.toggle('tc-ambient-paused', !running);
      element.querySelector(':scope > .tc-hero-meteors')?.classList.toggle('is-visible', running);
    });
  }
  const observer = 'IntersectionObserver' in window ? new IntersectionObserver(function (entries) {
    entries.forEach(function (entry) { tracked.set(entry.target, entry.isIntersecting); });
    sync();
  }, { threshold: 0 }) : null;

  function attachStars(hero) {
    // News has its own supplied starfield; do not create an invisible second one.
    if (motion.matches || hero.closest('.tc-news-index') || hero.querySelector(':scope > .tc-hero-meteors')) return;
    const layer = document.createElement('div');
    layer.className = 'tc-hero-meteors';
    layer.setAttribute('aria-hidden', 'true');
    stars.forEach(function ([x, y, w, period, delay]) {
      const star = document.createElement('i');
      Object.entries({ x, y, w, period, delay }).forEach(function ([key, value]) { star.style.setProperty('--' + key, value); });
      layer.append(star);
    });
    twinkles.forEach(function (values) {
      const star = document.createElement('span');
      star.className = 'tc-hero-twinkle';
      Object.entries(values).forEach(function ([key, value]) { star.style.setProperty('--' + key, value); });
      layer.append(star);
    });
    hero.append(layer);
  }

  function scan() {
    scheduled = 0;
    tracked.forEach(function (_, element) {
      if (!element.isConnected) { observer?.unobserve(element); tracked.delete(element); }
    });
    app.querySelectorAll(heroSelector).forEach(attachStars);
    app.querySelectorAll(scopeSelector).forEach(function (element) {
      if (tracked.has(element)) return;
      tracked.set(element, !observer);
      observer?.observe(element);
    });
    sync();
  }
  function schedule() {
    if (!scheduled) scheduled = window.requestAnimationFrame(scan);
  }
  new MutationObserver(schedule).observe(document.body, {
    childList: true, subtree: true, attributes: true, attributeFilter: ['open']
  });
  document.addEventListener('close', sync, true);
  document.addEventListener('visibilitychange', sync);
  window.addEventListener('pagehide', function () {
    window.cancelAnimationFrame(scheduled);
    scheduled = 0;
    tracked.forEach(function (_, element) { element.classList.add('tc-ambient-paused'); });
  });
  window.addEventListener('pageshow', schedule);
  if (motion.addEventListener) motion.addEventListener('change', schedule);
  else if (motion.addListener) motion.addListener(schedule);
  scan();
})();
