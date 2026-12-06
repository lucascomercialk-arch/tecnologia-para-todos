/* =========================================================
   Tecnologia para Todos — Motor Python & Console do Playground
   ---------------------------------------------------------
   • Executa Python no Web Worker (js/pyodide-worker.js).
   • Gerencia console, stdout/stderr, input() interativo e erros.
   ========================================================= */
(function () {
  'use strict';

  const TPT = (window.TPT = window.TPT || {});

  const PYODIDE_INDEX_URL = 'https://cdn.jsdelivr.net/pyodide/v0.27.3/full/';

  let ctx = null;
  let worker = null;
  let workerReady = false;
  let workerReadyWaiters = [];
  let isRunning = false;
  let activeInputCleanup = null;
  let lastStatus = { state: 'loading', key: 'playground.statusNotLoaded', vars: null };
  let lastError = null;
  let lastErrorCard = null;

  function t(key, vars) {
    if (ctx && typeof ctx.t === 'function') return ctx.t(key, vars);
    return TPT.i18n && typeof TPT.i18n.t === 'function' ? TPT.i18n.t(key, vars) : key;
  }

  function setStatus(state, keyOrText, vars) {
    const els = ctx ? ctx.els : {};
    if (!els.status || !els.statusText) return;
    lastStatus = { state, key: keyOrText, vars: vars || null };
    els.status.className = 'status-pill status-' + state;
    const translated = t(keyOrText, vars);
    els.statusText.textContent = translated;
  }

  function ensureWorker() {
    if (worker) return Promise.resolve();
    return new Promise((resolve) => {
      workerReadyWaiters.push(resolve);
      setStatus('loading', 'playground.statusLoading');

      const workerSource = `(${window.TPT_pyWorkerMain.toString()})(${JSON.stringify(PYODIDE_INDEX_URL)});`;
      const blob = new Blob([workerSource], { type: 'application/javascript' });
      worker = new Worker(URL.createObjectURL(blob));

      worker.onmessage = (event) => handleWorkerMessage(event.data || {});
      worker.onerror = (err) => {
        setStatus('error', 'playground.statusStartError');
        appendSystem(t('playground.loadPythonError'), 'warn');
        console.error(err);
      };
    });
  }

  function waitForWorkerReady() {
    if (workerReady) return Promise.resolve();
    ensureWorker();
    return new Promise((resolve) => workerReadyWaiters.push(resolve));
  }

  function handleWorkerMessage(msg) {
    switch (msg.type) {
      case 'status': {
        const key = msg.messageKey || (msg.state === 'loading' ? 'playground.statusWorkerDownloading' : (msg.message || 'playground.statusLoading'));
        setStatus(msg.state || 'loading', key);
        break;
      }
      case 'ready': {
        workerReady = true;
        setStatus('ready', 'playground.statusReady', { version: msg.version || '' });
        const waiters = workerReadyWaiters.splice(0);
        waiters.forEach((fn) => fn());
        break;
      }
      case 'fatal': {
        setStatus('error', 'playground.statusFailed');
        const fatalMsg = msg.messageKey ? t(msg.messageKey) : (msg.message || t('playground.loadPythonError'));
        appendSystem('⚠️ ' + fatalMsg, 'warn');
        setRunningUI(false);
        break;
      }
      case 'stdout':
        appendStream(msg.text, 's-stdout');
        break;
      case 'stderr':
        appendStream(msg.text, 's-stderr');
        break;
      case 'system':
        appendSystem(msg.text);
        break;
      case 'input-request':
        showInlineInput();
        break;
      case 'done':
        finishRun(msg);
        break;
    }
  }

  function clearConsole() {
    const els = ctx ? ctx.els : {};
    if (activeInputCleanup) activeInputCleanup();
    lastError = null;
    lastErrorCard = null;
    if (els.console) els.console.innerHTML = '';
  }

  function scrollConsoleToEnd() {
    const els = ctx ? ctx.els : {};
    if (!els.console) return;
    els.console.scrollTop = els.console.scrollHeight;
  }

  function appendStream(text, cls) {
    const els = ctx ? ctx.els : {};
    if (!els.console || !text) return;
    const last = els.console.lastElementChild;
    if (last && last.classList && last.classList.contains(cls)) {
      last.textContent += text;
    } else {
      const span = document.createElement('span');
      span.className = cls;
      span.textContent = text;
      els.console.appendChild(span);
    }
    scrollConsoleToEnd();
  }

  function appendSystem(text, variant) {
    const els = ctx ? ctx.els : {};
    if (!els.console) return;
    const div = document.createElement('div');
    div.className = 'console-sys' + (variant ? ' ' + variant : '');
    div.textContent = text;
    els.console.appendChild(div);
    scrollConsoleToEnd();
  }

  /** Abre uma caixa de texto dentro do console quando o Python chama input() */
  function showInlineInput() {
    const els = ctx ? ctx.els : {};
    if (!els.console) return;
    if (activeInputCleanup) activeInputCleanup();

    setStatus('input', 'playground.statusInput');

    const wrap = document.createElement('span');
    wrap.className = 'console-input-wrap';

    const input = document.createElement('input');
    input.type = 'text';
    input.className = 'console-input';
    input.placeholder = t('playground.inputPlaceholder');
    input.autocomplete = 'off';
    input.autocapitalize = 'off';
    input.spellcheck = false;
    input.setAttribute('aria-label', t('playground.inputAria'));

    const sendBtn = document.createElement('button');
    sendBtn.type = 'button';
    sendBtn.className = 'console-input-send';
    sendBtn.textContent = t('playground.inputSendBtn');

    wrap.appendChild(input);
    wrap.appendChild(sendBtn);
    els.console.appendChild(wrap);
    scrollConsoleToEnd();
    setTimeout(() => input.focus(), 10);

    let submitted = false;
    const submit = () => {
      if (submitted) return;
      submitted = true;
      const value = input.value;
      const echo = document.createElement('span');
      echo.className = 'console-echo';
      echo.textContent = value + '\n';
      wrap.replaceWith(echo);
      activeInputCleanup = null;
      setStatus('running', 'playground.statusRunning');
      if (worker) worker.postMessage({ type: 'input', value });
      scrollConsoleToEnd();
    };

    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        submit();
      }
    });
    sendBtn.addEventListener('click', submit);

    activeInputCleanup = () => {
      submitted = true;
      if (wrap.parentNode) wrap.remove();
      activeInputCleanup = null;
    };
  }

  function renderFriendlyError(err) {
    const els = ctx ? ctx.els : {};
    if (!els.console || !TPT.playgroundErrors) return;
    const built = TPT.playgroundErrors.buildErrorCard(err);
    if (built.line && ctx && typeof ctx.highlightErrorLine === 'function') {
      ctx.highlightErrorLine(built.line);
    }
    lastError = err;
    lastErrorCard = built.card;
    els.console.appendChild(built.card);
    scrollConsoleToEnd();
  }

  function setRunningUI(running) {
    const els = ctx ? ctx.els : {};
    isRunning = running;
    if (els.runBtn) els.runBtn.disabled = running;
    if (els.stopBtn) els.stopBtn.classList.toggle('hidden', !running);
  }

  async function runCode() {
    if (isRunning) return;
    const els = ctx ? ctx.els : {};
    if (ctx && typeof ctx.ensureEditor === 'function') await ctx.ensureEditor();
    const code = ctx && typeof ctx.getCode === 'function' ? ctx.getCode() : '';

    clearConsole();
    if (ctx && typeof ctx.clearErrorHighlight === 'function') ctx.clearErrorHighlight();

    if (!code.trim()) {
      appendSystem(t('playground.emptyEditorWarn'), 'warn');
      return;
    }

    setRunningUI(true);
    const head = document.createElement('span');
    head.className = 'console-run-head';
    head.textContent = t('playground.runningHead');
    els.console.appendChild(head);

    if (!workerReady) {
      appendSystem(t('playground.preparingPython'));
    }
    await waitForWorkerReady();
    if (!isRunning) return; // caso o usuário tenha clicado em Parar enquanto carregava

    setStatus('running', 'playground.statusRunning');
    worker.postMessage({ type: 'run', code });
  }

  function finishRun(msg) {
    if (activeInputCleanup) activeInputCleanup();
    setRunningUI(false);

    const isEn = TPT.i18n && typeof TPT.i18n.getLang === 'function' && TPT.i18n.getLang() === 'en';
    const secs = typeof msg.elapsed === 'number'
      ? (isEn ? msg.elapsed.toFixed(2) : msg.elapsed.toFixed(2).replace('.', ','))
      : null;
    if (msg.ok) {
      setStatus('ready', 'playground.statusReadyShort');
      const timeSuffix = secs ? t('playground.finishedTime', { secs }) : '';
      appendSystem(t('playground.finishedOk', { time: timeSuffix }), 'ok');
    } else {
      setStatus('error', 'playground.statusCodeError');
      if (msg.error) renderFriendlyError(msg.error);
    }

    const lang = TPT.i18n && typeof TPT.i18n.getLang === 'function' ? TPT.i18n.getLang() : 'pt';
    if (TPT.telemetry && typeof TPT.telemetry.trackEvent === 'function') {
      if (msg.ok) {
        TPT.telemetry.trackEvent('playground_run', { success: true, lang });
      } else {
        const rawErrType = (msg.error && msg.error.type) || 'Error';
        const safeErrType = /^[A-Za-z][A-Za-z0-9_]{0,63}$/.test(String(rawErrType))
          ? String(rawErrType)
          : 'Error';
        TPT.telemetry.trackEvent('playground_run', {
          success: false,
          error_type: safeErrType,
          lang,
        });
      }
    }
  }

  function stopCode() {
    if (activeInputCleanup) activeInputCleanup();
    if (worker) {
      worker.terminate();
      worker = null;
      workerReady = false;
      workerReadyWaiters = [];
    }
    setRunningUI(false);
    setStatus('error', 'playground.statusStopped');
    appendSystem(t('playground.stoppedWarn'), 'warn');
    ensureWorker();
  }

  function refreshLanguage() {
    setStatus(lastStatus.state, lastStatus.key, lastStatus.vars);
    if (lastError && lastErrorCard && lastErrorCard.parentNode && TPT.playgroundErrors) {
      const rebuilt = TPT.playgroundErrors.buildErrorCard(lastError);
      lastErrorCard.replaceWith(rebuilt.card);
      lastErrorCard = rebuilt.card;
    }
  }

  function init(context) {
    ctx = context;
  }

  TPT.playgroundRuntime = {
    init,
    setStatus,
    ensureWorker,
    waitForWorkerReady,
    handleWorkerMessage,
    clearConsole,
    scrollConsoleToEnd,
    appendStream,
    appendSystem,
    showInlineInput,
    renderFriendlyError,
    setRunningUI,
    runCode,
    finishRun,
    stopCode,
    refreshLanguage,
  };
})();
