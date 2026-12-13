(function () {
  'use strict';

  const panels = Array.from(document.querySelectorAll('.tc-service-test-process-bottom .tc-service-process'));
  if (!panels.length || !('IntersectionObserver' in window)) return;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  if (reducedMotion.matches) return;
  const locale = (new URLSearchParams(location.search).get('lang') || 'ko').toLowerCase();
  const inView = new Set();
  const timers = new Map();
  let disabled = false;

  function blocked() {
    const state = document.documentElement.getAttribute('data-tc-i18n-state');
    const translating = ['en', 'zh'].includes(locale) && !['ready', 'failed'].includes(state);
    return disabled || reducedMotion.matches || translating
      || document.visibilityState === 'hidden'
      || Boolean(document.querySelector('dialog[open]'));
  }

  function finish(panel) {
    window.clearTimeout(timers.get(panel));
    timers.delete(panel);
    panel.classList.remove('tc-process-playing');
    panel.setAttribute('data-tc-process-motion', 'done');
  }

  function play(panel) {
    if (blocked() || !panel.isConnected || panel.hasAttribute('data-tc-process-motion')) return;
    panel.setAttribute('data-tc-process-motion', 'playing');
    panel.classList.add('tc-process-playing');
    observer.unobserve(panel);
    inView.delete(panel);
    timers.set(panel, window.setTimeout(function () { finish(panel); }, 1600));
  }

  function resume() { inView.forEach(play); }

  const observer = new IntersectionObserver(function (entries) {
    entries.forEach(function (entry) {
      if (entry.isIntersecting) {
        inView.add(entry.target);
        play(entry.target);
      } else {
        inView.delete(entry.target);
      }
    });
  }, { threshold: .2, rootMargin: '0px 0px -8% 0px' });

  panels.forEach(function (panel) { observer.observe(panel); });
  const localeObserver = new MutationObserver(resume);
  localeObserver.observe(document.documentElement, {
    attributes: true, attributeFilter: ['data-tc-i18n-state']
  });
  document.addEventListener('terracle:localized', resume);
  document.addEventListener('close', resume, true);
  document.addEventListener('visibilitychange', resume);

  function stop(event) {
    if (!event.matches) return;
    disabled = true;
    observer.disconnect();
    localeObserver.disconnect();
    panels.forEach(finish);
    inView.clear();
  }
  if (reducedMotion.addEventListener) reducedMotion.addEventListener('change', stop);
  else if (reducedMotion.addListener) reducedMotion.addListener(stop);
})();
