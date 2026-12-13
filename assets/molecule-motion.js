(function () {
  'use strict';

  const root = document.getElementById('teracleDepolySection');
  if (!root || !('IntersectionObserver' in window)) return;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  if (reducedMotion.matches) return;

  const diagrams = Array.from(root.querySelectorAll('.td-flow-layout, .tc-molecule-mobile'));
  const locale = (new URLSearchParams(location.search).get('lang') || 'ko').toLowerCase();
  const inView = new Set();
  const introTimers = new Map();
  const replayTimers = new Map();
  let disabled = false;

  function blocked() {
    const state = document.documentElement.getAttribute('data-tc-i18n-state');
    return disabled || reducedMotion.matches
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

  function resume() {
    if (document.visibilityState === 'hidden') {
      introTimers.forEach(function (_, diagram) { finishIntro(diagram); });
      replayTimers.forEach(function (_, svg) { finishReplay(svg); });
      return;
    }
    inView.forEach(play);
  }

  const observer = new IntersectionObserver(function (entries) {
    entries.forEach(function (entry) {
      if (entry.isIntersecting && entry.intersectionRatio >= .18) {
        inView.add(entry.target);
        play(entry.target);
      } else {
        inView.delete(entry.target);
        if (introTimers.has(entry.target)) finishIntro(entry.target);
      }
    });
  }, { threshold: .18, rootMargin: '0px 0px -5% 0px' });
  diagrams.forEach(function (diagram) { observer.observe(diagram); });

  root.querySelectorAll('.td-item').forEach(function (card) {
    const svg = card.querySelector('.tc-molecule-vector');
    const diagram = card.closest('.td-flow-layout');
    if (!svg || !diagram) return;
    function replay() {
      if (blocked() || !inView.has(diagram) || replayTimers.has(svg)
        || diagram.getAttribute('data-tc-molecule-motion') !== 'done') return;
      svg.classList.add('tc-molecule-replaying');
      replayTimers.set(svg, window.setTimeout(function () { finishReplay(svg); }, 1250));
    }
    card.addEventListener('mouseenter', replay);
    card.addEventListener('focus', replay);
    card.addEventListener('click', replay);
  });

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
    introTimers.forEach(function (_, diagram) { finishIntro(diagram); });
    replayTimers.forEach(function (_, svg) { finishReplay(svg); });
    inView.clear();
  }
  if (reducedMotion.addEventListener) reducedMotion.addEventListener('change', stop);
  else if (reducedMotion.addListener) reducedMotion.addListener(stop);
})();
