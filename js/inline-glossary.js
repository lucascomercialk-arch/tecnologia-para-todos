/* =========================================================
   Tecnologia para Todos — Definições do Glossário nas Aulas
   ---------------------------------------------------------
   • Identifica termos já existentes no TPT_GLOSSARY dentro da
     prosa das aulas (sem alterar blocos de código, saídas,
     títulos ou botões).
   • Exibe explicação breve em popover acessível (desktop) ou
     folha inferior compacta (mobile) sem sair da aula.
   • 100% DOM seguro / textContent (zero innerHTML / Anti-XSS).
   ========================================================= */
(function (root) {
  'use strict';

  const TPT = (root.TPT = root.TPT || {});

  const TERM_ALIASES = {
    variável: {
      pt: ['variáveis', 'variável'],
      es: ['variables', 'variable'],
      en: ['variables', 'variable'],
    },
    Python: {
      all: ['Python'],
    },
    código: {
      pt: ['código'],
      es: ['código'],
      en: ['code'],
    },
    programa: {
      pt: ['programas', 'programa'],
      es: ['programas', 'programa'],
      en: ['programs', 'program'],
    },
    'console / terminal': {
      pt: ['console', 'terminal'],
      es: ['consola', 'terminal'],
      en: ['console', 'terminal'],
    },
    'erro (bug)': {
      pt: ['erro', 'bug'],
      es: ['error', 'bug'],
      en: ['error', 'bug'],
    },
    'comentário #': {
      pt: ['comentários', 'comentário'],
      es: ['comentarios', 'comentario'],
      en: ['comments', 'comment'],
    },
    'indentação (espaços)': {
      pt: ['indentação'],
      es: ['sangría'],
      en: ['indentation'],
    },
    'print()': {
      all: ['print()', 'print'],
    },
    'input()': {
      all: ['input()', 'input'],
    },
    'int()': {
      all: ['int()', 'int'],
    },
    'float()': {
      all: ['float()', 'float'],
    },
    'str (texto)': {
      all: ['str'],
    },
    'aspas " "': {
      pt: ['aspas'],
      es: ['comillas'],
      en: ['quotes'],
    },
    elif: {
      all: ['elif'],
    },
    'True / False': {
      all: ['True', 'False'],
      caseSensitive: true,
    },
    'lista [ ]': {
      pt: ['listas', 'lista'],
      es: ['listas', 'lista'],
      en: ['lists', 'list'],
    },
    'índice [0]': {
      pt: ['índices', 'índice'],
      es: ['índices', 'índice'],
      en: ['indexes', 'index'],
    },
    'append()': {
      all: ['append()', 'append'],
    },
    'remove()': {
      all: ['remove()'],
    },
    'len()': {
      all: ['len()'],
    },
    'range()': {
      all: ['range()', 'range'],
    },
    while: {
      pt: ['while'],
      es: ['while'],
      en: ['while'],
    },
    'loop (repetição)': {
      pt: ['loops', 'loop'],
      es: ['bucles', 'bucle'],
      en: ['loops', 'loop'],
    },
    import: {
      all: ['import'],
    },
    'biblioteca / módulo': {
      pt: ['bibliotecas', 'biblioteca', 'módulos', 'módulo'],
      es: ['bibliotecas', 'biblioteca', 'módulos', 'módulo'],
      en: ['libraries', 'library', 'modules', 'module'],
    },
    'random.randint()': {
      all: ['random.randint()', 'random.randint', 'randint()', 'randint'],
    },
    'random.choice()': {
      all: ['random.choice()', 'random.choice', 'choice()'],
    },
    random: {
      all: ['random'],
    },
    'time.sleep()': {
      all: ['time.sleep()', 'time.sleep', 'sleep()'],
    },
    math: {
      all: ['math.sqrt()', 'math.sqrt', 'math'],
    },
    datetime: {
      all: ['datetime'],
    },
  };

  const SKIP_ANCESTOR_SELECTOR =
    '.code-block, .output-box, .mini-challenge-panel, .logic-quiz-panel, pre, code, button, a, h1, h2, h3, h4, .badge, [data-glossary-term], [aria-hidden="true"]';

  const WORD_CHAR_RE = /[\p{L}\p{N}_]/u;

  function isWordChar(ch) {
    return Boolean(ch && WORD_CHAR_RE.test(ch));
  }

  function buildAliasEntries(glossary, lang) {
    const list = Array.isArray(glossary) ? glossary : [];
    const availableTerms = new Set(list.map((item) => item && item.term).filter(Boolean));
    const language = lang === 'es' || lang === 'en' ? lang : 'pt';
    const entries = [];

    Object.keys(TERM_ALIASES).forEach((termKey) => {
      if (!availableTerms.has(termKey)) return;
      const spec = TERM_ALIASES[termKey];
      const forms = [];
      if (Array.isArray(spec[language])) forms.push(...spec[language]);
      if (Array.isArray(spec.all)) forms.push(...spec.all);
      const caseSensitive = Boolean(spec.caseSensitive);

      forms.forEach((alias) => {
        if (!alias) return;
        entries.push({
          termKey,
          alias,
          aliasLower: alias.toLowerCase(),
          caseSensitive,
          hasDot: alias.includes('.'),
          endsWithParen: alias.endsWith(')'),
        });
      });
    });

    entries.sort((a, b) => b.alias.length - a.alias.length);
    return entries;
  }

  function matchesAt(text, lowerText, idx, entry) {
    const len = entry.alias.length;
    if (idx + len > text.length) return false;

    const slice = entry.caseSensitive
      ? text.slice(idx, idx + len)
      : lowerText.slice(idx, idx + len);
    const target = entry.caseSensitive ? entry.alias : entry.aliasLower;
    if (slice !== target) return false;

    const prev = idx > 0 ? text[idx - 1] : '';
    if (isWordChar(prev) || prev === '.') return false;

    const next = idx + len < text.length ? text[idx + len] : '';
    if (!entry.endsWithParen) {
      if (isWordChar(next)) return false;
      if (!entry.hasDot && next === '.' && idx + len + 1 < text.length && isWordChar(text[idx + len + 1])) {
        return false;
      }
    }
    return true;
  }

  function tokenizeText(text, glossary, lang, seenTerms) {
    const str = String(text || '');
    if (!str.trim()) return [{ type: 'text', value: str }];

    const entries = buildAliasEntries(glossary, lang);
    if (!entries.length) return [{ type: 'text', value: str }];

    const seen =
      seenTerms && typeof seenTerms.has === 'function' && typeof seenTerms.add === 'function'
        ? seenTerms
        : new Set();
    const lowerText = str.toLowerCase();
    const tokens = [];
    let bufferStart = 0;
    let i = 0;

    while (i < str.length) {
      let matched = null;
      for (let e = 0; e < entries.length; e += 1) {
        const entry = entries[e];
        if (seen.has(entry.termKey)) continue;
        if (matchesAt(str, lowerText, i, entry)) {
          matched = entry;
          break;
        }
      }

      if (matched) {
        if (i > bufferStart) {
          tokens.push({ type: 'text', value: str.slice(bufferStart, i) });
        }
        const rawMatch = str.slice(i, i + matched.alias.length);
        tokens.push({ type: 'term', value: rawMatch, termKey: matched.termKey });
        seen.add(matched.termKey);
        i += matched.alias.length;
        bufferStart = i;
      } else {
        i += 1;
      }
    }

    if (bufferStart < str.length) {
      tokens.push({ type: 'text', value: str.slice(bufferStart) });
    }
    return tokens;
  }

  function findGlossaryEntry(termKey, glossary, glossaryI18n, lang) {
    const list = Array.isArray(glossary) ? glossary : [];
    const base = list.find((item) => item && item.term === termKey);
    if (!base) return null;

    const language = lang === 'es' || lang === 'en' ? lang : 'pt';
    const langMap = glossaryI18n && glossaryI18n[language];
    const over = langMap && langMap[termKey];
    if (!over) {
      return Object.assign({}, base, { displayTerm: base.displayTerm || base.term });
    }
    return Object.assign({}, base, {
      displayTerm: over.termLabel || base.displayTerm || base.term,
      simple: over.simple || base.simple,
      output: over.output || base.output,
    });
  }

  function defaultTranslate(key, vars) {
    if (TPT.i18n && typeof TPT.i18n.t === 'function') {
      return TPT.i18n.t(key, vars);
    }
    return key;
  }

  function enhanceLessonCards(containerEl, opts) {
    if (!containerEl || typeof document === 'undefined' || typeof document.createTreeWalker !== 'function') {
      return;
    }

    const options = opts || {};
    const glossary = Array.isArray(options.glossary)
      ? options.glossary
      : (typeof root !== 'undefined' && root.TPT_GLOSSARY) || [];
    const lang = options.lang || 'pt';
    const t = typeof options.t === 'function' ? options.t : defaultTranslate;

    const articles = containerEl.querySelectorAll('article');
    articles.forEach((article) => {
      const seenTerms = new Set();
      const textNodes = [];
      const walker = document.createTreeWalker(article, 4 /* NodeFilter.SHOW_TEXT */);
      let node;
      while ((node = walker.nextNode())) {
        const parent = node.parentElement;
        if (!parent) continue;
        if (parent.closest(SKIP_ANCESTOR_SELECTOR)) continue;
        if (node.nodeValue && node.nodeValue.trim()) {
          textNodes.push(node);
        }
      }

      textNodes.forEach((textNode) => {
        const tokens = tokenizeText(textNode.nodeValue, glossary, lang, seenTerms);
        if (!tokens.some((tk) => tk.type === 'term')) return;

        const frag = document.createDocumentFragment();
        tokens.forEach((tk) => {
          if (tk.type === 'text') {
            frag.appendChild(document.createTextNode(tk.value));
            return;
          }
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.className = 'inline-glossary-term';
          btn.setAttribute('data-glossary-term', tk.termKey);
          btn.setAttribute('aria-haspopup', 'dialog');
          btn.setAttribute('aria-expanded', 'false');
          btn.setAttribute('aria-controls', 'glossary-popover');
          btn.setAttribute('aria-label', t('inlineGlossary.termAria', { term: tk.value }));
          btn.textContent = tk.value;
          frag.appendChild(btn);
        });

        if (textNode.parentNode) {
          textNode.parentNode.replaceChild(frag, textNode);
        }
      });
    });
  }

  /* ---------- Controlador do Popover ---------- */
  let controllerConfig = null;
  let activeTrigger = null;
  let activeTermKey = null;
  let lastTermSearchLabel = '';
  let initialized = false;

  function getPopoverEls() {
    if (typeof document === 'undefined') return null;
    const popover = document.getElementById('glossary-popover');
    if (!popover) return null;
    return {
      popover,
      emoji: document.getElementById('glossary-popover-emoji'),
      title: document.getElementById('glossary-popover-title'),
      category: document.getElementById('glossary-popover-category'),
      closeBtn: document.getElementById('glossary-popover-close'),
      desc: document.getElementById('glossary-popover-desc'),
      exampleWrap: document.getElementById('glossary-popover-example-wrap'),
      example: document.getElementById('glossary-popover-example'),
      openFullBtn: document.getElementById('glossary-popover-open-full'),
    };
  }

  function focusSafely(el) {
    if (!el || typeof el.focus !== 'function') return;
    try {
      el.focus({ preventScroll: true });
    } catch (_) {
      el.focus();
    }
  }

  function isOpen() {
    const els = getPopoverEls();
    return Boolean(els && !els.popover.hidden);
  }

  function positionPopover() {
    const els = getPopoverEls();
    if (!els || els.popover.hidden) return;

    if (typeof window === 'undefined' || window.innerWidth <= 640 || !activeTrigger) {
      els.popover.style.top = '';
      els.popover.style.left = '';
      return;
    }

    const triggerRect = activeTrigger.getBoundingClientRect();
    const popRect = els.popover.getBoundingClientRect();
    const margin = 12;
    const gap = 8;

    let top = triggerRect.bottom + gap;
    if (top + popRect.height > window.innerHeight - margin) {
      const above = triggerRect.top - popRect.height - gap;
      top = above >= margin ? above : Math.max(margin, window.innerHeight - popRect.height - margin);
    }

    const maxLeft = Math.max(margin, window.innerWidth - popRect.width - margin);
    const left = Math.max(margin, Math.min(triggerRect.left, maxLeft));

    els.popover.style.top = `${Math.round(top)}px`;
    els.popover.style.left = `${Math.round(left)}px`;
  }

  function getResolvedEntry(termKey) {
    const cfg = controllerConfig || {};
    const lang = typeof cfg.getLang === 'function' ? cfg.getLang() : 'pt';
    const glossary =
      typeof cfg.getLocalizedGlossary === 'function'
        ? cfg.getLocalizedGlossary()
        : (typeof root !== 'undefined' && root.TPT_GLOSSARY) || [];
    const glossaryI18n = typeof root !== 'undefined' ? root.TPT_GLOSSARY_I18N : null;
    return findGlossaryEntry(termKey, glossary, glossaryI18n, lang);
  }

  function populatePopover(entry) {
    const els = getPopoverEls();
    if (!els || !entry) return;
    const cfg = controllerConfig || {};
    const t = typeof cfg.t === 'function' ? cfg.t : defaultTranslate;

    const displayTitle = entry.displayTerm || entry.term;
    lastTermSearchLabel = displayTitle;

    if (els.emoji) els.emoji.textContent = entry.emoji || '📖';
    if (els.title) els.title.textContent = displayTitle;

    if (els.category) {
      if (entry.category) {
        const catKey = `glossary.categories.${entry.category}`;
        const translatedCat = t(catKey);
        els.category.textContent = translatedCat && translatedCat !== catKey ? translatedCat : entry.category;
        els.category.hidden = false;
      } else {
        els.category.textContent = '';
        els.category.hidden = true;
      }
    }

    if (els.desc) els.desc.textContent = entry.simple || '';

    if (els.exampleWrap && els.example) {
      if (entry.example) {
        els.example.textContent = entry.example;
        els.exampleWrap.hidden = false;
      } else {
        els.example.textContent = '';
        els.exampleWrap.hidden = true;
      }
    }
  }

  function closePopover(opts) {
    const els = getPopoverEls();
    const restoreFocus = Boolean(opts && opts.restoreFocus);
    const prevTrigger = activeTrigger;

    if (activeTrigger) {
      activeTrigger.setAttribute('aria-expanded', 'false');
    }
    if (els) {
      els.popover.hidden = true;
      els.popover.style.top = '';
      els.popover.style.left = '';
    }

    activeTrigger = null;
    activeTermKey = null;

    if (restoreFocus && prevTrigger && prevTrigger.isConnected) {
      focusSafely(prevTrigger);
    }
  }

  function openPopover(termKey, triggerEl) {
    const els = getPopoverEls();
    if (!els || !termKey) return false;

    if (activeTrigger && activeTrigger === triggerEl && !els.popover.hidden) {
      closePopover({ restoreFocus: false });
      return false;
    }

    const entry = getResolvedEntry(termKey);
    if (!entry) return false;

    if (activeTrigger && activeTrigger !== triggerEl) {
      activeTrigger.setAttribute('aria-expanded', 'false');
    }

    activeTrigger = triggerEl || null;
    activeTermKey = termKey;

    if (activeTrigger) {
      activeTrigger.setAttribute('aria-expanded', 'true');
    }

    populatePopover(entry);
    els.popover.hidden = false;
    positionPopover();
    focusSafely(els.closeBtn || els.popover);
    return true;
  }

  function findTriggerForTerm(termKey) {
    if (typeof document === 'undefined' || !termKey) return null;
    const btns = document.querySelectorAll('#lesson-cards [data-glossary-term]');
    for (let i = 0; i < btns.length; i += 1) {
      if (btns[i].getAttribute('data-glossary-term') === termKey) return btns[i];
    }
    return null;
  }

  function refreshIfOpen() {
    if (!isOpen() || !activeTermKey) return;
    if (!activeTrigger || !activeTrigger.isConnected) {
      const rebound = findTriggerForTerm(activeTermKey);
      if (!rebound) {
        closePopover({ restoreFocus: false });
        return;
      }
      activeTrigger = rebound;
      activeTrigger.setAttribute('aria-expanded', 'true');
    }
    const entry = getResolvedEntry(activeTermKey);
    if (!entry) {
      closePopover({ restoreFocus: false });
      return;
    }
    populatePopover(entry);
    positionPopover();
  }

  function init(config) {
    controllerConfig = config || {};
    if (initialized || typeof document === 'undefined') return;
    initialized = true;

    const els = getPopoverEls();
    if (els && els.closeBtn) {
      els.closeBtn.addEventListener('click', () => closePopover({ restoreFocus: true }));
    }

    if (els && els.openFullBtn) {
      els.openFullBtn.addEventListener('click', () => {
        const searchTerm = lastTermSearchLabel;
        closePopover({ restoreFocus: false });
        if (controllerConfig && typeof controllerConfig.onOpenInGlossary === 'function') {
          controllerConfig.onOpenInGlossary(searchTerm);
        }
      });
    }

    document.addEventListener('click', (e) => {
      const triggerBtn = e.target.closest('[data-glossary-term]');
      if (triggerBtn) {
        const termKey = triggerBtn.getAttribute('data-glossary-term');
        openPopover(termKey, triggerBtn);
        return;
      }

      if (e.target.closest('[data-set-lang]')) return;

      if (isOpen() && !e.target.closest('#glossary-popover')) {
        closePopover({ restoreFocus: false });
      }
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && isOpen()) {
        e.preventDefault();
        closePopover({ restoreFocus: true });
      }
    });

    if (typeof window !== 'undefined') {
      window.addEventListener('resize', () => {
        if (isOpen()) positionPopover();
      });
      window.addEventListener(
        'scroll',
        () => {
          if (!isOpen()) return;
          if (window.innerWidth <= 640) return;
          if (activeTrigger) {
            const r = activeTrigger.getBoundingClientRect();
            if (r.bottom < 0 || r.top > window.innerHeight) {
              closePopover({ restoreFocus: false });
              return;
            }
          }
          positionPopover();
        },
        { passive: true }
      );
    }
  }

  TPT.inlineGlossary = {
    TERM_ALIASES,
    buildAliasEntries,
    tokenizeText,
    findGlossaryEntry,
    enhanceLessonCards,
    init,
    openPopover,
    closePopover,
    refreshIfOpen,
    isOpen,
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = TPT.inlineGlossary;
  }
})(typeof window !== 'undefined' ? window : globalThis);
