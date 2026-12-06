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

  function stripUnsafeHtmlScripts(rawHtml) {
    return String(rawHtml || '')
      .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '')
      .replace(/<script\b[^>]*\/?>/gi, '')
      .replace(/\s+on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
      .replace(/\b(href|src)\s*=\s*(["'])\s*javascript:[^"']*\2/gi, '$1=$2#$2');
  }

  function buildWebDocument(html, css) {
    const safeHtml = stripUnsafeHtmlScripts(html);
    const safeCss = stripUnsafeHtmlScripts(String(css || ''))
      .replace(/<\/style\b[^>]*>/gi, '')
      .replace(/</g, '');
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
