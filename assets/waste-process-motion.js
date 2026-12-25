(function () {
  'use strict';
  if (window.__tcWasteProcessMotion) return;
  window.__tcWasteProcessMotion = true;

  function init() {
    const app = document.getElementById('app');
    if (!app) return;
    const selector = '#recyclable [data-waste-process]';
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (!('IntersectionObserver' in window) || typeof Element.prototype.animate !== 'function') return;
    const locale = (new URLSearchParams((document.documentElement.dataset.route||location.search)).get('lang') || 'ko').toLowerCase();
    const states = new Map();
    const byStage = new WeakMap();
    let scheduled = 0;
    let watching = false;
    let leaving = false;

    function setState(state, value) { state.root.dataset.wasteState = value; }
    function finish(state, value, keepLayers) {
      state.done = true;
      state.poster.removeEventListener('load', state.loaded);
      state.poster.removeEventListener('error', state.failed);
      if (state.cancelSourceLoad) state.cancelSourceLoad();
      state.animations.forEach(function (animation) { animation.cancel(); });
      state.animations = [];
      if (!keepLayers) state.root.removeAttribute('data-waste-enhanced');
      observer.unobserve(state.stage);
      setState(state, value);
    }
    function globallyBlocked() {
      const localeReady = !['en', 'zh'].includes(locale)
        || ['ready', 'failed'].includes(document.documentElement.dataset.tcI18nState);
      return leaving || document.hidden || !localeReady
        || Boolean(document.querySelector('dialog[open]'));
    }
    function sync(state) {
      if (state.disposed) return;
      if (!state.root.isConnected) {
        dispose(state);
        watchGlobals(states.size > 0);
        return;
      }
      if (reducedMotion.matches) {
        if (state.root.dataset.wasteState !== 'reduced') finish(state, 'reduced', false);
        return;
      }
      if (state.done) {
        if (state.root.dataset.wasteState === 'reduced') setState(state, 'complete');
        return;
      }
      if (!state.prepared) return;
      const globalBlock = globallyBlocked();
      if (!state.started) {
        if (globalBlock) state.root.removeAttribute('data-waste-enhanced');
        else state.root.dataset.wasteEnhanced = 'true';
      }
      if (globalBlock || !state.visible) {
        if (state.root.dataset.wasteState === 'playing') {
          state.animations.forEach(function (animation) {
            if (animation.playState === 'running') animation.pause();
          });
          setState(state, 'paused');
        }
        return;
      }
      if (state.root.dataset.wasteState !== 'playing') {
        state.root.dataset.wasteEnhanced = 'true';
        state.started = true;
        // Finished pieces retain their final frame; only paused pieces resume.
        state.animations.forEach(function (animation) {
          if (animation.playState === 'paused') animation.play();
        });
        setState(state, 'playing');
      }
    }
    function syncAll() { states.forEach(sync); }

    const observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        const state = byStage.get(entry.target);
        if (!state || state.disposed) return;
        state.visible = entry.isIntersecting && entry.intersectionRatio >= .2;
        sync(state);
      });
    }, { threshold: [0, .2] });

    function assetURL(state) {
      try {
        const declared = new URL(state.source.dataset.wasteSrc, location.href);
        const requested = new URL(state.poster.getAttribute('src'), location.href);
        const loaded = new URL(state.poster.currentSrc || state.poster.src, location.href);
        return declared.origin === location.origin && declared.href === requested.href
          && declared.href === loaded.href ? declared.href : '';
      } catch (_) { return ''; }
    }
    function loadSource(state, url) {
      return new Promise(function (resolve) {
        function settle(ok) {
          state.source.removeEventListener('load', loaded);
          state.source.removeEventListener('error', failed);
          state.cancelSourceLoad = null;
          resolve(ok);
        }
        function loaded() { settle(true); }
        function failed() { settle(false); }
        state.cancelSourceLoad = function () { settle(false); };
        state.source.addEventListener('load', loaded);
        state.source.addEventListener('error', failed);
        // A cloned diagram may carry an old href. Rebind only the verified source.
        state.source.removeAttribute('href');
        state.source.setAttribute('href', url);
      });
    }
    function prepare(state) {
      if (state.disposed || state.done || state.prepared || state.decoding
        || !state.poster.complete || !state.poster.naturalWidth) return;
      state.decoding = true;
      Promise.resolve().then(function () {
        return state.poster.decode ? state.poster.decode() : undefined;
      }).then(function () {
        if (state.disposed || state.done || !state.root.isConnected) return;
        state.sourceURL = assetURL(state);
        if (!state.sourceURL) return false;
        return loadSource(state, state.sourceURL);
      }).then(function (sourceLoaded) {
        state.decoding = false;
        if (state.disposed || state.done || !state.root.isConnected) return;
        if (!sourceLoaded || assetURL(state) !== state.sourceURL
          || state.source.getAttribute('href') !== state.sourceURL) {
          finish(state, 'complete', false);
          return;
        }
        const distance = window.innerWidth <= 640 ? 14 : 24;
        function animate(piece, delay, duration, offset) {
          const animation = piece.animate([
            { opacity: 0, transform: 'translateY(' + offset + 'px)' },
            { opacity: 1, transform: 'translateY(0px)' }
          ], { delay: delay, duration: duration, easing: 'cubic-bezier(.22,.7,.25,1)', fill: 'both' });
          animation.pause();
          animation.currentTime = 0;
          state.animations.push(animation);
        }
        try {
          state.materials.forEach(function (piece, index) { animate(piece, index * 70, 700, distance); });
          animate(state.flow[0], 900, 620, -distance / 2);
          state.outputs.forEach(function (piece, index) { animate(piece, 1300 + index * 110, 700, -distance / 2); });
        } catch (_) {
          finish(state, 'complete', false);
          return;
        }
        state.prepared = true;
        // Swap the poster only after every layer has its paused first frame.
        setState(state, 'ready');
        Promise.all(state.animations.map(function (animation) { return animation.finished; }))
          .then(function () {
            if (!state.disposed && !state.done) finish(state, 'complete', true);
          }).catch(function () { /* Cancellation restores the static artwork. */ });
        sync(state);
      }).catch(function () {
        state.decoding = false;
        if (!state.disposed && !state.done) finish(state, 'complete', false);
      });
    }

    function dispose(state) {
      state.disposed = true;
      state.poster.removeEventListener('load', state.loaded);
      state.poster.removeEventListener('error', state.failed);
      if (state.cancelSourceLoad) state.cancelSourceLoad();
      state.animations.forEach(function (animation) { animation.cancel(); });
      observer.unobserve(state.stage);
      byStage.delete(state.stage);
      states.delete(state.root);
      state.root.removeAttribute('data-waste-enhanced');
      state.root.removeAttribute('data-waste-state');
    }
    function pageHide() {
      leaving = true;
      window.cancelAnimationFrame(scheduled);
      scheduled = 0;
      syncAll();
    }
    function pageShow() { leaving = false; scheduleScan(); }
    const modalChanges = new MutationObserver(syncAll);
    function watchGlobals(enabled) {
      if (watching === enabled) return;
      watching = enabled;
      const action = enabled ? 'addEventListener' : 'removeEventListener';
      document[action]('visibilitychange', syncAll);
      document[action]('terracle:localized', syncAll);
      window[action]('pagehide', pageHide);
      window[action]('pageshow', pageShow);
      if (reducedMotion.addEventListener) reducedMotion[action]('change', syncAll);
      else reducedMotion[enabled ? 'addListener' : 'removeListener'](syncAll);
      if (enabled) {
        leaving = false;
        modalChanges.observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['open'] });
      } else modalChanges.disconnect();
    }
    function register(root) {
      if (states.has(root)) return;
      const stage = root.querySelector('.tc-waste-stage');
      const poster = root.querySelector('.tc-waste-poster');
      const source = root.querySelector('.tc-waste-layers defs image[data-waste-src]');
      function pieces(name) {
        return Array.from(root.querySelectorAll('.tc-waste-piece[data-stage="' + name + '"]'))
          .sort(function (a, b) { return Number(a.dataset.order || 0) - Number(b.dataset.order || 0); });
      }
      const materials = pieces('material'), flow = pieces('flow'), outputs = pieces('output');
      if (!stage || !poster || !source || materials.length !== 11 || flow.length !== 1 || outputs.length !== 3) return;
      const state = { root: root, stage: stage, poster: poster, source: source, materials: materials, flow: flow, outputs: outputs,
        sourceSignature: source.dataset.wasteSrc + '|' + poster.getAttribute('src') + '|' + poster.getAttribute('srcset'),
        pieces: materials.concat(flow, outputs), animations: [], visible: false, prepared: false, started: false, done: false, disposed: false };
      state.loaded = function () { prepare(state); };
      state.failed = function () { if (!state.disposed && !state.done) finish(state, 'complete', false); };
      root.removeAttribute('data-waste-enhanced');
      root.removeAttribute('data-waste-state');
      states.set(root, state);
      byStage.set(stage, state);
      observer.observe(stage);
      if (reducedMotion.matches) finish(state, 'reduced', false);
      else {
        poster.addEventListener('load', state.loaded);
        poster.addEventListener('error', state.failed);
        prepare(state);
      }
    }
    function scan() {
      scheduled = 0;
      states.forEach(function (state) {
        if (!app.contains(state.root) || state.root.querySelector('.tc-waste-stage') !== state.stage
          || state.root.querySelector('.tc-waste-poster') !== state.poster
          || state.root.querySelector('.tc-waste-layers defs image[data-waste-src]') !== state.source
          || state.sourceSignature !== state.source.dataset.wasteSrc + '|' + state.poster.getAttribute('src') + '|' + state.poster.getAttribute('srcset')
          || (state.prepared && state.source.getAttribute('href') !== state.sourceURL)
          || state.pieces.some(function (piece) { return !state.root.contains(piece); })) dispose(state);
      });
      app.querySelectorAll(selector).forEach(register);
      watchGlobals(states.size > 0);
      syncAll();
    }
    function scheduleScan() {
      if (!scheduled) scheduled = window.requestAnimationFrame(scan);
    }
    new MutationObserver(scheduleScan).observe(app, {
      subtree: true, childList: true, attributes: true, attributeFilter: ['src', 'srcset', 'href', 'data-waste-src']
    });
    scan();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init, { once: true });
  else init();
})();
