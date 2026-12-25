(function () {
  'use strict';

  const app = document.getElementById('app');
  if (!app || window.__tcServiceProcessMotion || !('IntersectionObserver' in window)) return;
  window.__tcServiceProcessMotion = true;
  const selector = '.tc-service-test-process-bottom .tc-service-process';
  const panels = new Set();
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const locale = (new URLSearchParams((document.documentElement.dataset.route||location.search)).get('lang') || 'ko').toLowerCase();
  const inView = new Set();
  const timers = new Map();
  let scheduled = 0;

  function blocked() {
    const state = document.documentElement.getAttribute('data-tc-i18n-state');
    const translating = ['en', 'zh'].includes(locale) && !['ready', 'failed'].includes(state);
    return reducedMotion.matches || translating
      || document.visibilityState === 'hidden'
      || Boolean(document.querySelector('dialog[open]'));
  }

  function finish(panel) {
    window.clearTimeout(timers.get(panel));
    timers.delete(panel);
    panel.classList.remove('tc-process-playing');
    panel.setAttribute('data-tc-process-motion', 'done');
    observer.unobserve(panel);
    inView.delete(panel);
  }

  function play(panel) {
    if (blocked() || !panel.isConnected || panel.hasAttribute('data-tc-process-motion')) return;
    panel.setAttribute('data-tc-process-motion', 'playing');
    panel.classList.add('tc-process-playing');
    timers.set(panel, window.setTimeout(function () { finish(panel); }, 1600));
  }

  function settleActive() {
    timers.forEach(function (_, panel) { finish(panel); });
  }

  function resume() {
    if (blocked()) settleActive();
    else inView.forEach(play);
  }

  const observer = new IntersectionObserver(function (entries) {
    entries.forEach(function (entry) {
      if (entry.isIntersecting && entry.intersectionRatio >= .2) {
        inView.add(entry.target);
        play(entry.target);
      } else {
        inView.delete(entry.target);
        if (!entry.isIntersecting && timers.has(entry.target)) finish(entry.target);
      }
    });
  }, { threshold: [0, .2], rootMargin: '0px 0px -8% 0px' });

  function scan() {
    panels.forEach(function (panel) {
      if (!panel.isConnected) { finish(panel); panels.delete(panel); }
    });
    app.querySelectorAll(selector).forEach(function (panel) {
      if (panels.has(panel)) return;
      panels.add(panel);
      // Localization can replace a panel while retaining its temporary classes.
      if (panel.hasAttribute('data-tc-process-motion')) finish(panel);
      else observer.observe(panel);
    });
    resume();
  }

  function scheduleScan() {
    if (scheduled) return;
    scheduled = window.requestAnimationFrame(function () { scheduled = 0; scan(); });
  }
  const changes = new MutationObserver(scheduleScan);
  changes.observe(document.documentElement, {
    childList: true, subtree: true,
    attributes: true, attributeFilter: ['open', 'data-tc-i18n-state']
  });
  document.addEventListener('terracle:localized', scheduleScan);
  document.addEventListener('close', scheduleScan, true);
  document.addEventListener('visibilitychange', resume);
  window.addEventListener('pagehide', function () {
    window.cancelAnimationFrame(scheduled);
    scheduled = 0;
    settleActive();
  });
  window.addEventListener('pageshow', scheduleScan);

  function preferenceChanged() {
    if (reducedMotion.matches) settleActive();
    scheduleScan();
  }
  if (reducedMotion.addEventListener) reducedMotion.addEventListener('change', preferenceChanged);
  else if (reducedMotion.addListener) reducedMotion.addListener(preferenceChanged);
  scan();
})();
