(function () {
  'use strict';

  const params = new URLSearchParams((document.documentElement.dataset.route||location.search));
  const language = (params.get('lang') || 'ko').toLowerCase();
  if (!['en', 'zh'].includes(language)) {
    document.documentElement.setAttribute('data-tc-i18n-state', 'ready');
    document.dispatchEvent(new CustomEvent('terracle:localized', { detail: { language: 'ko', state: 'ready' } }));
    return;
  }
  document.documentElement.setAttribute('data-tc-i18n-state', 'loading');

  document.documentElement.lang = language === 'zh' ? 'zh-CN' : 'en';
  const pageTitles = {
    en: { about: 'About Us', technology: 'Technology', monomer: 'Recycled Monomer', blacktio2: 'BlackTiO₂', service: 'Service', contact: 'Contact Us', recruit: 'Careers', meeting: 'Online Meeting', news: 'News' },
    zh: { about: '关于我们', technology: '技术', monomer: '再生单体', blacktio2: '黑色 TiO₂', service: '服务', contact: '联系我们', recruit: '人才招聘', meeting: '在线会议', news: '新闻' }
  };
  const localizedTitle = (pageTitles[language][params.get('page')] || 'Terracle') + ' | Terracle';
  if (!params.get('article')) {
    document.title = localizedTitle;
    const description = document.querySelector('meta[name="description"]');
    if (description) {
      description.content = language === 'zh'
        ? 'Terracle 化学回收与资源循环技术：将废塑料转化为高品质再生原料。'
        : 'Terracle develops chemical recycling and circularity technologies that turn waste plastics into high-quality recycled feedstocks.';
    }
  }
  const toggle = document.getElementById('terracleLanguageButton');
  if (toggle) {
    toggle.childNodes.forEach(function (node) {
      if (node.nodeType === 3) node.nodeValue = (language === 'zh' ? '中文' : 'English') + ' ';
    });
  }

  const normalize = function (value) {
    return String(value || '').replace(/\s+/g, ' ').trim();
  };
  const protectedSelector = 'script,style,code,pre,svg,textarea,[data-no-translate],.lang-menu,.tn-article,.tn-grid,.tc-text-run,.tc-text-accessible';
  const blockSelector = 'h1,h2,h3,h4,p,.tc-about-business__statement,.tc-about-ceo__intro,#tc-compact-footer .tc-cf__location > span';
  const plainTags = new Set(['BR', 'WBR', 'SPAN']);
  const translatedBlocks = new WeakMap();
  const translatedText = new WeakMap();
  const translatedAttributes = new WeakMap();
  const styledParagraphs = new WeakMap();
  const sentenceSegmenter = typeof Intl.Segmenter === 'function'
    ? new Intl.Segmenter(language === 'zh' ? 'zh-CN' : 'en', { granularity: 'sentence' }) : null;
  const wordSegmenter = language === 'zh' && typeof Intl.Segmenter === 'function'
    ? new Intl.Segmenter('zh-CN', { granularity: 'word' }) : null;
  let dictionary = new Map();
  let editorialBreaks = new Map();
  let localeState = 'loading';
  let scheduled = false;
  let applying = false;

  function isProtected(node) {
    const element = node.nodeType === 1 ? node : node.parentElement;
    return !element || Boolean(element.closest(protectedSelector));
  }

  function localizedHref(href) {
    if (!href || /^(#|mailto:|tel:|javascript:)/i.test(href)) return href;
    try {
      const url = new URL(href, window.location.href);
      const base = new URL('./', window.location.href).pathname;
      if (url.origin !== window.location.origin || ![base, base + 'index.html'].includes(url.pathname)) return href;
      if (url.searchParams.has('lang') && url.searchParams.get('lang') !== language) return href;
      url.searchParams.set('lang', language);
      return url.pathname + url.search + url.hash;
    } catch (_) {
      return href;
    }
  }

  // Only replace blocks made of text, editorial breaks and passive spans.
  // Links, controls, icons, SVGs and other semantic children stay intact and
  // are handled by the text-node fallback instead.
  function isPlainBlock(element) {
    return Array.from(element.querySelectorAll('*')).every(function (child) {
      if (!plainTags.has(child.tagName)) return false;
      return !Array.from(child.attributes).some(function (attribute) {
        return /^(?:on|aria-|data-)/i.test(attribute.name)
          || ['id', 'role', 'tabindex', 'contenteditable'].includes(attribute.name.toLowerCase());
      });
    });
  }

  function blockSource(element) {
    function read(node) {
      if (node.nodeType === 3) return node.nodeValue;
      if (node.nodeType !== 1) return '';
      if (node.tagName === 'BR') return ' ';
      if (node.tagName === 'WBR') return '';
      return Array.from(node.childNodes).map(read).join('');
    }
    return normalize(read(element));
  }

  // Keep the approved translation byte-for-byte. The companion locale file
  // supplies editorial boundaries, never replacement wording or HTML.
  function editorialParts(source, translated) {
    const units = editorialBreaks.get(source);
    if (!Array.isArray(units) || !units.length) return null;
    let cursor = 0;
    const parts = [];
    for (const unit of units) {
      if (typeof unit !== 'string' || !unit.trim()) return null;
      const start = translated.indexOf(unit, cursor);
      if (start < cursor || translated.slice(cursor, start).trim()) return null;
      parts.push({ gap: translated.slice(cursor, start), text: unit });
      cursor = start + unit.length;
    }
    if (translated.slice(cursor).trim()) return null;
    parts[parts.length - 1].text += translated.slice(cursor);
    return parts;
  }

  function appendCopy(parent, text) {
    // A small trailing phrase also protects against widows in browsers where
    // text-wrap: pretty is unavailable or does not balance Chinese text.
    let start = -1;
    if (language === 'en') {
      const match = text.match(/\S+\s+\S+[\s]*$/u);
      if (match && match[0].trim().length <= 30) start = match.index;
    } else if (wordSegmenter) {
      // Keep whole Chinese words together; a fixed character count could cut
      // 运行可靠性 into 运 / 行可靠性 and create a new editorial problem.
      const words = Array.from(wordSegmenter.segment(text)).filter(function (part) { return part.isWordLike; });
      let count = 0;
      for (let i = words.length - 1; i >= 0 && count < 4; i -= 1) {
        start = words[i].index;
        count += Array.from(words[i].segment).length;
      }
      if (count < 4 || Array.from(text.slice(start).trim()).length > 12) start = -1;
    }
    if (start <= 0) {
      parent.appendChild(document.createTextNode(text));
      return;
    }
    parent.appendChild(document.createTextNode(text.slice(0, start)));
    const tail = document.createElement('span');
    tail.className = 'tc-locale-tail';
    tail.textContent = text.slice(start);
    parent.appendChild(tail);
  }

  function renderEditorialCopy(element, parts) {
    const fragment = document.createDocumentFragment();
    let sentence;
    let previous = '';
    parts.forEach(function (part) {
      const startsSentence = part.sentence || !sentence || /[.!?。！？][)\]）】》」』”’"']*\s*$/u.test(previous);
      if (startsSentence) {
        fragment.appendChild(document.createTextNode(part.gap));
        sentence = document.createElement('span');
        sentence.className = 'tc-locale-sentence';
        fragment.appendChild(sentence);
      } else {
        sentence.appendChild(document.createTextNode(part.gap));
      }
      const clause = document.createElement('span');
      clause.className = 'tc-locale-clause';
      appendCopy(clause, part.text);
      sentence.appendChild(clause);
      previous = part.text;
    });
    element.replaceChildren(fragment);
    element.classList.add('tc-locale-copy');
    element.classList.remove('tc-locale-natural');
  }

  function translateBlocks(root) {
    root.querySelectorAll(blockSelector).forEach(function (element) {
      if (!element.isConnected || isProtected(element) || !isPlainBlock(element)) return;
      const source = blockSource(element);
      const previous = translatedBlocks.get(element);
      if (previous && source === previous.output) {
        // Optional typography may arrive after the translation is visible.
        // Reuse the original dictionary key, not the already translated copy.
        if (!previous.editorial) {
          const original = dictionary.get(previous.source);
          const lateParts = typeof original === 'string' ? editorialParts(previous.source, original) : null;
          if (lateParts) {
            renderEditorialCopy(element, lateParts);
            previous.editorial = true;
          }
        }
        return;
      }
      const translated = dictionary.get(source);
      if (typeof translated !== 'string' || source === translated) return;
      const parts = editorialParts(source, translated);
      translatedBlocks.set(element, { source: source, output: normalize(translated), editorial: Boolean(parts) });
      if (parts) {
        renderEditorialCopy(element, parts);
      } else {
        element.textContent = translated;
        if (element.firstChild) translatedText.set(element.firstChild, { source: source, output: translated });
      }
    });
  }

  function translateTextNodes(root) {
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    let node;
    while ((node = walker.nextNode())) {
      if (isProtected(node)) continue;
      const current = node.nodeValue;
      const previous = translatedText.get(node);
      if (previous && current === previous.output) continue;
      const source = normalize(current);
      const translated = dictionary.get(source);
      if (!source || typeof translated !== 'string') continue;
      const output = current.slice(0, current.indexOf(current.trim())) + translated + current.slice(current.indexOf(current.trim()) + current.trim().length);
      if (output === current) continue;
      translatedText.set(node, { source: current, output: output });
      node.nodeValue = output;
    }
  }

  function translateAttributes(root) {
    root.querySelectorAll('[placeholder],[aria-label],[alt],[title]').forEach(function (element) {
      if (element.closest('[data-no-translate],.tn-article,.tn-grid,.lang-menu,.tc-text-run,.tc-text-accessible')) return;
      const records = translatedAttributes.get(element) || new Map();
      ['placeholder', 'aria-label', 'alt', 'title'].forEach(function (attribute) {
        if (!element.hasAttribute(attribute)) return;
        const current = element.getAttribute(attribute);
        const previous = records.get(attribute);
        if (previous && current === previous.output) return;
        const translated = dictionary.get(normalize(current));
        if (typeof translated !== 'string' || translated === current) return;
        records.set(attribute, { source: current, output: translated });
        element.setAttribute(attribute, translated);
      });
      translatedAttributes.set(element, records);
    });
  }

  function styleLocalizedParagraphs(root) {
    if (localeState !== 'ready') return;
    // News and Careers localize themselves. Their plain paragraphs still need
    // the same typography, without touching links, the typewriter or controls.
    root.querySelectorAll('p').forEach(function (element) {
      if (!element.isConnected || !isPlainBlock(element)) return;
      if (element.closest('script,style,code,pre,svg,textarea,[data-no-translate],.lang-menu,.tc-text-run,.tc-text-accessible,.trf-typewriter,.trf-typing-line,.trf-typing-text,.trf-3d-force-word')) return;
      if (element.classList.contains('tc-locale-copy') && element.querySelector('.tc-locale-clause')) return;
      const source = blockSource(element);
      if (source.length < (language === 'en' ? 36 : 18) || styledParagraphs.get(element) === source) return;
      const parts = [];
      if (sentenceSegmenter) {
        for (const segment of sentenceSegmenter.segment(source)) {
          parts.push({ gap: '', text: segment.segment, sentence: true });
        }
      } else {
        parts.push({ gap: '', text: source });
      }
      renderEditorialCopy(element, parts);
      element.classList.add('tc-locale-natural');
      styledParagraphs.set(element, source);
    });
  }

  const observer = new MutationObserver(function () {
    if (!scheduled && !applying) {
      scheduled = true;
      window.requestAnimationFrame(apply);
    }
  });

  function observe() {
    observer.observe(document.body, { subtree: true, childList: true, characterData: true });
  }

  function apply() {
    scheduled = false;
    if (applying) return;
    applying = true;
    // Our own text replacements must not schedule another full pass.
    observer.disconnect();
    try {
      // Async route renderers may set their default title after locale loading.
      if (!params.get('article') && document.title !== localizedTitle) document.title = localizedTitle;
      document.querySelectorAll('a[href]').forEach(function (anchor) {
        if (anchor.closest('.lang-menu') || anchor.hasAttribute('data-language-choice')) return;
        const current = anchor.getAttribute('href');
        const localized = localizedHref(current);
        if (current !== localized) anchor.setAttribute('href', localized);
      });
      const roots = [document.getElementById('main-nav'), document.getElementById('tc-compact-footer'), document.getElementById('app')].filter(Boolean);
      roots.forEach(function (root) {
        translateBlocks(root);
        translateTextNodes(root);
        translateAttributes(root);
        styleLocalizedParagraphs(root);
      });
    } finally {
      applying = false;
      observe();
      if (localeState !== 'loading') {
        if (document.documentElement.getAttribute('data-tc-i18n-state') !== localeState) document.documentElement.setAttribute('data-tc-i18n-state', localeState);
        document.dispatchEvent(new CustomEvent('terracle:localized', { detail: { language: language, state: localeState } }));
      }
    }
  }

  observe();
  // Translation readiness must never wait for the optional editorial file.
  fetch('./i18n/' + language + '.json', { cache: 'no-store' })
    .then(function (response) {
      if (!response.ok) throw new Error('Locale file unavailable: ' + response.status);
      return response.json();
    })
    .then(function (data) {
      dictionary = new Map(Object.entries(data).filter(function (entry) {
        return typeof entry[1] === 'string';
      }).map(function (entry) {
        return [normalize(entry[0]), entry[1]];
      }));
      localeState = 'ready';
      apply();
    })
    .catch(function (error) {
      console.error('[Terracle localization]', error);
      localeState = 'failed';
      apply();
    });
  fetch('./i18n/linebreaks-' + language + '.json', { cache: 'no-store' })
    .then(function (response) { return response.ok ? response.json() : {}; })
    .then(function (data) {
      if (!data || typeof data !== 'object' || Array.isArray(data)) return;
      editorialBreaks = new Map(Object.entries(data).map(function (entry) {
        return [normalize(entry[0]), entry[1]];
      }));
      if (localeState === 'ready') apply();
    })
    .catch(function () { /* Plain translated sentences remain usable. */ });
  apply();
})();
