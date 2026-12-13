(function () {
  'use strict';

  const app = document.getElementById('app');
  if (!app || !('IntersectionObserver' in window)) return;
  const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  if (motionQuery.matches) return;

  const locale = (new URLSearchParams(location.search).get('lang') || 'ko').toLowerCase();
  const charSelector = [
    '.tc-unified-hero h1', '.tc-product-hero h1', '.tn-hero h1',
    '.tc-about h2',
    '.tc-about-feature__title', '.tc-about-business__statement',
    '.tc-about-vision h3', '.tc-about-ceo__intro'
  ].join(',');
  const paragraphSelector = '.tc-about section:not(.tc-about-hero) p';
  const forbiddenSelector = 'a,button,input,select,textarea,svg,canvas,img,video,audio,iframe,[contenteditable]';
  const states = new WeakMap();
  const tracked = new Set();
  const inView = new Set();
  let scheduled = false;
  let disabled = false;
  let graphemes;
  let words;
  try {
    graphemes = new Intl.Segmenter(locale, { granularity: 'grapheme' });
    words = new Intl.Segmenter(locale, { granularity: 'word' });
  } catch (_) {
    // Older engines retain intact text and use the paragraph fade only.
  }

  function localeReady() {
    return !['en', 'zh'].includes(locale)
      || document.documentElement.getAttribute('data-tc-i18n-state') === 'ready';
  }

  function blocked() {
    return disabled || motionQuery.matches || !localeReady()
      || Boolean(document.querySelector('dialog[open]'))
      || document.visibilityState === 'hidden';
  }

  function semanticText(element) {
    function read(node) {
      if (node.nodeType === 3) return node.nodeValue;
      if (node.nodeType !== 1 || node.classList.contains('tc-text-accessible')) return '';
      if (node.tagName === 'BR') return ' ';
      const content = Array.from(node.childNodes).map(read).join('');
      return content + (node.classList.contains('line') ? ' ' : '');
    }
    return read(element).replace(/\s+/g, ' ').trim();
  }

  function observeChanges() {
    mutationObserver.observe(document.body, {
      subtree: true, childList: true, characterData: true,
      attributes: true, attributeFilter: ['hidden', 'open']
    });
  }

  function mutate(callback) {
    mutationObserver.disconnect();
    try { callback(); } finally { if (!disabled) observeChanges(); }
  }

  function finish(element, state) {
    if (state.timer) window.clearTimeout(state.timer);
    mutate(function () {
      (state.runs || []).forEach(function (run) {
        if (!element.contains(run.container)) return;
        // Preserve an external text update made while the animation was running.
        const text = run.container.textContent;
        run.container.replaceWith(text === run.original.nodeValue ? run.original : document.createTextNode(text));
      });
      if (state.accessible && element.contains(state.accessible)) state.accessible.remove();
      element.classList.remove('tc-text-playing', 'tc-paragraph-playing');
      element.style.removeProperty('--tc-paragraph-delay');
      element.setAttribute('data-tc-text-reveal', 'done');
    });
    state.playing = false;
    state.done = true;
    state.runs = [];
    state.accessible = null;
  }

  function wordUnits(token) {
    if (!words || !/[\u3400-\u9fff]/u.test(token)) return [token];
    const units = [];
    let opening = '';
    for (const part of words.segment(token)) {
      const value = part.segment;
      if (/^[\(\[\{（［｛「『【《“‘]+$/u.test(value)) {
        opening += value;
      } else if (!part.isWordLike && units.length && /^[\p{P}\p{S}]+$/u.test(value)) {
        units[units.length - 1] += value;
      } else {
        units.push(opening + value);
        opening = '';
      }
    }
    if (opening) units.push(opening);
    return units;
  }

  function splitText(element, state) {
    const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
    const nodes = [];
    let node;
    while ((node = walker.nextNode())) {
      if (node.nodeValue && !node.parentElement.closest('.tc-text-accessible,[aria-hidden="true"]')) nodes.push(node);
    }
    const count = nodes.reduce(function (total, item) {
      return total + Array.from(graphemes.segment(item.nodeValue)).filter(function (part) { return !/^\s+$/u.test(part.segment); }).length;
    }, 0);
    if (!count || count > 240) return false;
    const spread = Math.min(650, Math.max(360, (count - 1) * 30));
    let index = 0;
    state.runs = [];
    nodes.forEach(function (original) {
      const run = document.createElement('span');
      run.className = 'tc-text-run';
      run.setAttribute('aria-hidden', 'true');
      for (const token of original.nodeValue.match(/\s+|\S+/gu) || []) {
        if (/^\s+$/u.test(token)) {
          run.appendChild(document.createTextNode(token));
          continue;
        }
        wordUnits(token).forEach(function (unit) {
          const word = document.createElement('span');
          word.className = 'tc-text-word';
          for (const part of graphemes.segment(unit)) {
            const character = document.createElement('span');
            character.className = 'tc-text-char';
            character.textContent = part.segment;
            character.style.setProperty('--tc-char-delay', Math.round(index * spread / Math.max(1, count - 1)) + 'ms');
            word.appendChild(character);
            index += 1;
          }
          run.appendChild(word);
        });
      }
      original.replaceWith(run);
      state.runs.push({ container: run, original: original });
    });
    const accessible = document.createElement('span');
    accessible.className = 'tc-text-accessible';
    accessible.textContent = state.source;
    element.appendChild(accessible);
    state.accessible = accessible;
    state.duration = spread + 500;
    return true;
  }

  function play(element) {
    const state = states.get(element);
    if (!state || state.done || state.playing || blocked() || !element.isConnected || element.closest('[hidden]')) return;
    const style = window.getComputedStyle(element);
    if (style.display === 'none' || style.visibility === 'hidden') return;
    state.playing = true;
    intersectionObserver.unobserve(element);
    inView.delete(element);
    mutate(function () {
      const characters = state.kind === 'characters' && graphemes && !element.querySelector(forbiddenSelector) && splitText(element, state);
      element.setAttribute('data-tc-text-reveal', characters ? 'characters' : 'paragraph');
      if (characters) {
        element.classList.add('tc-text-playing');
      } else {
        const siblings = element.parentElement ? Array.from(element.parentElement.children).filter(function (item) { return item.tagName === 'P'; }) : [];
        const delay = Math.max(0, siblings.indexOf(element)) % 4 * 45;
        element.style.setProperty('--tc-paragraph-delay', delay + 'ms');
        element.classList.add('tc-paragraph-playing');
        state.duration = 620 + delay;
      }
    });
    // Restore the original markup even if CSS or animationend is unavailable.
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
    const source = semanticText(element);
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
    app.querySelectorAll(charSelector).forEach(function (element) { register(element, 'characters'); });
    app.querySelectorAll(paragraphSelector).forEach(function (element) {
      if (!element.matches(charSelector)) register(element, 'paragraph');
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
