/* =========================================================
   Tecnologia para Todos — Editor do Playground (Monaco + Fallback)
   ---------------------------------------------------------
   • Editor Monaco com tema azul-marinho (#0A0F24) e cores dos slides.
   • Fallback automático para <textarea> se o CDN falhar.
   ========================================================= */
(function () {
  'use strict';

  const TPT = (window.TPT = window.TPT || {});

  const MONACO_BASE = 'https://cdn.jsdelivr.net/npm/monaco-editor@0.52.0/min/vs';
  const STORAGE_CODE_KEY = 'tpt.playground.code';
  const STORAGE_FONT_KEY = 'tpt.playground.fontSize';

  const FALLBACK_DEFAULT_CODE = `# 👋 Bem-vindo ao Playground de Python!
# Clique em "▶ Rodar Código" (ou aperte Ctrl + Enter) para testar.

nome = input("Qual é o seu nome? ")
pais = input("De qual país você é? ")

print("Olá,", nome, "de", pais + "! Que alegria ter você aqui! 🎉")
`;

  function safeStorageGetLocal(key) {
    try {
      return typeof localStorage !== 'undefined' ? localStorage.getItem(key) : null;
    } catch (_) {
      return null;
    }
  }

  let ctx = null;
  let monacoEditor = null;
  let fallbackTextarea = null;
  let monacoReadyPromise = null;
  let errorDecorations = [];
  let fontSize = Number(safeStorageGetLocal(STORAGE_FONT_KEY)) || 16;

  function t(key, vars) {
    if (ctx && typeof ctx.t === 'function') return ctx.t(key, vars);
    return TPT.i18n && typeof TPT.i18n.t === 'function' ? TPT.i18n.t(key, vars) : key;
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

  function getDefaultCode() {
    const val = t('playground.defaultCode');
    return val && val !== 'playground.defaultCode' ? val : FALLBACK_DEFAULT_CODE;
  }

  let lastDefaultCode = getDefaultCode();

  function loadScript(src) {
    return new Promise((resolve, reject) => {
      const s = document.createElement('script');
      s.src = src;
      s.async = true;
      s.onload = resolve;
      s.onerror = () => reject(new Error('Falha ao carregar ' + src));
      document.head.appendChild(s);
    });
  }

  function configureMonacoTheme(monaco) {
    const { KEYWORDS, CONSTANTS, BUILTINS } = TPT.syntax;

    // Tokenizer Python customizado para destacar print/input/len em amarelo (#FACC15)
    monaco.languages.setMonarchTokensProvider('python', {
      defaultToken: '',
      tokenPostfix: '.python',
      keywords: KEYWORDS,
      constants: CONSTANTS,
      builtins: BUILTINS,
      brackets: [
        { open: '{', close: '}', token: 'delimiter.curly' },
        { open: '[', close: ']', token: 'delimiter.bracket' },
        { open: '(', close: ')', token: 'delimiter.parenthesis' },
      ],
      tokenizer: {
        root: [
          { include: '@whitespace' },
          [/@[a-zA-Z_]\w*/, 'tag'],
          [
            /[a-zA-Z_\u00C0-\u024F][\w\u00C0-\u024F]*/,
            {
              cases: {
                '@keywords': 'keyword',
                '@constants': 'constant',
                '@builtins': 'predefined',
                '@default': 'identifier',
              },
            },
          ],
          [/\b\d+\.\d+\b/, 'number.float'],
          [/\b\d+\b/, 'number'],
          [/[fFrRbBuU]{0,2}"""/, 'string', '@tripleDouble'],
          [/[fFrRbBuU]{0,2}'''/, 'string', '@tripleSingle'],
          [/[fFrRbBuU]{0,2}"([^"\\]|\\.)*$/, 'string.invalid'],
          [/[fFrRbBuU]{0,2}'([^'\\]|\\.)*$/, 'string.invalid'],
          [/[fFrRbBuU]{0,2}"/, 'string', '@doubleQuote'],
          [/[fFrRbBuU]{0,2}'/, 'string', '@singleQuote'],
          [/[{}()[\]]/, '@brackets'],
          [/==|!=|<=|>=|\+=|-=|\*=|\/=|\/\/|\*\*|[=+\-*/%<>:.,]/, 'operator'],
        ],
        whitespace: [
          [/\s+/, 'white'],
          [/#.*$/, 'comment'],
        ],
        doubleQuote: [
          [/[^\\"]+/, 'string'],
          [/\\./, 'string.escape'],
          [/"/, 'string', '@pop'],
        ],
        singleQuote: [
          [/[^\\']+/, 'string'],
          [/\\./, 'string.escape'],
          [/'/, 'string', '@pop'],
        ],
        tripleDouble: [
          [/[^"]+/, 'string'],
          [/"""/, 'string', '@pop'],
          [/"/, 'string'],
        ],
        tripleSingle: [
          [/[^']+/, 'string'],
          [/'''/, 'string', '@pop'],
          [/'/, 'string'],
        ],
      },
    });

    monaco.editor.defineTheme('tpt-navy', {
      base: 'vs-dark',
      inherit: true,
      rules: [
        { token: '', foreground: 'E2E8F0', background: '0A0F24' },
        { token: 'keyword', foreground: 'C084FC', fontStyle: 'bold' },
        { token: 'predefined', foreground: 'FACC15', fontStyle: 'bold' }, // print, input, len
        { token: 'constant', foreground: 'FDBA74', fontStyle: 'bold' },
        { token: 'identifier', foreground: '7DD3FC' }, // variáveis em ciano
        { token: 'string', foreground: '5EEAD4' }, // strings em verde-água
        { token: 'string.escape', foreground: 'FDE68A' },
        { token: 'number', foreground: 'FDBA74' },
        { token: 'number.float', foreground: 'FDBA74' },
        { token: 'comment', foreground: '64748B', fontStyle: 'italic' },
        { token: 'operator', foreground: 'F9A8D4' },
        { token: 'delimiter', foreground: 'CBD5E1' },
      ],
      colors: {
        'editor.background': '#0A0F24',
        'editor.foreground': '#E2E8F0',
        'editor.lineHighlightBackground': '#131C42',
        'editor.selectionBackground': '#263875',
        'editorLineNumber.foreground': '#475569',
        'editorLineNumber.activeForeground': '#FACC15',
        'editorCursor.foreground': '#FACC15',
        'editorIndentGuide.background1': '#1A2347',
        'editorIndentGuide.activeBackground1': '#334155',
        'editorGutter.background': '#0A0F24',
      },
    });
  }

  function ensureEditor(initialCode) {
    if (monacoReadyPromise) return monacoReadyPromise;

    const els = ctx ? ctx.els : {};
    const startCode = initialCode || localStorage.getItem(STORAGE_CODE_KEY) || getDefaultCode();

    monacoReadyPromise = (async () => {
      try {
        window.MonacoEnvironment = {
          getWorkerUrl: function () {
            const blob = new Blob(
              [`self.MonacoEnvironment = { baseUrl: '${MONACO_BASE}/' }; importScripts('${MONACO_BASE}/base/worker/workerMain.js');`],
              { type: 'text/javascript' }
            );
            return URL.createObjectURL(blob);
          },
        };

        if (!window.require) {
          await loadScript(MONACO_BASE + '/loader.js');
        }

        const monaco = await new Promise((resolve, reject) => {
          window.require.config({ paths: { vs: MONACO_BASE } });
          window.require(['vs/editor/editor.main'], resolve, reject);
        });

        configureMonacoTheme(monaco);
        if (els.editorLoading) els.editorLoading.remove();

        monacoEditor = monaco.editor.create(els.editorHost, {
          value: startCode,
          language: 'python',
          theme: 'tpt-navy',
          fontFamily: '"JetBrains Mono", "Fira Code", Consolas, monospace',
          fontSize: fontSize,
          lineHeight: 26,
          fontLigatures: true,
          minimap: { enabled: false },
          scrollBeyondLastLine: false,
          automaticLayout: true,
          padding: { top: 16, bottom: 16 },
          tabSize: 4,
          insertSpaces: true,
          roundedSelection: true,
          renderLineHighlight: 'all',
          glyphMargin: true,
          wordWrap: 'on',
          scrollbar: { verticalScrollbarSize: 10, horizontalScrollbarSize: 10 },
        });

        // Atalho Ctrl/Cmd + Enter para rodar
        monacoEditor.addCommand(monaco.KeyMod.CtrlCmd | monaco.KeyCode.Enter, () => {
          if (ctx && typeof ctx.onRunShortcut === 'function') ctx.onRunShortcut();
        });

        monacoEditor.onDidChangeModelContent(() => {
          clearErrorHighlight();
          try {
            localStorage.setItem(STORAGE_CODE_KEY, monacoEditor.getValue());
          } catch (_) {}
        });
      } catch (err) {
        // Fallback: se o CDN do Monaco falhar, usa uma textarea estilizada
        console.warn('Monaco não carregou, usando editor simples:', err);
        if (els.editorLoading) els.editorLoading.remove();
        fallbackTextarea = document.createElement('textarea');
        fallbackTextarea.className = 'fallback-editor';
        fallbackTextarea.spellcheck = false;
        fallbackTextarea.setAttribute('aria-label', t('playground.editorAria'));
        fallbackTextarea.value = startCode;
        fallbackTextarea.style.fontSize = fontSize + 'px';
        fallbackTextarea.addEventListener('keydown', (e) => {
          if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
            e.preventDefault();
            if (ctx && typeof ctx.onRunShortcut === 'function') ctx.onRunShortcut();
          } else if (e.key === 'Tab') {
            e.preventDefault();
            const start = fallbackTextarea.selectionStart;
            const end = fallbackTextarea.selectionEnd;
            fallbackTextarea.setRangeText('    ', start, end, 'end');
          }
        });
        fallbackTextarea.addEventListener('input', () => {
          try {
            localStorage.setItem(STORAGE_CODE_KEY, fallbackTextarea.value);
          } catch (_) {}
        });
        els.editorHost.appendChild(fallbackTextarea);
      }
    })();

    return monacoReadyPromise;
  }

  function getCode() {
    if (monacoEditor) return monacoEditor.getValue();
    if (fallbackTextarea) return fallbackTextarea.value;
    return localStorage.getItem(STORAGE_CODE_KEY) || getDefaultCode();
  }

  async function setCode(code, title) {
    const els = ctx ? ctx.els : {};
    if (ctx && typeof ctx.ensurePythonMode === 'function') ctx.ensurePythonMode();
    safeStorageSet(STORAGE_CODE_KEY, code);
    await ensureEditor(code);
    clearErrorHighlight();
    if (monacoEditor) {
      monacoEditor.setValue(code);
      monacoEditor.setScrollTop(0);
      monacoEditor.focus();
    } else if (fallbackTextarea) {
      fallbackTextarea.value = code;
      fallbackTextarea.focus();
    }
    if (ctx && typeof ctx.setExampleLabel === 'function') {
      if (title) {
        ctx.setExampleLabel('playground.loadedExampleLabel', { title });
      } else {
        ctx.setExampleLabel('playground.defaultLabel');
      }
    }
    if (els.runBtn) {
      els.runBtn.classList.add('pulse');
      setTimeout(() => els.runBtn && els.runBtn.classList.remove('pulse'), 3600);
    }
  }

  async function clearCode() {
    await ensureEditor();
    clearErrorHighlight();
    if (monacoEditor) {
      monacoEditor.setValue('');
      monacoEditor.focus();
    } else if (fallbackTextarea) {
      fallbackTextarea.value = '';
      fallbackTextarea.focus();
    }
    if (ctx && typeof ctx.setExampleLabel === 'function') {
      ctx.setExampleLabel('playground.editorClearedLabel');
    }
  }

  function highlightErrorLine(line) {
    if (!monacoEditor || !window.monaco || !line) return;
    errorDecorations = monacoEditor.deltaDecorations(errorDecorations, [
      {
        range: new window.monaco.Range(line, 1, line, 1),
        options: {
          isWholeLine: true,
          className: 'monaco-error-line',
          glyphMarginClassName: 'monaco-error-glyph',
        },
      },
    ]);
  }

  function clearErrorHighlight() {
    if (monacoEditor && errorDecorations.length) {
      errorDecorations = monacoEditor.deltaDecorations(errorDecorations, []);
    }
  }

  function changeFontSize(delta) {
    const els = ctx ? ctx.els : {};
    fontSize = Math.min(24, Math.max(12, fontSize + delta));
    try {
      localStorage.setItem(STORAGE_FONT_KEY, String(fontSize));
    } catch (_) {}
    if (monacoEditor) monacoEditor.updateOptions({ fontSize });
    if (fallbackTextarea) fallbackTextarea.style.fontSize = fontSize + 'px';
    if (els.console) els.console.style.fontSize = Math.max(13, fontSize - 1) + 'px';
  }

  function layout() {
    if (monacoEditor) monacoEditor.layout();
  }

  function syncLanguageDefault() {
    const nextDefaultCode = getDefaultCode();
    if (monacoEditor && monacoEditor.getValue() === lastDefaultCode) {
      monacoEditor.setValue(nextDefaultCode);
      clearErrorHighlight();
    } else if (fallbackTextarea && fallbackTextarea.value === lastDefaultCode) {
      fallbackTextarea.value = nextDefaultCode;
      clearErrorHighlight();
    }
    if (fallbackTextarea) {
      fallbackTextarea.setAttribute('aria-label', t('playground.editorAria'));
    }
    lastDefaultCode = nextDefaultCode;
  }

  function init(context) {
    ctx = context;
    lastDefaultCode = getDefaultCode();
  }

  TPT.playgroundEditor = {
    init,
    ensureEditor,
    getCode,
    setCode,
    clearCode,
    highlightErrorLine,
    clearErrorHighlight,
    changeFontSize,
    layout,
    syncLanguageDefault,
    getDefaultCode,
  };
})();
