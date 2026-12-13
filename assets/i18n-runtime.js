(function () {
  'use strict';

  const params = new URLSearchParams(window.location.search);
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
  let dictionary = new Map();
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

  function translateBlocks(root) {
    root.querySelectorAll(blockSelector).forEach(function (element) {
      if (!element.isConnected || isProtected(element) || !isPlainBlock(element)) return;
      const source = blockSource(element);
      const previous = translatedBlocks.get(element);
      if (previous && source === previous.output) return;
      const translated = dictionary.get(source);
      if (typeof translated !== 'string' || source === translated) return;
      translatedBlocks.set(element, { source: source, output: normalize(translated) });
      element.textContent = translated;
      if (element.firstChild) translatedText.set(element.firstChild, { source: source, output: translated });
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
  apply();
})();
