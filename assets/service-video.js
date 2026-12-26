(function () {
  'use strict';

  const frame = document.querySelector('.tc-service-test-video iframe');
  if (!frame || frame.dataset.tcVideoReady) return;
  const url = new URL(frame.src, location.href);
  if (!['https://www.youtube-nocookie.com', 'https://www.youtube.com'].includes(url.origin)
    || url.pathname !== '/embed/arCUoYVPSUM') return;
  frame.dataset.tcVideoReady = 'true';

  const origin = url.origin;
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const params = { enablejsapi: '1', controls: '1', disablekb: '0', fs: '1', playsinline: '1', origin: location.origin };
  Object.keys(params).forEach(function (key) { url.searchParams.set(key, params[key]); });
  if (reducedMotion.matches) url.searchParams.set('autoplay', '0');
  frame.allowFullscreen = true;
  frame.id = frame.id || 'terracleServiceVideo';

  const column = frame.closest('.tc-service-video-column') || frame.parentElement;
  if (!column.querySelector('.tc-service-video-fallback')) {
    const link = document.createElement('a');
    link.className = 'tc-service-video-fallback';
    link.href = 'https://www.youtube.com/watch?v=arCUoYVPSUM';
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.dataset.noTranslate='true';
    link.textContent = ({en:'Watch on YouTube',zh:'在 YouTube 上观看'})[document.documentElement.lang.split('-')[0]] || 'YouTube에서 영상 보기';
    column.appendChild(link);
  }

  const rect = frame.getBoundingClientRect();
  let inView = rect.bottom > 0 && rect.top < innerHeight && rect.right > 0 && rect.left < innerWidth;
  let leaving = false;
  let ready = false;
  let pendingPause = false;
  let retry = 0;
  function send(message) {
    if (frame.isConnected) frame.contentWindow?.postMessage(JSON.stringify(message), origin);
  }
  function command(func, args) { send({ event: 'command', func: func, args: args || [] }); }
  function inactive() { return leaving || document.hidden || !inView; }
  function pause() { if (!ready) pendingPause = true; command('pauseVideo'); }
  function sync() { if (inactive()) pause(); }

  // Only request pauses: returning to the page never overrides a user's pause.
  function listen() {
    clearInterval(retry);
    ready = false;
    let attempts = 0;
    function ping() {
      send({ event: 'listening', id: frame.id, channel: 'widget' });
      if (++attempts >= 20) clearInterval(retry);
    }
    retry = setInterval(ping, 500);
    ping();
  }
  window.addEventListener('message', function (event) {
    if (event.origin !== origin || event.source !== frame.contentWindow) return;
    let data = event.data;
    if (typeof data === 'string') {
      try { data = JSON.parse(data); } catch (_) { return; }
    }
    if (!data || typeof data !== 'object') return;
    if (data.event === 'onReady' || data.event === 'initialDelivery') {
      clearInterval(retry);
      if (!ready) command('addEventListener', ['onStateChange']);
      ready = true;
      if (pendingPause || inactive() || reducedMotion.matches) pause();
      pendingPause = false;
    }
    const state = data.event === 'onStateChange' ? data.info : data.info?.playerState;
    if (state === 1 && inactive()) pause();
  });
  frame.addEventListener('load', listen);
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (entries) {
      inView = entries[0].isIntersecting && entries[0].intersectionRatio > 0;
      sync();
    }).observe(frame);
  }
  document.addEventListener('visibilitychange', sync);
  window.addEventListener('pagehide', function () { leaving = true; clearInterval(retry); pause(); });
  window.addEventListener('pageshow', function () { leaving = false; if (!ready) listen(); sync(); });
  function motionChange() { if (reducedMotion.matches) pause(); }
  if (reducedMotion.addEventListener) reducedMotion.addEventListener('change', motionChange);
  else if (reducedMotion.addListener) reducedMotion.addListener(motionChange);
  if (url.href !== frame.src) frame.src = url.href;
  listen();
  sync();
})();
