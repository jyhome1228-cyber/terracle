(function () {
  'use strict';

  const frame = document.getElementById('terracleHeroVideo');
  const hero = frame && frame.closest('.terracle-hero-video-section');
  if (!hero || window.__tcHeroMedia) return;
  window.__tcHeroMedia = true;

  const origin = 'https://player.vimeo.com';
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const locale = new URLSearchParams((document.documentElement.dataset.route||location.search)).get('lang') || 'ko';
  const poster = document.createElement('img');
  poster.className = 'tc-hero-poster';
  poster.src = './assets/hero-factory-poster.jpg';
  poster.alt = ({ en: "Terracle's Dangjin factory", zh: 'Terracle 唐津工厂全景' })[locale] || '테라클 당진공장 전경';
  poster.width = 1280;
  poster.height = 720;
  poster.fetchPriority = 'high';
  poster.decoding = 'async';
  frame.before(poster);
  frame.tabIndex = -1;
  frame.setAttribute('aria-hidden', 'true');
  hero.setAttribute('aria-label', poster.alt);

  let inView = hero.getBoundingClientRect().bottom > 0 && hero.getBoundingClientRect().top < innerHeight;
  let ready = false;
  let subscribed = false;
  let lastCommand = '';

  function allowed() {
    return inView && !document.hidden && !reducedMotion.matches
      && !navigator.connection?.saveData && !document.querySelector('dialog[open],#terracleIntro:not([hidden]):not(.is-done)');
  }

  // Vimeo's official player protocol. Accept only messages from this iframe.
  function send(method, value) {
    if (!frame.contentWindow || !frame.hasAttribute('src')) return;
    const message = { method: method };
    if (value !== undefined) message.value = value;
    frame.contentWindow.postMessage(message, origin);
  }

  function sync() {
    if (reducedMotion.matches) hero.classList.remove('has-playing-video');
    if (!frame.hasAttribute('src') && allowed()) {
      // Subpages remove the homepage before this script runs, so they never
      // request the background video or its poster.
      frame.src = frame.dataset.src;
    }
    if (!ready) return;
    const command = allowed() ? 'play' : 'pause';
    if (command !== lastCommand) {
      lastCommand = command;
      send(command);
    }
  }

  function subscribe() {
    if (!subscribed) {
      subscribed = true;
      ['playing', 'timeupdate', 'error'].forEach(function (event) { send('addEventListener', event); });
    }
    ready = true;
    sync();
  }

  window.addEventListener('message', function (event) {
    if (event.origin !== origin || event.source !== frame.contentWindow) return;
    let data = event.data;
    if (typeof data === 'string') {
      try { data = JSON.parse(data); } catch (_) { return; }
    }
    if (!data || typeof data !== 'object') return;
    if (data.event === 'ready' || data.method === 'ping') subscribe();
    if (data.event === 'playing' || (data.event === 'timeupdate' && data.data?.seconds > 0)) {
      if (allowed()) hero.classList.add('has-playing-video');
      else send('pause');
    }
    if (data.event === 'error') hero.classList.remove('has-playing-video');
  });

  frame.addEventListener('load', function () { send('ping'); });
  frame.addEventListener('error', function () { hero.classList.remove('has-playing-video'); });
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (entries) {
      inView = entries[0].isIntersecting;
      sync();
    }, { threshold: 0 }).observe(hero);
  }
  new MutationObserver(sync).observe(document.body, {
    subtree: true, attributes: true, attributeFilter: ['open']
  });
  document.addEventListener('close', sync, true);
  document.addEventListener('terracle:intro-complete', sync);
  document.addEventListener('visibilitychange', sync);
  window.addEventListener('pagehide', function () {
    if (ready) send('pause');
    lastCommand = '';
  });
  window.addEventListener('pageshow', sync);
  if (reducedMotion.addEventListener) reducedMotion.addEventListener('change', sync);
  else if (reducedMotion.addListener) reducedMotion.addListener(sync);
  sync();
})();
