/* =========================================================
   Tecnologia para Todos — Estado Compartilhado e Helpers
   ---------------------------------------------------------
   • Estado da navegação, progresso em memória e dados localizados.
   • Helpers compartilhados de UI (toast, blocos de código, barras).
   ========================================================= */
(function () {
  'use strict';

  const TPT = (window.TPT = window.TPT || {});
  const LESSONS = window.TPT_LESSONS || [];
  const TRACKS = window.TPT_TRACKS || [];
  const EXTRA_LESSONS = window.TPT_EXTRA_LESSONS || {};
  const GLOSSARY = window.TPT_GLOSSARY || [];
  const { highlightPython, escapeHtml } = TPT.syntax;

  const STORAGE_LESSON_KEY = 'tpt.currentLesson';
  const STORAGE_DONE_KEY = 'tpt.completedCards';
  const VALID_TABS = ['inicio', 'aulas', 'glossario', 'playground', 'melhorias'];

  const TRACK_LABEL_KEYS = {
    all: 'glossary.tracks.all',
    logic: 'glossary.tracks.logic',
    python: 'glossary.tracks.python',
    html_css: 'glossary.tracks.html_css',
    general: 'glossary.tracks.general',
  };

  /* ---------- Cores pastéis dos badges e cards (estilo slides) ---------- */
  const COLOR_MAP = {
    sol: { badge: 'bg-sol-soft text-amber-900 border border-amber-300/70', topic: 'bg-sol text-navy' },
    menta: { badge: 'bg-menta-soft text-teal-900 border border-teal-300/70', topic: 'bg-menta text-navy' },
    salmao: { badge: 'bg-salmao-soft text-rose-950 border border-rose-300/70', topic: 'bg-salmao text-navy' },
    lavanda: { badge: 'bg-lavanda-soft text-indigo-950 border border-indigo-300/70', topic: 'bg-lavanda text-navy' },
    coral: { badge: 'bg-coral-soft text-red-950 border border-red-300/70', topic: 'bg-coral text-white' },
    ceu: { badge: 'bg-ceu-soft text-sky-950 border border-sky-300/70', topic: 'bg-ceu text-navy' },
  };

  const initialLessonId =
    localStorage.getItem(STORAGE_LESSON_KEY) || (LESSONS[0] && LESSONS[0].id) || 'aula-1';

  const state = {
    currentTab: 'inicio',
    lessonsViewMode: 'hub',
    currentTrackId: 'python',
    currentLessonId: initialLessonId,
    currentGlossaryTrack: 'all',
    currentLessonByTrack: { python: initialLessonId },
    quizUiState: Object.create(null),
    currentGlossaryCat: 'all',
    glossaryQuery: '',
    glossarySearchTimer: null,
    completedCards: new Set(),
    challengeUiState: Object.create(null),
  };

  function getChallengeState(cardId) {
    if (!state.challengeUiState[cardId]) {
      state.challengeUiState[cardId] = { selectedOption: null, hintsRevealed: 0, feedback: null };
    }
    return state.challengeUiState[cardId];
  }

  function getQuizState(cardId) {
    if (!state.quizUiState[cardId]) {
      state.quizUiState[cardId] = { selectedOption: null, feedback: null };
    }
    return state.quizUiState[cardId];
  }

  function t(key, vars) {
    return TPT.i18n && typeof TPT.i18n.t === 'function' ? TPT.i18n.t(key, vars) : key;
  }

  function currentLang() {
    return TPT.i18n && typeof TPT.i18n.getLang === 'function' ? TPT.i18n.getLang() : 'pt';
  }

  function getTrackBaseLessons(trackId) {
    if (trackId === 'python') return LESSONS;
    const extra = EXTRA_LESSONS && EXTRA_LESSONS[trackId];
    return Array.isArray(extra) ? extra : [];
  }

  function getLocalizedTracks() {
    const lang = currentLang();
    const map = window.TPT_TRACKS_I18N && window.TPT_TRACKS_I18N[lang] && window.TPT_TRACKS_I18N[lang].tracks;
    if (lang === 'pt' || !map) return TRACKS;
    return TRACKS.map((track) => {
      const over = map[track.id];
      return over ? Object.assign({}, track, over) : track;
    });
  }

  function getLocalizedTrackLessons(trackId) {
    const baseLessons = getTrackBaseLessons(trackId);
    const lang = currentLang();
    const map =
      trackId === 'python'
        ? window.TPT_LESSONS_I18N && window.TPT_LESSONS_I18N[lang]
        : window.TPT_TRACKS_I18N && window.TPT_TRACKS_I18N[lang];
    if (lang === 'pt' || !map) return baseLessons;

    const lessonOverrides = map.lessons || {};
    const cardOverrides = map.cards || {};

    return baseLessons.map((lesson) => {
      const lOver = lessonOverrides[lesson.id] || {};
      const topics = (lesson.topics || []).map((topic, idx) => {
        const tOver = lOver.topics && lOver.topics[idx];
        return tOver ? Object.assign({}, topic, tOver) : topic;
      });
      const cards = (lesson.cards || []).map((card) => {
        const cOver = cardOverrides[card.id];
        if (!cOver) return card;
        const mergedItems = card.items
          ? card.items.map((it, idx) => {
              const iOver = cOver.items && cOver.items[idx];
              return iOver ? Object.assign({}, it, iOver) : it;
            })
          : card.items;
        let miniChallenge = card.miniChallenge;
        if (card.miniChallenge && cOver.miniChallenge) {
          const mcOver = cOver.miniChallenge;
          const mergedOptions = Array.isArray(card.miniChallenge.options)
            ? card.miniChallenge.options.map((opt, idx) => {
                const oOver = mcOver.options && mcOver.options[idx];
                return oOver ? Object.assign({}, opt, oOver) : opt;
              })
            : card.miniChallenge.options;
          miniChallenge = Object.assign({}, card.miniChallenge, mcOver, {
            options: mergedOptions,
            hints: Array.isArray(mcOver.hints) ? mcOver.hints : card.miniChallenge.hints,
          });
        }
        let quiz = card.quiz;
        if (card.quiz && cOver.quiz) {
          const qOver = cOver.quiz;
          const mergedOpts = Array.isArray(card.quiz.options)
            ? card.quiz.options.map((opt, idx) => {
                const oOver = qOver.options && qOver.options[idx];
                return oOver ? Object.assign({}, opt, oOver) : opt;
              })
            : card.quiz.options;
          quiz = Object.assign({}, card.quiz, qOver, { options: mergedOpts });
        }
        return Object.assign({}, card, cOver, { items: mergedItems, miniChallenge, quiz });
      });
      return Object.assign({}, lesson, lOver, { topics, cards });
    });
  }

  function getLocalizedLessons() {
    return getLocalizedTrackLessons(state.currentTrackId);
  }

  function getLocalizedGlossary() {
    const lang = currentLang();
    const map = window.TPT_GLOSSARY_I18N && window.TPT_GLOSSARY_I18N[lang];
    return GLOSSARY.map((item) => {
      const over = map && map[item.term];
      if (!over) return Object.assign({}, item, { displayTerm: item.term });
      return Object.assign({}, item, {
        displayTerm: over.termLabel || item.term,
        simple: over.simple || item.simple,
        output: over.output || item.output,
      });
    });
  }

  function loadCompletedCards() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_DONE_KEY) || '[]');
      state.completedCards = Array.isArray(saved) ? new Set(saved) : new Set();
    } catch (_) {
      state.completedCards = new Set();
    }
  }

  loadCompletedCards();

  function saveCompleted() {
    try {
      localStorage.setItem(STORAGE_DONE_KEY, JSON.stringify([...state.completedCards]));
    } catch (_) {}
    if (TPT.progress && typeof TPT.progress.scheduleCloudSync === 'function') {
      TPT.progress.scheduleCloudSync();
    }
  }

  /* ---------- Toast (aviso rápido na parte inferior) ---------- */
  let toastTimer = null;
  function showToast(message) {
    const el = document.getElementById('toast');
    if (!el) return;
    el.textContent = message;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 2800);
  }
  TPT.showToast = showToast;

  /* ---------- Formata a saída esperada, destacando [[o que a pessoa digita]] ---------- */
  function formatOutput(raw) {
    const safe = escapeHtml(raw);
    const typedTitle = escapeHtml(t('lessons.typedTitle'));
    return safe.replace(/\[\[([\s\S]*?)\]\]/g, `<span class="typed" title="${typedTitle}">$1</span>`);
  }

  /* ---------- Bloco de código reutilizável ---------- */
  function renderCodeBlock(code, lang) {
    const encoded = encodeURIComponent(code);
    const codeLang = lang === 'html' ? 'html / css' : 'python';
    const bodyHtml = lang === 'html' ? escapeHtml(code) : highlightPython(code);
    return `
      <div class="code-block">
        <div class="code-block-head">
          <span class="dot bg-coral"></span>
          <span class="dot bg-sol"></span>
          <span class="dot bg-menta"></span>
          <span class="ml-2 font-mono text-xs text-slate-400">${escapeHtml(codeLang)}</span>
          <button type="button" class="copy-btn" data-copy-code="${encoded}" title="${escapeHtml(t('lessons.copyTitle'))}">${escapeHtml(t('lessons.copyBtn'))}</button>
        </div>
        <pre tabindex="0"><code>${bodyHtml}</code></pre>
      </div>
    `;
  }

  function getCurrentTrackMeta() {
    const tracks = getLocalizedTracks();
    return (
      tracks.find((tr) => tr.id === state.currentTrackId) ||
      tracks[0] || { id: 'python', title: 'Python', emoji: '🐍', mode: 'python' }
    );
  }

  function findCardInTrackById(cardId) {
    const lessons = getLocalizedLessons();
    for (let i = 0; i < lessons.length; i += 1) {
      const found = (lessons[i].cards || []).find((c) => c.id === cardId);
      if (found) return found;
    }
    return null;
  }

  function getCurrentLesson() {
    const lessons = getLocalizedLessons();
    const targetId = state.currentLessonByTrack[state.currentTrackId] || state.currentLessonId;
    return lessons.find((l) => l.id === targetId) || lessons[0];
  }

  function findLocalizedCardById(cardId) {
    const lessons = getLocalizedLessons();
    for (let i = 0; i < lessons.length; i += 1) {
      const card = (lessons[i].cards || []).find((c) => c.id === cardId);
      if (card) return card;
    }
    return null;
  }

  function clearNode(node) {
    if (!node) return;
    while (node.firstChild) node.removeChild(node.firstChild);
  }

  function getTrackProgressStats(track) {
    const targetTrack = track || state.currentTrackId || 'python';
    const validIds = getTrackBaseLessons(targetTrack).map((l) => l.id);
    if (TPT.progress && typeof TPT.progress.getTrackStats === 'function') {
      return TPT.progress.getTrackStats(validIds, targetTrack);
    }
    return {
      track: targetTrack,
      total: validIds.length,
      completedCount: 0,
      completedIds: [],
      percent: 0,
      isComplete: false,
    };
  }

  function getTrackChallengeIds(track) {
    const targetTrack = track || state.currentTrackId || 'python';
    const ids = [];
    getTrackBaseLessons(targetTrack).forEach((lesson) => {
      (lesson.cards || []).forEach((card) => {
        if (card.miniChallenge && card.id) ids.push(card.id);
      });
    });
    return ids;
  }

  function getChallengeProgressStats(track) {
    const targetTrack = track || state.currentTrackId || 'python';
    const validIds = getTrackChallengeIds(targetTrack);
    if (TPT.progress && typeof TPT.progress.getChallengeStats === 'function') {
      return TPT.progress.getChallengeStats(validIds, targetTrack);
    }
    return {
      track: targetTrack,
      total: validIds.length,
      completedCount: 0,
      completedIds: [],
      percent: 0,
      isComplete: false,
    };
  }

  function getNextIncompleteLessonObj(track) {
    const targetTrack = track || state.currentTrackId || 'python';
    const lessons = getLocalizedTrackLessons(targetTrack);
    if (!TPT.progress || typeof TPT.progress.getNextIncompleteLesson !== 'function') {
      return null;
    }
    const nextId = TPT.progress.getNextIncompleteLesson(
      getTrackBaseLessons(targetTrack).map((l) => l.id),
      targetTrack
    );
    return nextId ? lessons.find((l) => l.id === nextId) || null : null;
  }

  function createProgressBarEl(percent, ariaLabel, idPrefix) {
    const trackBar = document.createElement('div');
    trackBar.className = 'progress-track';
    trackBar.setAttribute('role', 'progressbar');
    trackBar.setAttribute('aria-label', ariaLabel);
    trackBar.setAttribute('aria-valuemin', '0');
    trackBar.setAttribute('aria-valuemax', '100');
    trackBar.setAttribute('aria-valuenow', String(percent));

    const fill = document.createElement('div');
    if (idPrefix) fill.id = idPrefix;
    fill.className = 'progress-fill';
    fill.style.width = `${percent}%`;
    trackBar.appendChild(fill);
    return trackBar;
  }

  TPT.appState = {
    STORAGE_LESSON_KEY,
    STORAGE_DONE_KEY,
    VALID_TABS,
    TRACK_LABEL_KEYS,
    COLOR_MAP,
    LESSONS,
    TRACKS,
    EXTRA_LESSONS,
    GLOSSARY,
    state,
    getChallengeState,
    getQuizState,
    t,
    currentLang,
    getTrackBaseLessons,
    getLocalizedTracks,
    getLocalizedTrackLessons,
    getLocalizedLessons,
    getLocalizedGlossary,
    loadCompletedCards,
    saveCompleted,
    showToast,
    formatOutput,
    renderCodeBlock,
    getCurrentTrackMeta,
    findCardInTrackById,
    getCurrentLesson,
    findLocalizedCardById,
    clearNode,
    getTrackProgressStats,
    getTrackChallengeIds,
    getChallengeProgressStats,
    getNextIncompleteLessonObj,
    createProgressBarEl,
  };
})();
