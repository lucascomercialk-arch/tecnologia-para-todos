/* =========================================================
   Tecnologia para Todos — Modo Web do Playground (HTML + CSS)
   ---------------------------------------------------------
   • Constrói documento HTML seguro (iframe sandbox="" via srcdoc).
   • Gerencia abas HTML/CSS, pré-visualização com debounce e download.
   ========================================================= */
(function () {
  'use strict';

  const TPT = (window.TPT = window.TPT || {});

  const STORAGE_WEB_HTML_KEY = 'tpt.playground.webHtml';
  const STORAGE_WEB_CSS_KEY = 'tpt.playground.webCss';
  const WEB_PREVIEW_DEBOUNCE_MS = 150;

  let ctx = null;
  let currentWebTab = 'html';
  let webPreviewTimer = null;
  let lastWebExampleTitle = null;

  function t(key, vars) {
    if (ctx && typeof ctx.t === 'function') return ctx.t(key, vars);
    return TPT.i18n && typeof TPT.i18n.t === 'function' ? TPT.i18n.t(key, vars) : key;
  }

  function safeStorageGet(key) {
    if (ctx && typeof ctx.safeStorageGet === 'function') return ctx.safeStorageGet(key);
    try {
      return typeof localStorage !== 'undefined' ? localStorage.getItem(key) : null;
    } catch (_) {
      return null;
    }
  }

  function safeStorageSet(key, val) {
    if (ctx && typeof ctx.safeStorageSet === 'function') return ctx.safeStorageSet(key, val);
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(key, String(val));
        return true;
      }
    } catch (_) {}
    return false;
  }

  function getWebDefaultHtml() {
    const val = t('playground.webDefaultHtml');
    return val && val !== 'playground.webDefaultHtml' ? val : '<h1>Olá, Web!</h1>';
  }

  function getWebDefaultCss() {
    const val = t('playground.webDefaultCss');
    return val && val !== 'playground.webDefaultCss' ? val : 'body { font-family: sans-serif; padding: 20px; }';
  }

  let lastWebDefaultHtml = getWebDefaultHtml();
  let lastWebDefaultCss = getWebDefaultCss();

  function isWhitespaceChar(ch) {
    return ch === ' ' || ch === '\t' || ch === '\n' || ch === '\r' || ch === '\f';
  }

  function isUnsafeUrlScheme(val, tagName, attrName) {
    const raw = String(val || '');
    let normalized = '';
    for (let i = 0; i < raw.length; i += 1) {
      const code = raw.charCodeAt(i);
      if (code > 32 && code !== 127) {
        normalized += raw[i].toLowerCase();
      }
    }
    if (normalized.startsWith('javascript:') || normalized.startsWith('vbscript:')) {
      return true;
    }
    if (normalized.startsWith('data:')) {
      return !(
        tagName === 'img' &&
        attrName === 'src' &&
        (normalized.startsWith('data:image/png;') ||
          normalized.startsWith('data:image/jpeg;') ||
          normalized.startsWith('data:image/gif;') ||
          normalized.startsWith('data:image/webp;') ||
          normalized.startsWith('data:image/svg+xml,'))
      );
    }
    return false;
  }

  function scanTagBounds(src, start) {
    let quote = '';
    let hasUnquotedLt = false;
    for (let i = start + 1; i < src.length; i += 1) {
      const ch = src[i];
      if (quote) {
        if (ch === quote) quote = '';
      } else if (ch === '"' || ch === "'") {
        quote = ch;
      } else if (ch === '<') {
        hasUnquotedLt = true;
      } else if (ch === '>') {
        return { gt: i, hasUnquotedLt };
      }
    }
    return { gt: -1, hasUnquotedLt };
  }

  function parseTagName(inner) {
    let idx = 0;
    while (idx < inner.length && isWhitespaceChar(inner[idx])) idx += 1;
    const isClosing = inner[idx] === '/';
    if (isClosing) {
      idx += 1;
      while (idx < inner.length && isWhitespaceChar(inner[idx])) idx += 1;
    }
    const start = idx;
    while (idx < inner.length && !isWhitespaceChar(inner[idx]) && inner[idx] !== '/') {
      idx += 1;
    }
    return {
      isClosing,
      name: inner.slice(start, idx).toLowerCase(),
      afterNameIdx: idx,
    };
  }

  function sanitizeTagAttributes(inner) {
    const trimmed = inner.trim();
    if (!trimmed || trimmed[0] === '/' || trimmed[0] === '!' || trimmed[0] === '?') {
      return inner;
    }

    const parsed = parseTagName(inner);
    if (!parsed.name) return inner;

    let i = parsed.afterNameIdx;
    const len = inner.length;
    const attrs = [];
    let selfClosing = false;

    while (i < len) {
      while (i < len && isWhitespaceChar(inner[i])) i += 1;
      if (i >= len) break;

      if (inner[i] === '/') {
        const rest = inner.slice(i + 1).trim();
        if (!rest) {
          selfClosing = true;
          break;
        }
        i += 1;
        continue;
      }

      const nameStart = i;
      while (i < len && !isWhitespaceChar(inner[i]) && inner[i] !== '=' && inner[i] !== '/') {
        i += 1;
      }
      const attrName = inner.slice(nameStart, i);
      if (!attrName) {
        i += 1;
        continue;
      }

      while (i < len && isWhitespaceChar(inner[i])) i += 1;
      let hasVal = false;
      let quote = '';
      let attrVal = '';

      if (i < len && inner[i] === '=') {
        hasVal = true;
        i += 1;
        while (i < len && isWhitespaceChar(inner[i])) i += 1;
        if (i < len && (inner[i] === '"' || inner[i] === "'")) {
          quote = inner[i];
          i += 1;
          const valStart = i;
          while (i < len && inner[i] !== quote) i += 1;
          attrVal = inner.slice(valStart, i);
          if (i < len && inner[i] === quote) i += 1;
        } else {
          const valStart = i;
          while (i < len && !isWhitespaceChar(inner[i])) {
            if (inner[i] === '/' && !inner.slice(i + 1).trim()) break;
            i += 1;
          }
          attrVal = inner.slice(valStart, i);
        }
      }

      const lowerAttr = attrName.toLowerCase();
      if (lowerAttr.startsWith('on')) continue;

      if ((lowerAttr === 'href' || lowerAttr === 'src') && hasVal && isUnsafeUrlScheme(attrVal, parsed.name, lowerAttr)) {
        attrVal = '#';
        if (!quote) quote = '"';
      }

      attrs.push(hasVal ? `${attrName}=${quote}${attrVal}${quote}` : attrName);
    }

    return parsed.name + (attrs.length ? ` ${attrs.join(' ')}` : '') + (selfClosing ? ' /' : '');
  }

  function stripUnsafeHtmlScripts(rawHtml) {
    const src = String(rawHtml || '');
    let out = '';
    let i = 0;
    let inScript = false;

    while (i < src.length) {
      if (src[i] !== '<') {
        const nextLt = src.indexOf('<', i);
        const end = nextLt === -1 ? src.length : nextLt;
        if (!inScript) out += src.slice(i, end);
        i = end;
        continue;
      }

      if (inScript) {
        const gt = src.indexOf('>', i + 1);
        if (gt === -1) break;
        const inner = src.slice(i + 1, gt);
        const parsed = parseTagName(inner);
        if (parsed.isClosing && parsed.name === 'script') {
          inScript = false;
          i = gt + 1;
        } else {
          i += 1;
        }
        continue;
      }

      const { gt, hasUnquotedLt } = scanTagBounds(src, i);
      if (gt === -1) {
        out += '&lt;' + src.slice(i + 1);
        break;
      }
      if (hasUnquotedLt) {
        out += '&lt;';
        i += 1;
        continue;
      }

      const inner = src.slice(i + 1, gt);
      const parsed = parseTagName(inner);
      if (parsed.name === 'script') {
        if (!parsed.isClosing && !inner.trimEnd().endsWith('/')) {
          inScript = true;
        }
        i = gt + 1;
        continue;
      }

      out += `<${sanitizeTagAttributes(inner)}>`;
      i = gt + 1;
    }

    return out;
  }

  function buildWebDocument(html, css) {
    const safeHtml = stripUnsafeHtmlScripts(html);
    const safeCss = String(css || '').split('<').join('');
    return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <style>${safeCss}</style>
</head>
<body>
${safeHtml}
</body>
</html>`;
  }

  function renderWebPreviewNow() {
    const els = ctx ? ctx.els : {};
    if (!els.webPreview) return;
    const html = els.webHtmlInput ? els.webHtmlInput.value : '';
    const css = els.webCssInput ? els.webCssInput.value : '';
    els.webPreview.setAttribute('sandbox', '');
    els.webPreview.srcdoc = buildWebDocument(html, css);
  }

  function scheduleWebPreview() {
    if (webPreviewTimer) clearTimeout(webPreviewTimer);
    webPreviewTimer = setTimeout(() => {
      webPreviewTimer = null;
      renderWebPreviewNow();
    }, WEB_PREVIEW_DEBOUNCE_MS);
  }

  function setWebTab(tab) {
    const els = ctx ? ctx.els : {};
    currentWebTab = tab === 'css' ? 'css' : 'html';
    if (els.webTabHtml) els.webTabHtml.setAttribute('aria-pressed', currentWebTab === 'html' ? 'true' : 'false');
    if (els.webTabCss) els.webTabCss.setAttribute('aria-pressed', currentWebTab === 'css' ? 'true' : 'false');
    if (els.webHtmlInput) els.webHtmlInput.hidden = currentWebTab !== 'html';
    if (els.webCssInput) els.webCssInput.hidden = currentWebTab !== 'css';
  }

  function ensureWebEditors() {
    const els = ctx ? ctx.els : {};
    if (!els.webHtmlInput || !els.webCssInput) return;
    if (!els.webHtmlInput.dataset.initialized) {
      els.webHtmlInput.dataset.initialized = '1';
      const savedHtml = safeStorageGet(STORAGE_WEB_HTML_KEY);
      const savedCss = safeStorageGet(STORAGE_WEB_CSS_KEY);
      els.webHtmlInput.value = savedHtml !== null ? savedHtml : getWebDefaultHtml();
      els.webCssInput.value = savedCss !== null ? savedCss : getWebDefaultCss();
    }
    renderWebPreviewNow();
  }

  function activateWebMode() {
    ensureWebEditors();
    if (ctx && typeof ctx.setExampleLabel === 'function') {
      if (lastWebExampleTitle) {
        ctx.setExampleLabel('playground.webLoadedLabel', { title: lastWebExampleTitle });
      } else {
        ctx.setExampleLabel('playground.webDefaultLabel');
      }
    }
  }

  function openWebCode(html, css, title) {
    const els = ctx ? ctx.els : {};
    const cleanHtml = String(html || '');
    const cleanCss = String(css || '');
    safeStorageSet(STORAGE_WEB_HTML_KEY, cleanHtml);
    safeStorageSet(STORAGE_WEB_CSS_KEY, cleanCss);
    if (els.webHtmlInput) {
      els.webHtmlInput.dataset.initialized = '1';
      els.webHtmlInput.value = cleanHtml;
    }
    if (els.webCssInput) {
      els.webCssInput.value = cleanCss;
    }
    lastWebExampleTitle = title || null;
    setWebTab('html');
    if (ctx && typeof ctx.setMode === 'function') ctx.setMode('web');
    renderWebPreviewNow();
  }

  function downloadWebHtml() {
    const els = ctx ? ctx.els : {};
    ensureWebEditors();
    const html = els.webHtmlInput ? els.webHtmlInput.value : getWebDefaultHtml();
    const css = els.webCssInput ? els.webCssInput.value : getWebDefaultCss();
    const doc = buildWebDocument(html, css);
    const filename = t('playground.webDownloadFilename');
    const blob = new Blob([doc], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    if (typeof TPT.showToast === 'function') {
      TPT.showToast(t('playground.webDownloadedToast', { filename }));
    }
  }

  function syncLanguageDefaults(isWebMode) {
    const els = ctx ? ctx.els : {};
    const nextWebHtml = getWebDefaultHtml();
    const nextWebCss = getWebDefaultCss();
    if (els.webHtmlInput && els.webHtmlInput.value === lastWebDefaultHtml) {
      els.webHtmlInput.value = nextWebHtml;
    }
    if (els.webCssInput && els.webCssInput.value === lastWebDefaultCss) {
      els.webCssInput.value = nextWebCss;
    }
    lastWebDefaultHtml = nextWebHtml;
    lastWebDefaultCss = nextWebCss;
    if (isWebMode) renderWebPreviewNow();
  }

  function bindEvents() {
    const els = ctx ? ctx.els : {};
    if (els.webTabHtml) {
      els.webTabHtml.addEventListener('click', () => setWebTab('html'));
    }
    if (els.webTabCss) {
      els.webTabCss.addEventListener('click', () => setWebTab('css'));
    }
    if (els.webHtmlInput) {
      els.webHtmlInput.addEventListener('input', () => {
        safeStorageSet(STORAGE_WEB_HTML_KEY, els.webHtmlInput.value);
        scheduleWebPreview();
      });
    }
    if (els.webCssInput) {
      els.webCssInput.addEventListener('input', () => {
        safeStorageSet(STORAGE_WEB_CSS_KEY, els.webCssInput.value);
        scheduleWebPreview();
      });
    }
    if (els.webResetBtn) {
      els.webResetBtn.addEventListener('click', () => {
        lastWebExampleTitle = null;
        openWebCode(getWebDefaultHtml(), getWebDefaultCss(), null);
        if (typeof TPT.showToast === 'function') TPT.showToast(t('playground.webResetToast'));
      });
    }
    if (els.webDownloadBtn) {
      els.webDownloadBtn.addEventListener('click', downloadWebHtml);
    }
  }

  function init(context) {
    ctx = context;
    lastWebDefaultHtml = getWebDefaultHtml();
    lastWebDefaultCss = getWebDefaultCss();
    bindEvents();
  }

  TPT.playgroundWeb = {
    init,
    ensureWebEditors,
    renderWebPreviewNow,
    scheduleWebPreview,
    setWebTab,
    activateWebMode,
    openWebCode,
    downloadWebHtml,
    buildWebDocument,
    syncLanguageDefaults,
    getWebDefaultHtml,
    getWebDefaultCss,
    stripUnsafeHtmlScripts,
  };
})();
