(function () {
  'use strict';

  const app = document.getElementById('app');
  if (!app || window.__tcMoleculeMotion || !('IntersectionObserver' in window)) return;
  window.__tcMoleculeMotion = true;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  const selector = '#teracleDepolySection .td-flow-layout, #teracleDepolySection .tc-molecule-mobile';
  const diagrams = new Set();
  const registeredCards = new WeakSet();
  const locale = (new URLSearchParams((document.documentElement.dataset.route||location.search)).get('lang') || 'ko').toLowerCase();
  const inView = new Set();
  const introTimers = new Map();
  const replayTimers = new Map();
  let scheduled = 0;

  function blocked() {
    const state = document.documentElement.getAttribute('data-tc-i18n-state');
    return reducedMotion.matches
      || (['en', 'zh'].includes(locale) && !['ready', 'failed'].includes(state))
      || document.visibilityState === 'hidden'
      || Boolean(document.querySelector('dialog[open]'));
  }

  function finishIntro(diagram) {
    window.clearTimeout(introTimers.get(diagram));
    introTimers.delete(diagram);
    diagram.classList.remove('tc-molecule-playing');
    diagram.setAttribute('data-tc-molecule-motion', 'done');
  }

  function finishReplay(svg) {
    window.clearTimeout(replayTimers.get(svg));
    replayTimers.delete(svg);
    svg.classList.remove('tc-molecule-replaying');
  }

  function play(diagram) {
    if (blocked() || !diagram.isConnected || diagram.hasAttribute('data-tc-molecule-motion')) return;
    diagram.setAttribute('data-tc-molecule-motion', 'playing');
    diagram.classList.add('tc-molecule-playing');
    // The longest stage finishes at 2280ms; always return to unmodified artwork.
    introTimers.set(diagram, window.setTimeout(function () { finishIntro(diagram); }, 2500));
  }

  function settleActive() {
    introTimers.forEach(function (_, diagram) { finishIntro(diagram); });
    replayTimers.forEach(function (_, svg) { finishReplay(svg); });
  }

  function resume() {
    if (blocked()) settleActive();
    else inView.forEach(play);
  }

  const observer = new IntersectionObserver(function (entries) {
    entries.forEach(function (entry) {
      if (entry.isIntersecting && entry.intersectionRatio >= .18) {
        inView.add(entry.target);
        play(entry.target);
      } else {
        inView.delete(entry.target);
        if (!entry.isIntersecting) {
          if (introTimers.has(entry.target)) finishIntro(entry.target);
          replayTimers.forEach(function (_, svg) {
            if (entry.target.contains(svg)) finishReplay(svg);
          });
        }
      }
    });
  }, { threshold: [0, .18], rootMargin: '0px 0px -5% 0px' });

  function registerCard(card) {
    if (registeredCards.has(card)) return;
    const svg = card.querySelector('.tc-molecule-vector');
    const diagram = card.closest('.td-flow-layout');
    if (!svg || !diagram) return;
    registeredCards.add(card);
    function replay() {
      if (blocked() || !inView.has(diagram) || replayTimers.has(svg)
        || diagram.getAttribute('data-tc-molecule-motion') !== 'done') return;
      svg.classList.add('tc-molecule-replaying');
      replayTimers.set(svg, window.setTimeout(function () { finishReplay(svg); }, 1250));
    }
    card.addEventListener('mouseenter', replay);
    card.addEventListener('focusin', replay);
    card.addEventListener('click', replay);
  }

  function scan() {
    diagrams.forEach(function (diagram) {
      if (!diagram.isConnected) {
        if (introTimers.has(diagram)) finishIntro(diagram);
        observer.unobserve(diagram);
        diagrams.delete(diagram);
        inView.delete(diagram);
      }
    });
    replayTimers.forEach(function (_, svg) {
      if (!svg.isConnected) finishReplay(svg);
    });
    app.querySelectorAll(selector).forEach(function (diagram) {
      if (diagrams.has(diagram)) return;
      diagrams.add(diagram);
      if (diagram.getAttribute('data-tc-molecule-motion') === 'playing') finishIntro(diagram);
      observer.observe(diagram);
    });
    app.querySelectorAll('#teracleDepolySection .td-item').forEach(registerCard);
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
