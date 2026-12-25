(function () {
  'use strict';

  if (window.__tcCircularFlowMotion || !('IntersectionObserver' in window)
    || !('MutationObserver' in window)) return;
  window.__tcCircularFlowMotion = true;

  const selector = '#app .tc-about .tc-about-business__visual';
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const figures = new Set();
  const inView = new Set();
  const timers = new Map();
  let scheduled = 0;

  function blocked() {
    const locale = (new URLSearchParams((document.documentElement.dataset.route||location.search)).get('lang') || 'ko').toLowerCase();
    const state = document.documentElement.getAttribute('data-tc-i18n-state');
    return reducedMotion.matches
      || (/^(en|zh)(-|$)/.test(locale) && !['ready', 'failed'].includes(state))
      || document.visibilityState === 'hidden'
      || Boolean(document.querySelector('dialog[open]'));
  }

  function finish(figure) {
    window.clearTimeout(timers.get(figure));
    timers.delete(figure);
    inView.delete(figure);
    observer.unobserve(figure);
    figure.classList.remove('is-flow-playing');
    figure.dataset.flowMotion = 'done';
  }

  function play(figure) {
    if (blocked() || !figure.isConnected || figure.dataset.flowMotion
      || !figure.querySelector('.tc-circular-flow-svg')) return;
    figure.dataset.flowMotion = 'playing';
    figure.classList.add('is-flow-playing');
    // The final tracer ends at 3.3s; release all temporary animation styles.
    timers.set(figure, window.setTimeout(function () { finish(figure); }, 3800));
  }

  function resume() {
    if (blocked()) {
      timers.forEach(function (_, figure) { finish(figure); });
      return;
    }
    inView.forEach(play);
  }

  const observer = new IntersectionObserver(function (entries) {
    entries.forEach(function (entry) {
      const figure = entry.target;
      if (entry.isIntersecting && entry.intersectionRatio >= .18) {
        inView.add(figure);
        play(figure);
      } else {
        inView.delete(figure);
        // Let an active sequence finish while partly visible; stop once offscreen.
        if (!entry.isIntersecting && timers.has(figure)) finish(figure);
      }
    });
  }, { threshold: [0, .18], rootMargin: '0px 0px -5% 0px' });

  function scan() {
    figures.forEach(function (figure) {
      if (!figure.isConnected || !figure.matches(selector)
        || !figure.querySelector('.tc-circular-flow-svg')) {
        finish(figure);
        figures.delete(figure);
      }
    });

    document.querySelectorAll(selector).forEach(function (figure) {
      if (figures.has(figure) || !figure.querySelector('.tc-circular-flow-svg')) return;
      figures.add(figure);
      // A translated/cloned figure may retain a completed or interrupted state.
      if (figure.dataset.flowMotion) {
        finish(figure);
      } else {
        figure.classList.remove('is-flow-playing');
        observer.observe(figure);
      }
    });
    resume();
  }

  function scheduleScan() {
    if (scheduled) return;
    scheduled = window.requestAnimationFrame(function () {
      scheduled = 0;
      scan();
    });
  }

  // About is rendered into #app, and localization may replace that subtree.
  // Watching only the relevant attributes avoids observing our animation classes.
  const changes = new MutationObserver(scheduleScan);
  changes.observe(document.documentElement, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ['open', 'data-tc-i18n-state']
  });

  document.addEventListener('terracle:localized', scheduleScan);
  document.addEventListener('close', scheduleScan, true);
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'hidden') {
      timers.forEach(function (_, figure) { finish(figure); });
    } else {
      scheduleScan();
    }
  });
  window.addEventListener('pagehide', function () {
    window.cancelAnimationFrame(scheduled);
    scheduled = 0;
    timers.forEach(function (_, figure) { finish(figure); });
  });
  window.addEventListener('pageshow', scheduleScan);

  function motionPreferenceChanged() {
    if (reducedMotion.matches) timers.forEach(function (_, figure) { finish(figure); });
    scheduleScan();
  }
  if (reducedMotion.addEventListener) reducedMotion.addEventListener('change', motionPreferenceChanged);
  else if (reducedMotion.addListener) reducedMotion.addListener(motionPreferenceChanged);

  scan();
})();
