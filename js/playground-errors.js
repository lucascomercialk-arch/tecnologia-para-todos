/* =========================================================
   Tecnologia para Todos — Tradutor de Erros do Playground
   ---------------------------------------------------------
   • Traduz tracebacks/erros do Python para linguagem simples.
   • Constrói o card de erro amigável para o console.
   ========================================================= */
(function () {
  'use strict';

  const TPT = (window.TPT = window.TPT || {});

  function t(key, vars) {
    return TPT.i18n && typeof TPT.i18n.t === 'function' ? TPT.i18n.t(key, vars) : key;
  }

  function translateError(err) {
    const type = (err && err.type) || 'Error';
    const msg = (err && err.message) || '';
    const line = err && err.line;
    const codeLine = (err && err.codeLine) || '';
    const trimmed = codeLine.trim();

    let title = t('playground.errors.defaultTitle');
    let explanation = t('playground.errors.defaultExplanation');
    let tip = t('playground.errors.defaultTip');

    if (type === 'SyntaxError') {
      title = t('playground.errors.syntaxTitle');
      if (/unterminated string|EOL while scanning string/i.test(msg)) {
        explanation = t('playground.errors.syntaxQuotes');
        tip = t('playground.errors.syntaxQuotesTip');
      } else if (/was never closed|\('\s*was never closed/i.test(msg) || /unexpected EOF/i.test(msg)) {
        explanation = t('playground.errors.syntaxParen');
        tip = t('playground.errors.syntaxParenTip');
      } else if (/expected ':'/i.test(msg) || (/^(if|elif|else|for|while|def)\b/.test(trimmed) && !trimmed.endsWith(':'))) {
        explanation = t('playground.errors.syntaxColon');
        tip = t('playground.errors.syntaxColonTip');
      } else if (/cannot assign to literal|cannot assign to/i.test(msg) || (/^if\b/.test(trimmed) && /[^=!<>]=[^=]/.test(trimmed))) {
        explanation = t('playground.errors.syntaxAssign');
        tip = t('playground.errors.syntaxAssignTip');
      } else {
        explanation = t('playground.errors.syntaxGeneric');
        tip = t('playground.errors.syntaxGenericTip');
      }
    } else if (type === 'IndentationError' || type === 'TabError') {
      title = t('playground.errors.indentTitle');
      explanation = t('playground.errors.indentExplanation');
      tip = t('playground.errors.indentTip');
    } else if (type === 'NameError') {
      const m = msg.match(/name '([^']+)' is not defined/);
      const name = m ? m[1] : '';
      title = t('playground.errors.nameTitle', { name: name ? `: "${name}"` : '' });
      if (name && ['Print', 'Input', 'If', 'Else', 'Elif', 'For', 'While', 'Len', 'Int', 'Float'].includes(name)) {
        explanation = t('playground.errors.nameCapitalExplanation', { name });
        tip = t('playground.errors.nameCapitalTip', { name, lower: name.toLowerCase() });
      } else if (name && ['true', 'false', 'none'].includes(name)) {
        const cap = name.charAt(0).toUpperCase() + name.slice(1);
        explanation = t('playground.errors.nameBoolExplanation', { cap });
        tip = t('playground.errors.nameBoolTip', { name, cap });
      } else {
        const displayName = name || t('playground.errors.nameFallback');
        explanation = t('playground.errors.nameUnknownExplanation', { name: displayName });
        tip = err.suggestion
          ? t('playground.errors.nameUnknownTipSuggest', { suggestion: err.suggestion, name })
          : t('playground.errors.nameUnknownTipGeneric', { name });
      }
    } else if (type === 'TypeError') {
      title = t('playground.errors.typeTitle');
      if (/can only concatenate str|unsupported operand type\(s\) for \+/i.test(msg)) {
        explanation = t('playground.errors.typeConcatExplanation');
        tip = t('playground.errors.typeConcatTip');
      } else if (/not callable/i.test(msg)) {
        explanation = t('playground.errors.typeCallableExplanation');
        tip = t('playground.errors.typeCallableTip');
      } else {
        explanation = t('playground.errors.typeGenericExplanation');
        tip = t('playground.errors.typeGenericTip');
      }
    } else if (type === 'ValueError') {
      title = t('playground.errors.valueTitle');
      if (/invalid literal for int/i.test(msg)) {
        explanation = t('playground.errors.valueIntExplanation');
        tip = t('playground.errors.valueIntTip');
      } else if (/could not convert string to float/i.test(msg)) {
        explanation = t('playground.errors.valueFloatExplanation');
        tip = t('playground.errors.valueFloatTip');
      } else if (/list\.remove\(x\): x not in list/i.test(msg)) {
        explanation = t('playground.errors.valueRemoveExplanation');
        tip = t('playground.errors.valueRemoveTip');
      } else {
        explanation = t('playground.errors.valueGenericExplanation');
      }
    } else if (type === 'IndexError') {
      title = t('playground.errors.indexTitle');
      explanation = t('playground.errors.indexExplanation');
      tip = t('playground.errors.indexTip');
    } else if (type === 'ZeroDivisionError') {
      title = t('playground.errors.zeroTitle');
      explanation = t('playground.errors.zeroExplanation');
      tip = t('playground.errors.zeroTip');
    } else if (type === 'AttributeError') {
      title = t('playground.errors.attrTitle');
      explanation = t('playground.errors.attrExplanation');
      tip = t('playground.errors.attrTip');
    } else if (type === 'ModuleNotFoundError' || type === 'ImportError') {
      const m = msg.match(/No module named '([^']+)'/);
      const mod = m ? m[1] : '';
      title = t('playground.errors.importTitle');
      explanation = mod
        ? t('playground.errors.importModuleExplanation', { mod })
        : t('playground.errors.importGenericExplanation');
      tip = t('playground.errors.importTip');
    }

    return { title, explanation, tip, line, codeLine, original: err.original || `${type}: ${msg}` };
  }

  function buildErrorCard(err) {
    const info = translateError(err);
    const { escapeHtml } = TPT.syntax;

    const card = document.createElement('div');
    card.className = 'err-card';
    card.innerHTML = `
      <div class="err-card-head">
        <span aria-hidden="true">🐞</span>
        <span>${escapeHtml(info.title)}</span>
        ${info.line ? `<span class="err-line-badge">${escapeHtml(t('playground.errors.lineBadge', { line: info.line }))}</span>` : ''}
      </div>
      <div class="err-card-body">
        <p>${escapeHtml(info.explanation)}</p>
        ${info.codeLine ? `<div class="err-code"><span class="ln">${info.line || ''}</span>${escapeHtml(info.codeLine)}</div>` : ''}
        <div class="err-tip">💡 <strong>${escapeHtml(t('playground.errors.tipLabel'))}</strong> ${escapeHtml(info.tip)}</div>
        <div class="err-original">${escapeHtml(t('playground.errors.originalLabel'))} ${escapeHtml(info.original)}</div>
      </div>
    `;
    return { card, line: info.line };
  }

  TPT.playgroundErrors = {
    translateError,
    buildErrorCard,
  };
})();
