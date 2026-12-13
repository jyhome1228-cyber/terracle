(function () {
  'use strict';

  const app = document.getElementById('app');
  if (!app || !('IntersectionObserver' in window)) return;
  const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  if (motionQuery.matches) return;

  const locale = (new URLSearchParams(location.search).get('lang') || 'ko').toLowerCase();
  const headingSelector = [
    '.tc-unified-hero h1', '.tc-product-hero h1', '.tn-hero h1',
    '.tc-about h2',
    '.tc-about-feature__title', '.tc-about-business__statement',
    '.tc-about-vision h3', '.tc-about-ceo__intro'
  ].join(',');
  const paragraphSelector = '.tc-about section:not(.tc-about-hero) p';
  const states = new WeakMap();
  const tracked = new Set();
  const inView = new Set();
  let scheduled = false;
  let disabled = false;
  function localeReady() {
    return !['en', 'zh'].includes(locale)
      || document.documentElement.getAttribute('data-tc-i18n-state') === 'ready';
  }

  function blocked() {
    return disabled || motionQuery.matches || !localeReady()
      || Boolean(document.querySelector('dialog[open]'))
      || document.visibilityState === 'hidden';
  }

  function observeChanges() {
    mutationObserver.observe(document.body, {
      subtree: true, childList: true, characterData: true,
      attributes: true, attributeFilter: ['hidden', 'open']
    });
  }

  function finish(element, state) {
    if (state.timer) window.clearTimeout(state.timer);
    element.classList.remove('tc-text-playing', 'tc-paragraph-playing');
    element.setAttribute('data-tc-text-reveal', 'done');
    state.playing = false;
    state.done = true;
  }

  function play(element) {
    const state = states.get(element);
    if (!state || state.done || state.playing || blocked() || !element.isConnected || element.closest('[hidden]')) return;
    const style = window.getComputedStyle(element);
    if (style.display === 'none' || style.visibility === 'hidden') return;
    state.playing = true;
    intersectionObserver.unobserve(element);
    inView.delete(element);
    const isHeading = state.kind === 'heading';
    element.setAttribute('data-tc-text-reveal', isHeading ? 'rise' : 'paragraph');
    element.classList.add(isHeading ? 'tc-text-playing' : 'tc-paragraph-playing');
    state.duration = isHeading ? 720 : 620;
    // Clear the temporary animation class even if animationend is unavailable.
    state.timer = window.setTimeout(function () { finish(element, state); }, state.duration + 100);
  }

  const intersectionObserver = new IntersectionObserver(function (entries) {
    entries.forEach(function (entry) {
      if (entry.isIntersecting) {
        inView.add(entry.target);
        play(entry.target);
      } else {
        inView.delete(entry.target);
      }
    });
  }, { threshold: 0.12, rootMargin: '0px 0px -4% 0px' });

  function register(element, kind) {
    if (element.closest('.trf-typewriter,[data-no-translate],.tn-article') || element.matches('[class*="kicker"]')) return;
    const source = element.textContent.replace(/\s+/g, ' ').trim();
    if (!source) return;
    const previous = states.get(element);
    if (previous && previous.source === source) return;
    if (previous && previous.playing) finish(element, previous);
    const state = { kind: kind, source: source, done: false, playing: false };
    states.set(element, state);
    tracked.add(element);
    intersectionObserver.observe(element);
  }

  function scan() {
    scheduled = false;
    if (disabled || blocked()) return;
    app.querySelectorAll(headingSelector).forEach(function (element) { register(element, 'heading'); });
    app.querySelectorAll(paragraphSelector).forEach(function (element) {
      if (!element.matches(headingSelector)) register(element, 'paragraph');
    });
    inView.forEach(play);
    tracked.forEach(function (element) {
      if (!element.isConnected) { intersectionObserver.unobserve(element); tracked.delete(element); inView.delete(element); }
    });
  }

  function schedule() {
    if (!scheduled && !disabled) {
      scheduled = true;
      window.requestAnimationFrame(scan);
    }
  }

  const mutationObserver = new MutationObserver(schedule);
  observeChanges();
  document.addEventListener('terracle:localized', schedule);
  document.addEventListener('close', schedule, true);
  document.addEventListener('visibilitychange', schedule);
  const stop = function (event) {
    if (!event.matches) return;
    disabled = true;
    mutationObserver.disconnect();
    intersectionObserver.disconnect();
    tracked.forEach(function (element) {
      const state = states.get(element);
      if (state && state.playing) finish(element, state);
    });
  };
  if (motionQuery.addEventListener) motionQuery.addEventListener('change', stop);
  else if (motionQuery.addListener) motionQuery.addListener(stop);
  schedule();
})();
