/* =========================================================
   Tecnologia para Todos — Playground (Orquestrador & Fachada)
   ---------------------------------------------------------
   • Orquestra editor (js/playground-editor.js), runtime Python
     (js/playground-runtime.js), modo Web (js/playground-web.js)
     e tradutor de erros (js/playground-errors.js).
   • Mantém a API pública window.TPT.playground intacta.
   ========================================================= */
(function () {
  'use strict';

  const TPT = (window.TPT = window.TPT || {});

  let currentMode = 'python';
  let lastExampleLabel = { key: 'playground.defaultLabel', vars: null };
  const els = {};

  function safeStorageGet(key) {
    try {
      return typeof localStorage !== 'undefined' ? localStorage.getItem(key) : null;
    } catch (_) {
      return null;
    }
  }

  function safeStorageSet(key, val) {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(key, String(val));
        return true;
      }
    } catch (_) {}
    return false;
  }

  function t(key, vars) {
    return TPT.i18n && typeof TPT.i18n.t === 'function' ? TPT.i18n.t(key, vars) : key;
  }

  function cacheElements() {
    els.editorHost = document.getElementById('pg-editor');
    els.editorLoading = document.getElementById('pg-editor-loading');
    els.console = document.getElementById('pg-console');
    els.status = document.getElementById('pg-status');
    els.statusText = document.getElementById('pg-status-text');
    els.runBtn = document.getElementById('pg-run');
    els.stopBtn = document.getElementById('pg-stop');
    els.downloadCodeBtn = document.getElementById('pg-download-code');
    els.clearCodeBtn = document.getElementById('pg-clear-code');
    els.clearConsoleBtn = document.getElementById('pg-clear-console');
    els.fontUpBtn = document.getElementById('pg-font-up');
    els.fontDownBtn = document.getElementById('pg-font-down');
    els.exampleLabel = document.getElementById('pg-example-label');
    els.modePythonBtn = document.getElementById('pg-mode-python');
    els.modeWebBtn = document.getElementById('pg-mode-web');
    els.pythonWorkspace = document.getElementById('pg-python-workspace');
    els.webWorkspace = document.getElementById('pg-web-workspace');
    els.pythonShortcut = document.getElementById('pg-python-shortcut');
    els.webTabHtml = document.getElementById('pg-web-tab-html');
    els.webTabCss = document.getElementById('pg-web-tab-css');
    els.webHtmlInput = document.getElementById('pg-web-html');
    els.webCssInput = document.getElementById('pg-web-css');
    els.webPreview = document.getElementById('pg-web-preview');
    els.webResetBtn = document.getElementById('pg-web-reset');
    els.webDownloadBtn = document.getElementById('pg-web-download');
  }

  function setExampleLabel(key, vars) {
    lastExampleLabel = { key, vars: vars || null };
    if (els.exampleLabel) {
      els.exampleLabel.textContent = t(key, vars);
    }
  }

  function setMode(mode) {
    currentMode = mode === 'web' ? 'web' : 'python';
    const isWeb = currentMode === 'web';
    if (els.modePythonBtn) els.modePythonBtn.setAttribute('aria-pressed', isWeb ? 'false' : 'true');
    if (els.modeWebBtn) els.modeWebBtn.setAttribute('aria-pressed', isWeb ? 'true' : 'false');
    if (els.pythonWorkspace) els.pythonWorkspace.hidden = isWeb;
    if (els.webWorkspace) els.webWorkspace.hidden = !isWeb;
    if (els.pythonShortcut) els.pythonShortcut.hidden = isWeb;

    if (isWeb) {
      if (TPT.playgroundWeb) TPT.playgroundWeb.activateWebMode();
    } else {
      if (TPT.playgroundEditor) TPT.playgroundEditor.ensureEditor();
      setExampleLabel(
        lastExampleLabel.key === 'playground.webLoadedLabel' || lastExampleLabel.key === 'playground.webDefaultLabel'
          ? 'playground.defaultLabel'
          : lastExampleLabel.key,
        lastExampleLabel.vars
      );
      setTimeout(() => {
        if (TPT.playgroundEditor) TPT.playgroundEditor.layout();
      }, 50);
    }
  }

  async function downloadCode() {
    const editor = TPT.playgroundEditor;
    if (!editor) return;
    await editor.ensureEditor();
    const code = editor.getCode();
    const filename = t('playground.downloadFilename') || 'meu_programa.py';
    const blob = new Blob([code], { type: 'text/x-python;charset=utf-8' });
    const url = URL.createObjectURL(blob);

    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 1000);

    setExampleLabel('playground.downloadedLabel', { filename });
    if (typeof TPT.showToast === 'function') {
      TPT.showToast(t('playground.downloadedToast', { filename }));
    }
  }

  function init() {
    cacheElements();
    if (!els.editorHost) return;

    const editor = TPT.playgroundEditor;
    const runtime = TPT.playgroundRuntime;
    const web = TPT.playgroundWeb;

    if (editor) {
      editor.init({
        els,
        safeStorageSet,
        setExampleLabel,
        ensurePythonMode: () => {
          if (currentMode !== 'python') setMode('python');
        },
        onRunShortcut: () => runtime && runtime.runCode(),
        t,
      });
    }

    if (runtime) {
      runtime.init({
        els,
        ensureEditor: (initialCode) => (editor ? editor.ensureEditor(initialCode) : Promise.resolve()),
        getCode: () => (editor ? editor.getCode() : ''),
        highlightErrorLine: (line) => editor && editor.highlightErrorLine(line),
        clearErrorHighlight: () => editor && editor.clearErrorHighlight(),
        t,
      });
    }

    if (web) {
      web.init({
        els,
        safeStorageGet,
        safeStorageSet,
        setMode,
        setExampleLabel,
        t,
      });
    }

    els.runBtn.addEventListener('click', () => runtime && runtime.runCode());
    els.stopBtn.addEventListener('click', () => runtime && runtime.stopCode());
    if (els.downloadCodeBtn) {
      els.downloadCodeBtn.addEventListener('click', downloadCode);
    }
    els.clearConsoleBtn.addEventListener('click', () => {
      if (!runtime) return;
      runtime.clearConsole();
      runtime.appendSystem(t('playground.consoleCleared'));
    });
    els.clearCodeBtn.addEventListener('click', () => editor && editor.clearCode());
    els.fontUpBtn.addEventListener('click', () => editor && editor.changeFontSize(2));
    els.fontDownBtn.addEventListener('click', () => editor && editor.changeFontSize(-2));

    // Clicar na área vazia do console foca o input se houver um aberto
    els.console.addEventListener('click', () => {
      const inp = els.console.querySelector('.console-input');
      if (inp) inp.focus();
    });

    if (els.modePythonBtn) {
      els.modePythonBtn.addEventListener('click', () => setMode('python'));
    }
    if (els.modeWebBtn) {
      els.modeWebBtn.addEventListener('click', () => setMode('web'));
    }

    if (TPT.i18n && typeof TPT.i18n.onChange === 'function') {
      TPT.i18n.onChange(() => {
        if (runtime) runtime.refreshLanguage();
        setExampleLabel(lastExampleLabel.key, lastExampleLabel.vars);
        if (editor) editor.syncLanguageDefault();
        if (web) web.syncLanguageDefaults(currentMode === 'web');
      });
    }
  }

  /** Chamado quando a aba Playground é aberta */
  function onActivate() {
    if (currentMode === 'web') {
      if (TPT.playgroundWeb) TPT.playgroundWeb.ensureWebEditors();
      return;
    }
    if (TPT.playgroundEditor) TPT.playgroundEditor.ensureEditor();
    if (TPT.playgroundRuntime) TPT.playgroundRuntime.ensureWorker();
    setTimeout(() => {
      if (TPT.playgroundEditor) TPT.playgroundEditor.layout();
    }, 50);
  }

  TPT.playground = {
    init,
    onActivate,
    setCode: (code, title) => TPT.playgroundEditor && TPT.playgroundEditor.setCode(code, title),
    getCode: () => (TPT.playgroundEditor ? TPT.playgroundEditor.getCode() : ''),
    setMode,
    openWebCode: (html, css, title) => TPT.playgroundWeb && TPT.playgroundWeb.openWebCode(html, css, title),
    buildWebDocument: (html, css) =>
      TPT.playgroundWeb ? TPT.playgroundWeb.buildWebDocument(html, css) : '',
    downloadWebHtml: () => TPT.playgroundWeb && TPT.playgroundWeb.downloadWebHtml(),
    downloadCode,
    runCode: () => TPT.playgroundRuntime && TPT.playgroundRuntime.runCode(),
    stopCode: () => TPT.playgroundRuntime && TPT.playgroundRuntime.stopCode(),
    ensureWorker: () =>
      TPT.playgroundRuntime ? TPT.playgroundRuntime.ensureWorker() : Promise.resolve(),
    translateError: (err) =>
      TPT.playgroundErrors ? TPT.playgroundErrors.translateError(err) : null,
  };
})();
