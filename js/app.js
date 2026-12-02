/* =========================================================
   Tecnologia para Todos — Aplicação Principal (Abas, Aulas e Glossário)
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

  let currentTab = 'inicio';
  let lessonsViewMode = 'hub';
  let currentTrackId = 'python';
  let currentLessonId = localStorage.getItem(STORAGE_LESSON_KEY) || (LESSONS[0] && LESSONS[0].id) || 'aula-1';
  let currentGlossaryTrack = 'all';
  const currentLessonByTrack = { python: currentLessonId };
  const quizUiState = Object.create(null);
  let currentGlossaryCat = 'all';
  let glossaryQuery = '';
  let glossarySearchTimer = null;
  let completedCards = new Set();
  const challengeUiState = Object.create(null);

  function getChallengeState(cardId) {
    if (!challengeUiState[cardId]) {
      challengeUiState[cardId] = { selectedOption: null, hintsRevealed: 0, feedback: null };
    }
    return challengeUiState[cardId];
  }

  function getQuizState(cardId) {
    if (!quizUiState[cardId]) {
      quizUiState[cardId] = { selectedOption: null, feedback: null };
    }
    return quizUiState[cardId];
  }

  const TRACK_LABEL_KEYS = {
    all: 'glossary.tracks.all',
    logic: 'glossary.tracks.logic',
    python: 'glossary.tracks.python',
    html_css: 'glossary.tracks.html_css',
    general: 'glossary.tracks.general',
  };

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
    return getLocalizedTrackLessons(currentTrackId);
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
      completedCards = Array.isArray(saved) ? new Set(saved) : new Set();
    } catch (_) {
      completedCards = new Set();
    }
  }

  loadCompletedCards();

  function saveCompleted() {
    try {
      localStorage.setItem(STORAGE_DONE_KEY, JSON.stringify([...completedCards]));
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

  /* ---------- Cores pastéis dos badges e cards (estilo slides) ---------- */
  const COLOR_MAP = {
    sol: { badge: 'bg-sol-soft text-amber-900 border border-amber-300/70', topic: 'bg-sol text-navy' },
    menta: { badge: 'bg-menta-soft text-teal-900 border border-teal-300/70', topic: 'bg-menta text-navy' },
    salmao: { badge: 'bg-salmao-soft text-rose-950 border border-rose-300/70', topic: 'bg-salmao text-navy' },
    lavanda: { badge: 'bg-lavanda-soft text-indigo-950 border border-indigo-300/70', topic: 'bg-lavanda text-navy' },
    coral: { badge: 'bg-coral-soft text-red-950 border border-red-300/70', topic: 'bg-coral text-white' },
    ceu: { badge: 'bg-ceu-soft text-sky-950 border border-sky-300/70', topic: 'bg-ceu text-navy' },
  };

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
        <pre><code>${bodyHtml}</code></pre>
      </div>
    `;
  }

  /* =========================================================
     1. NAVEGAÇÃO POR ABAS
     ========================================================= */
  const VALID_TABS = ['inicio', 'aulas', 'glossario', 'playground', 'melhorias'];

  function switchTab(tab, opts) {
    const options = opts || {};
    const target = VALID_TABS.includes(tab) ? tab : 'inicio';
    currentTab = target;

    if (TPT.inlineGlossary && typeof TPT.inlineGlossary.closePopover === 'function') {
      TPT.inlineGlossary.closePopover({ restoreFocus: false });
    }

    document.querySelectorAll('[role="tab"][data-tab]').forEach((btn) => {
      const active = btn.getAttribute('data-tab') === target;
      btn.setAttribute('aria-selected', active ? 'true' : 'false');
    });

    document.querySelectorAll('.view').forEach((panel) => {
      panel.hidden = panel.id !== `view-${target}`;
    });

    if (!options.skipHash) {
      const nextHash =
        target === 'glossario' && currentGlossaryTrack !== 'all'
          ? `#glossario?track=${encodeURIComponent(currentGlossaryTrack)}`
          : `#${target}`;
      history.replaceState(null, '', nextHash);
    }

    if (target === 'aulas') {
      renderAulasView();
    } else if (target === 'glossario') {
      renderGlossary();
    } else if (target === 'playground' && TPT.playground) {
      TPT.playground.onActivate();
    } else if (target === 'melhorias' && TPT.issues && TPT.issues.onActivate) {
      TPT.issues.onActivate();
    }

    if (!options.keepScroll) {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }

    if (TPT.telemetry && typeof TPT.telemetry.trackEvent === 'function') {
      TPT.telemetry.trackEvent('tab_view', {
        tab: target,
        lang: currentLang(),
      });
    }
  }

  /** Carrega um código no Playground e muda para a aba Playground */
  function openInPlayground(code, title, cardId) {
    if (cardId) {
      completedCards.add(cardId);
      saveCompleted();
      renderLessons();
    }
    switchTab('playground');
    if (TPT.playground) {
      TPT.playground.setCode(code, title);
    }
    showToast(t('lessons.loadedToast', { title }));
  }

  /* =========================================================
     2. HUB DE TRILHAS & TRILHA DE AULAS
     ========================================================= */
  function getCurrentTrackMeta() {
    const tracks = getLocalizedTracks();
    return tracks.find((tr) => tr.id === currentTrackId) || tracks[0] || { id: 'python', title: 'Python', emoji: '🐍', mode: 'python' };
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
    const targetId = currentLessonByTrack[currentTrackId] || currentLessonId;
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
    const targetTrack = track || currentTrackId || 'python';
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
    const targetTrack = track || currentTrackId || 'python';
    const ids = [];
    getTrackBaseLessons(targetTrack).forEach((lesson) => {
      (lesson.cards || []).forEach((card) => {
        if (card.miniChallenge && card.id) ids.push(card.id);
      });
    });
    return ids;
  }

  function getChallengeProgressStats(track) {
    const targetTrack = track || currentTrackId || 'python';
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
    const targetTrack = track || currentTrackId || 'python';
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

  function renderTracksHub() {
    const overallHost = document.getElementById('hub-overall-progress');
    const gridHost = document.getElementById('tracks-hub-grid');
    if (!overallHost || !gridHost) return;

    clearNode(overallHost);
    clearNode(gridHost);

    const tracks = getLocalizedTracks();
    const activeTracks = tracks.filter((tr) => tr.active);
    let overallTotal = 0;
    let overallDone = 0;
    const statsByTrack = Object.create(null);

    activeTracks.forEach((tr) => {
      const st = getTrackProgressStats(tr.id);
      statsByTrack[tr.id] = st;
      overallTotal += st.total;
      overallDone += st.completedCount;
    });
    const overallPct = overallTotal > 0 ? Math.round((overallDone / overallTotal) * 100) : 0;

    // Banner de Progresso Geral (exclusivamente textContent / createElement — Zero XSS)
    const overallCard = document.createElement('div');
    overallCard.className = 'hub-overall-card';

    const overallHead = document.createElement('div');
    overallHead.className = 'track-progress-head';

    const overallTitle = document.createElement('span');
    overallTitle.className = 'track-progress-title';
    overallTitle.textContent = t('hub.overallTitle');

    const overallSummary = document.createElement('span');
    overallSummary.id = 'hub-overall-summary';
    overallSummary.className = 'track-progress-summary';
    overallSummary.textContent = t('hub.overallSummary', {
      done: overallDone,
      total: overallTotal,
      pct: overallPct,
    });

    overallHead.appendChild(overallTitle);
    overallHead.appendChild(overallSummary);
    overallCard.appendChild(overallHead);
    overallCard.appendChild(
      createProgressBarEl(overallPct, t('hub.overallBarAria'), 'hub-overall-fill')
    );
    overallHost.appendChild(overallCard);

    // Grid de Cards de Módulos
    const frag = document.createDocumentFragment();
    tracks.forEach((track) => {
      const card = document.createElement('article');
      card.className = track.comingSoon ? 'hub-track-card is-coming-soon' : 'hub-track-card';
      card.setAttribute('data-track-card', track.id);

      const topRow = document.createElement('div');
      topRow.className = 'flex items-center justify-between gap-2';

      const iconWrap = document.createElement('span');
      iconWrap.className = 'text-3xl';
      iconWrap.setAttribute('aria-hidden', 'true');
      iconWrap.textContent = track.emoji || '📘';

      const badge = document.createElement('span');
      badge.className = track.comingSoon ? 'hub-badge-soon' : 'hub-badge-level';
      badge.textContent = track.comingSoon ? t('hub.comingSoonBadge') : (track.levelTag || '');

      topRow.appendChild(iconWrap);
      topRow.appendChild(badge);
      card.appendChild(topRow);

      const titleEl = document.createElement('h2');
      titleEl.className = 'font-display font-extrabold text-xl sm:text-2xl text-navy mt-1';
      titleEl.textContent = track.title || '';
      card.appendChild(titleEl);

      const descEl = document.createElement('p');
      descEl.className = 'text-sm text-navy/75 leading-relaxed';
      descEl.textContent = track.description || '';
      card.appendChild(descEl);

      if (track.active) {
        const st = statsByTrack[track.id];
        const metaRow = document.createElement('div');
        metaRow.className = 'mt-auto pt-2 flex items-center justify-between gap-2 text-xs font-bold text-navy/60';

        const countSpan = document.createElement('span');
        countSpan.textContent = t('hub.lessonsAndHours', {
          count: st.total,
          hours: track.hours || st.total,
        });

        const pctSpan = document.createElement('span');
        pctSpan.textContent = `${st.completedCount}/${st.total} (${st.percent}%)`;

        metaRow.appendChild(countSpan);
        metaRow.appendChild(pctSpan);
        card.appendChild(metaRow);
        card.appendChild(
          createProgressBarEl(
            st.percent,
            t('hub.trackProgressBarAria', { title: track.title || track.id })
          )
        );

        const openBtn = document.createElement('button');
        openBtn.type = 'button';
        openBtn.setAttribute('data-open-track', track.id);
        openBtn.className = st.isComplete ? 'btn-soft w-full mt-2' : 'btn-primary w-full mt-2';
        openBtn.textContent = st.isComplete
          ? t('hub.reviewBtn')
          : st.completedCount > 0
            ? t('hub.continueBtn')
            : t('hub.startBtn');
        card.appendChild(openBtn);
      } else {
        const lockedBtn = document.createElement('button');
        lockedBtn.type = 'button';
        lockedBtn.disabled = true;
        lockedBtn.className = 'btn-cert-locked w-full mt-auto';
        lockedBtn.textContent = t('hub.comingSoonBadge');
        card.appendChild(lockedBtn);
      }

      frag.appendChild(card);
    });
    gridHost.appendChild(frag);
  }

  function renderTrackDetailHeader(trackObj) {
    const emojiEl = document.getElementById('track-detail-emoji');
    const subEl = document.getElementById('track-detail-subtitle');
    if (emojiEl && trackObj) emojiEl.textContent = trackObj.emoji || '📘';
    if (!subEl) return;
    clearNode(subEl);

    if (currentTrackId === 'logic') {
      subEl.textContent = t('lessons.logicHintSubtitle');
    } else if (currentTrackId === 'html_css') {
      subEl.textContent = t('lessons.webHintSubtitle');
    } else {
      const before = document.createElement('span');
      before.textContent = t('lessons.pageSubtitleBefore');
      const strong = document.createElement('strong');
      strong.className = 'text-navy';
      strong.textContent = t('lessons.pageSubtitleStrong');
      const after = document.createElement('span');
      after.textContent = t('lessons.pageSubtitleAfter');
      subEl.appendChild(before);
      subEl.appendChild(strong);
      subEl.appendChild(after);
    }
  }

  function renderAulasView() {
    const hubEl = document.getElementById('tracks-hub-view');
    const detailEl = document.getElementById('track-detail-view');
    const isHub = lessonsViewMode === 'hub';
    if (hubEl) hubEl.hidden = !isHub;
    if (detailEl) detailEl.hidden = isHub;
    if (isHub) {
      renderTracksHub();
    } else {
      renderLessons();
    }
  }

  function renderTrackProgress() {
    const host = document.getElementById('track-progress-banner');
    if (!host) return;
    clearNode(host);

    const trackObj = getCurrentTrackMeta();
    const stats = getTrackProgressStats(currentTrackId);
    const challengeStats = getChallengeProgressStats(currentTrackId);
    const nextLesson = getNextIncompleteLessonObj(currentTrackId);
    const currentLesson = getCurrentLesson();

    const card = document.createElement('div');
    card.className = 'track-progress-card';

    const main = document.createElement('div');
    main.className = 'track-progress-main';

    const head = document.createElement('div');
    head.className = 'track-progress-head';

    const titleEl = document.createElement('span');
    titleEl.className = 'track-progress-title';
    titleEl.textContent = t('progress.trackTitle', { track: trackObj.title || currentTrackId });

    const summaryEl = document.createElement('span');
    summaryEl.id = 'track-progress-summary';
    summaryEl.className = 'track-progress-summary';
    summaryEl.textContent = t('progress.summary', {
      done: stats.completedCount,
      total: stats.total,
      pct: stats.percent,
    });

    head.appendChild(titleEl);
    head.appendChild(summaryEl);

    const trackBar = createProgressBarEl(stats.percent, t('progress.barAria'), 'track-progress-fill');

    const metaRow = document.createElement('div');
    metaRow.className = 'track-progress-meta';

    if (challengeStats.total > 0) {
      const challengesEl = document.createElement('span');
      challengesEl.id = 'track-challenges-summary';
      challengesEl.className = 'track-challenges-summary';
      challengesEl.textContent = t('progress.challengesSummary', {
        done: challengeStats.completedCount,
        total: challengeStats.total,
      });
      metaRow.appendChild(challengesEl);
    }

    const storageNoteEl = document.createElement('span');
    storageNoteEl.id = 'track-storage-note';
    storageNoteEl.className = 'track-storage-note';
    storageNoteEl.textContent = t('progress.savedLocallyNote');

    metaRow.appendChild(storageNoteEl);

    main.appendChild(head);
    main.appendChild(trackBar);
    main.appendChild(metaRow);

    const ctaWrap = document.createElement('div');
    ctaWrap.className = 'track-progress-cta';

    const btnRow = document.createElement('div');
    btnRow.className = 'track-progress-buttons';

    if (nextLesson && currentLesson && nextLesson.id !== currentLesson.id) {
      const continueBtn = document.createElement('button');
      continueBtn.type = 'button';
      continueBtn.id = 'continue-next-lesson-btn';
      continueBtn.setAttribute('data-select-lesson', nextLesson.id);
      continueBtn.className = 'btn-soft btn-continue-next';
      continueBtn.textContent = t('progress.continueNextBtn', { n: nextLesson.number });
      btnRow.appendChild(continueBtn);
    }

    const certBtn = document.createElement('button');
    certBtn.type = 'button';
    certBtn.id = 'open-certificate-btn';
    certBtn.setAttribute('data-open-certificate', currentTrackId);
    certBtn.disabled = !stats.isComplete;
    certBtn.setAttribute('aria-disabled', stats.isComplete ? 'false' : 'true');
    certBtn.className = stats.isComplete ? 'btn-cert-unlocked' : 'btn-cert-locked';
    certBtn.textContent = stats.isComplete
      ? t('progress.certUnlockedBtn')
      : t('progress.certLockedBtn');
    btnRow.appendChild(certBtn);

    const hintEl = document.createElement('p');
    hintEl.id = 'track-certificate-hint';
    hintEl.className = 'track-progress-hint';
    hintEl.textContent = stats.isComplete
      ? t('progress.certUnlockedHint')
      : t('progress.certLockedHint');

    ctaWrap.appendChild(btnRow);
    ctaWrap.appendChild(hintEl);

    card.appendChild(main);
    card.appendChild(ctaWrap);
    host.appendChild(card);
  }

  function renderLessonCompleteBar(lesson) {
    const host = document.getElementById('lesson-complete-bar');
    if (!host || !lesson) return;
    clearNode(host);

    const isDone = Boolean(
      TPT.progress &&
        typeof TPT.progress.isLessonCompleted === 'function' &&
        TPT.progress.isLessonCompleted(lesson.id, currentTrackId)
    );
    const stats = getTrackProgressStats(currentTrackId);

    const card = document.createElement('div');
    card.className = isDone ? 'lesson-complete-card is-done' : 'lesson-complete-card';

    const info = document.createElement('div');
    info.className = 'lesson-complete-info';

    const titleEl = document.createElement('p');
    titleEl.className = 'lesson-complete-title';
    titleEl.textContent = isDone
      ? t('progress.completedPrompt')
      : t('progress.markCompletePrompt');

    const hintEl = document.createElement('p');
    hintEl.className = 'lesson-complete-hint';
    hintEl.textContent = isDone
      ? t('progress.completedHint')
      : t('progress.markCompleteHint');

    info.appendChild(titleEl);
    info.appendChild(hintEl);

    const actions = document.createElement('div');
    actions.className = 'lesson-complete-actions';

    const toggleBtn = document.createElement('button');
    toggleBtn.type = 'button';
    toggleBtn.id = 'lesson-complete-btn';
    toggleBtn.setAttribute('data-toggle-lesson-complete', lesson.id);
    toggleBtn.setAttribute('aria-pressed', isDone ? 'true' : 'false');
    toggleBtn.className = isDone ? 'btn-complete-done' : 'btn-primary';
    toggleBtn.textContent = isDone
      ? t('progress.completedBtn')
      : t('progress.markCompleteBtn');
    actions.appendChild(toggleBtn);

    if (stats.isComplete) {
      const certInlineBtn = document.createElement('button');
      certInlineBtn.type = 'button';
      certInlineBtn.setAttribute('data-open-certificate', currentTrackId);
      certInlineBtn.className = 'btn-cert-unlocked';
      certInlineBtn.textContent = t('progress.certUnlockedBtn');
      actions.appendChild(certInlineBtn);
    }

    card.appendChild(info);
    card.appendChild(actions);
    host.appendChild(card);
  }

  function renderLessonPicker() {
    const host = document.getElementById('lesson-picker');
    if (!host) return;
    clearNode(host);

    const nextLesson = getNextIncompleteLessonObj(currentTrackId);
    const current = getCurrentLesson();
    const activeLessonId = current ? current.id : '';
    const frag = document.createDocumentFragment();
    getLocalizedLessons().forEach((lesson) => {
      const active = lesson.id === activeLessonId;
      const done = Boolean(
        TPT.progress &&
          typeof TPT.progress.isLessonCompleted === 'function' &&
          TPT.progress.isLessonCompleted(lesson.id, currentTrackId)
      );

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.setAttribute('data-select-lesson', lesson.id);
      btn.className = `px-5 py-3.5 rounded-2xl font-display font-bold text-left transition flex items-center gap-3 border ${
        active
          ? 'bg-navy text-white border-navy shadow-lift'
          : 'bg-white text-navy border-navy/10 hover:bg-creme-200 shadow-soft'
      }`;

      const emojiSpan = document.createElement('span');
      emojiSpan.className = 'text-2xl';
      emojiSpan.setAttribute('aria-hidden', 'true');
      emojiSpan.textContent = lesson.emoji || '📘';

      const textWrap = document.createElement('span');
      const labelRow = document.createElement('span');
      labelRow.className = `flex items-center gap-1.5 text-xs uppercase tracking-wider ${
        active ? 'text-sol' : 'text-navy/50'
      }`;
      const numSpan = document.createElement('span');
      numSpan.textContent = t('lessons.lessonLabel', { n: lesson.number });
      labelRow.appendChild(numSpan);

      if (done) {
        const doneBadge = document.createElement('span');
        doneBadge.setAttribute('title', t('progress.lessonDoneBadge'));
        doneBadge.setAttribute('aria-label', t('progress.lessonDoneBadge'));
        doneBadge.textContent = '✅';
        labelRow.appendChild(doneBadge);
      } else if (nextLesson && lesson.id === nextLesson.id) {
        const nextBadge = document.createElement('span');
        nextBadge.className = active ? 'next-lesson-pill is-on-active' : 'next-lesson-pill';
        nextBadge.textContent = t('progress.nextStepBadge');
        labelRow.appendChild(nextBadge);
      }

      const titleSpan = document.createElement('span');
      titleSpan.className = 'block text-base';
      titleSpan.textContent = lesson.title;

      textWrap.appendChild(labelRow);
      textWrap.appendChild(titleSpan);
      btn.appendChild(emojiSpan);
      btn.appendChild(textWrap);
      frag.appendChild(btn);
    });

    host.appendChild(frag);
  }

  function renderLessonHero(lesson) {
    const host = document.getElementById('lesson-hero');
    if (!host || !lesson) return;

    const trackObj = getCurrentTrackMeta();
    const testableCards = lesson.cards.filter((c) => c.code || c.playground || c.webCode);
    const doneCount = testableCards.filter((c) => completedCards.has(c.id)).length;
    const pct = testableCards.length ? Math.round((doneCount / testableCards.length) * 100) : 0;

    const topicsHtml = (lesson.topics || [])
      .map((tp) => {
        const style = (COLOR_MAP[tp.color] && COLOR_MAP[tp.color].topic) || 'bg-sol text-navy';
        return `
          <div class="${style} rounded-2xl p-4 sm:p-5 flex flex-col justify-between shadow-soft">
            <span class="text-3xl mb-3" aria-hidden="true">${tp.emoji}</span>
            <div>
              <div class="font-display font-extrabold text-lg sm:text-xl">${escapeHtml(tp.name)}</div>
              <div class="text-sm font-semibold opacity-80">${escapeHtml(tp.desc)}</div>
            </div>
          </div>
        `;
      })
      .join('');

    host.innerHTML = `
      <div class="rounded-3xl bg-navy text-white p-6 sm:p-9 shadow-lift relative overflow-hidden">
        <div class="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div>
            <span class="inline-block text-xs font-extrabold uppercase tracking-[0.18em] text-sol">
              ${escapeHtml(t('lessons.heroEyebrow', { n: lesson.number, track: trackObj.title || currentTrackId }))}
            </span>
            <h2 class="font-display font-extrabold text-3xl sm:text-5xl mt-2 tracking-tight">
              ${escapeHtml(lesson.title)} <span aria-hidden="true">${lesson.emoji}</span>
            </h2>
            <p class="mt-2 text-menta font-mono text-sm sm:text-base font-semibold">${escapeHtml(lesson.subtitle)}</p>
          </div>
          ${
            testableCards.length > 0
              ? `
          <div class="bg-white/10 backdrop-blur rounded-2xl p-4 sm:p-5 min-w-[240px]">
            <div class="flex items-center justify-between text-xs font-bold uppercase tracking-wider text-slate-200 mb-2">
              <span>${escapeHtml(t('lessons.testedProgress'))}</span>
              <span class="text-sol">${doneCount} / ${testableCards.length}</span>
            </div>
            <div class="progress-track bg-white/15">
              <div class="progress-fill" style="width:${pct}%"></div>
            </div>
            <p class="text-xs text-slate-300 mt-2">${escapeHtml(t('lessons.heroHint'))}</p>
          </div>
          `
              : ''
          }
        </div>
        <div class="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 mt-7">
          ${topicsHtml}
        </div>
      </div>
    `;
  }

  function renderItemsPills(items) {
    if (!items || !items.length) return '';
    return `
      <div class="grid gap-2 sm:grid-cols-2">
        ${items
          .map(
            (it) => `
          <div class="flex items-center gap-2.5 bg-creme rounded-xl px-3.5 py-2.5 border border-navy/5 text-sm">
            ${it.emoji ? `<span class="text-lg" aria-hidden="true">${it.emoji}</span>` : ''}
            <span class="font-mono font-bold text-navy">${escapeHtml(it.label || '')}</span>
            ${it.text ? `<span class="text-navy/70 font-medium">${escapeHtml(it.text)}</span>` : ''}
          </div>
        `
          )
          .join('')}
      </div>
    `;
  }

  function renderMiniChallenge(card) {
    const mc = card && card.miniChallenge;
    if (!mc) return '';

    const safeId = escapeHtml(card.id);
    const state = getChallengeState(card.id);
    const isPersistedDone = Boolean(
      TPT.progress &&
        typeof TPT.progress.isChallengeCompleted === 'function' &&
        TPT.progress.isChallengeCompleted(card.id, currentTrackId)
    );
    const hints = Array.isArray(mc.hints) ? mc.hints : [];
    const totalHints = hints.length;
    const hintsRevealed = Math.min(state.hintsRevealed, totalHints);
    const hasHintsLeft = hintsRevealed < totalHints;
    const showRetry = state.feedback === 'wrong' || state.feedback === 'correct' || isPersistedDone;

    const optionsHtml = (mc.options || [])
      .map((opt) => {
        const optId = escapeHtml(opt.id);
        const checkedAttr = state.selectedOption === opt.id ? ' checked' : '';
        return `
          <label class="mini-challenge-option">
            <input type="radio" class="sr-only" name="mc-${safeId}" value="${optId}" data-mc-option="${safeId}"${checkedAttr} />
            <span class="mini-challenge-option-pill">${escapeHtml(opt.label)}</span>
          </label>
        `;
      })
      .join('');

    const hintsHtml =
      hintsRevealed > 0
        ? hints
            .slice(0, hintsRevealed)
            .map(
              (hintText, idx) => `
              <div class="mini-challenge-hint-item">
                <strong>${escapeHtml(t('lessons.miniChallengeHintPrefix', { n: idx + 1 }))}</strong>
                <span>${escapeHtml(hintText)}</span>
              </div>
            `
            )
            .join('')
        : '';

    let feedbackHtml = '';
    if (state.feedback === 'empty') {
      feedbackHtml = `
        <div class="mini-challenge-feedback is-info" role="status">
          ${escapeHtml(t('lessons.miniChallengeSelectFirst'))}
        </div>
      `;
    } else if (state.feedback === 'wrong') {
      feedbackHtml = `
        <div class="mini-challenge-feedback is-wrong" role="status">
          ${escapeHtml(t('lessons.miniChallengeWrong'))}
        </div>
      `;
    } else if (state.feedback === 'correct') {
      feedbackHtml = `
        <div class="mini-challenge-feedback is-correct" role="status">
          <strong>${escapeHtml(t('lessons.miniChallengeCorrect'))}</strong>
          ${mc.explanation ? `<p class="mt-1 text-sm font-medium">${escapeHtml(mc.explanation)}</p>` : ''}
        </div>
      `;
    }

    const hintBtnText = hasHintsLeft
      ? t('lessons.miniChallengeHintBtn', { next: hintsRevealed + 1, total: totalHints })
      : t('lessons.miniChallengeHintsExhausted', { total: totalHints });

    return `
      <div class="mini-challenge-panel" data-mini-challenge="${safeId}">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <span class="text-xs font-extrabold uppercase tracking-wider text-navy/70">
            ${escapeHtml(t('lessons.miniChallengeLabel'))}
          </span>
          ${isPersistedDone ? `<span class="badge bg-menta text-navy">${escapeHtml(t('lessons.miniChallengeDoneBadge'))}</span>` : ''}
        </div>
        <p class="font-display font-bold text-base sm:text-lg text-navy leading-snug">
          ${escapeHtml(mc.question)}
        </p>
        ${mc.code ? renderCodeBlock(mc.code, card.lang) : ''}
        <fieldset class="mini-challenge-options">
          <legend class="sr-only">${escapeHtml(t('lessons.miniChallengeOptionsLegend'))}</legend>
          ${optionsHtml}
        </fieldset>
        <div class="flex flex-wrap items-center gap-2.5">
          <button type="button" class="btn-primary bg-navy text-white hover:bg-navy-800" data-mc-check="${safeId}">
            ${escapeHtml(t('lessons.miniChallengeCheckBtn'))}
          </button>
          <button type="button" class="btn-soft text-sm" data-mc-hint="${safeId}" ${hasHintsLeft ? '' : 'disabled'}>
            ${escapeHtml(hintBtnText)}
          </button>
          ${
            showRetry
              ? `<button type="button" class="btn-soft text-sm" data-mc-retry="${safeId}">${escapeHtml(t('lessons.miniChallengeRetryBtn'))}</button>`
              : ''
          }
        </div>
        <div class="mini-challenge-hints" aria-live="polite" ${hintsRevealed === 0 ? 'hidden' : ''}>
          ${hintsHtml}
        </div>
        <div aria-live="polite">
          ${feedbackHtml}
        </div>
      </div>
    `;
  }

  function renderPlaygroundActionBtn(card, fullWidthClass) {
    const encodedTitle = encodeURIComponent(card.title);
    if (card.webCode) {
      const label = card.buttonLabel || t('lessons.openInWebPlaygroundBtn');
      return `<button type="button" class="btn-primary ${fullWidthClass || ''}" data-try-web-card="${escapeHtml(card.id)}" data-try-title="${encodedTitle}">${escapeHtml(label)}</button>`;
    }
    const codeForPlayground = card.playground || card.code || '';
    if (!codeForPlayground) return '';
    const encodedPlay = encodeURIComponent(codeForPlayground);
    const label = card.buttonLabel || t('lessons.tryInPlaygroundBtn');
    return `<button type="button" class="btn-primary ${fullWidthClass || ''}" data-try-code="${encodedPlay}" data-try-title="${encodedTitle}" data-card-id="${escapeHtml(card.id)}">${escapeHtml(label)}</button>`;
  }

  function renderCard(card) {
    const color = COLOR_MAP[card.color] || COLOR_MAP.sol;
    const codeForPlayground = card.playground || card.code || '';
    const encodedPlay = encodeURIComponent(codeForPlayground);
    const encodedTitle = encodeURIComponent(card.title);
    const isDone = completedCards.has(card.id);

    // Card interativo de Lógica (quiz / ordenação sem digitação de código)
    if (card.kind === 'quiz' && card.quiz) {
      const st = getQuizState(card.id);
      const q = card.quiz;
      const safeId = escapeHtml(card.id);
      const optsHtml = (q.options || [])
        .map((opt) => {
          const checked = st.selectedOption === opt.id ? ' checked' : '';
          return `
            <label class="logic-quiz-option">
              <input type="radio" class="sr-only" name="quiz-${safeId}" value="${escapeHtml(opt.id)}" data-quiz-option="${safeId}"${checked} />
              <span class="logic-quiz-option-pill">${escapeHtml(opt.label)}</span>
            </label>
          `;
        })
        .join('');

      let feedbackHtml = '';
      if (st.feedback === 'empty') {
        feedbackHtml = `<div class="logic-quiz-feedback is-info" role="status">${escapeHtml(t('lessons.quizSelectFirst'))}</div>`;
      } else if (st.feedback === 'wrong') {
        feedbackHtml = `<div class="logic-quiz-feedback is-wrong" role="status">${escapeHtml(t('lessons.quizWrong'))}</div>`;
      } else if (st.feedback === 'correct') {
        feedbackHtml = `<div class="logic-quiz-feedback is-correct" role="status"><strong>${escapeHtml(t('lessons.quizCorrect'))}</strong>${q.explanation ? `<p class="mt-1 text-sm font-medium">${escapeHtml(q.explanation)}</p>` : ''}</div>`;
      }

      return `
        <article class="md:col-span-2 rounded-3xl bg-coral text-navy p-6 sm:p-8 shadow-lift flex flex-col gap-5 fade-in">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <span class="badge bg-white/90 text-navy">${escapeHtml(card.tag || t('lessons.challengeBadge'))}</span>
          </div>
          <h3 class="font-display font-extrabold text-2xl sm:text-3xl tracking-tight">
            ${escapeHtml(card.title)} <span aria-hidden="true">${card.emoji || '🧩'}</span>
          </h3>
          <div class="logic-quiz-panel" data-logic-quiz="${safeId}">
            <p class="font-display font-bold text-base sm:text-lg text-navy">${escapeHtml(q.question)}</p>
            <fieldset class="logic-quiz-options">
              <legend class="sr-only">${escapeHtml(t('lessons.quizOptionsLegend'))}</legend>
              ${optsHtml}
            </fieldset>
            <div class="flex flex-wrap items-center gap-2.5">
              <button type="button" class="btn-primary bg-navy text-white hover:bg-navy-800" data-quiz-check="${safeId}">
                ${escapeHtml(t('lessons.quizCheckBtn'))}
              </button>
              ${
                st.feedback === 'wrong' || st.feedback === 'correct'
                  ? `<button type="button" class="btn-soft text-sm" data-quiz-retry="${safeId}">${escapeHtml(t('lessons.quizRetryBtn'))}</button>`
                  : ''
              }
            </div>
            <div aria-live="polite">${feedbackHtml}</div>
          </div>
        </article>
      `;
    }

    // Card de Desafio (fundo coral como no slide "Desafio 1 ⚡")
    if (card.kind === 'challenge') {
      return `
        <article class="md:col-span-2 rounded-3xl bg-coral text-navy p-6 sm:p-8 shadow-lift flex flex-col gap-5 fade-in">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <span class="badge bg-white/90 text-navy">${escapeHtml(t('lessons.challengeBadge'))}</span>
            ${isDone ? `<span class="badge bg-menta text-navy">${escapeHtml(t('lessons.testedBadge'))}</span>` : ''}
          </div>
          <h3 class="font-display font-extrabold text-2xl sm:text-4xl tracking-tight">
            ${escapeHtml(card.title)} <span aria-hidden="true">${card.emoji || '⚡'}</span>
          </h3>
          <div class="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            ${(card.items || [])
              .map(
                (it) => `
              <div class="bg-creme rounded-2xl p-5 shadow-soft flex flex-col gap-2">
                <span class="text-3xl" aria-hidden="true">${it.emoji || '✨'}</span>
                <span class="font-display font-bold text-base sm:text-lg leading-snug">${escapeHtml(it.label)}</span>
              </div>
            `
              )
              .join('')}
          </div>
          ${renderMiniChallenge(card)}
          <div class="pt-1">
            <button type="button" class="btn-primary bg-navy text-white hover:bg-navy-800"
              data-try-code="${encodedPlay}" data-try-title="${encodedTitle}" data-card-id="${card.id}">
              ${escapeHtml(t('lessons.challengeBtn'))}
            </button>
          </div>
        </article>
      `;
    }

    // Card de Mini Projeto (largura total, 2 colunas internas)
    if (card.kind === 'project') {
      return `
        <article class="md:col-span-2 rounded-3xl bg-menta-soft border-2 border-teal-300/80 p-6 sm:p-8 shadow-lift flex flex-col gap-5 fade-in">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <span class="badge bg-navy text-sol">${escapeHtml(card.tag || t('lessons.miniProjectFallback'))}</span>
            ${isDone ? `<span class="badge bg-white text-teal-900">${escapeHtml(t('lessons.testedPlaygroundBadge'))}</span>` : ''}
          </div>
          <h3 class="font-display font-extrabold text-2xl sm:text-3xl tracking-tight">
            ${escapeHtml(card.title)} <span aria-hidden="true">${card.emoji || '🚀'}</span>
          </h3>
          <div class="grid gap-5 lg:grid-cols-2 items-start">
            <div class="flex flex-col gap-4">
              ${card.code ? renderCodeBlock(card.code, card.lang) : ''}
            </div>
            <div class="bg-white rounded-2xl p-5 shadow-soft border border-navy/5 flex flex-col gap-4">
              ${
                card.output
                  ? `
                <div class="output-box">
                  <div class="flex items-center justify-between mb-1.5">
                    <span class="text-xs font-extrabold uppercase tracking-wider text-emerald-800">${escapeHtml(t('lessons.exampleOutputLabel'))}</span>
                    ${card.output.includes('[[') ? `<span class="text-xs font-semibold text-amber-800 bg-sol-soft px-2 py-0.5 rounded-md">${escapeHtml(t('lessons.typedBadge'))}</span>` : ''}
                  </div>
                  <pre>${formatOutput(card.output)}</pre>
                </div>
              `
                  : ''
              }
              ${renderItemsPills(card.items)}
              ${card.tip ? `<div class="tip-box"><span aria-hidden="true">💡</span><span>${escapeHtml(card.tip)}</span></div>` : ''}
              ${renderPlaygroundActionBtn(card, 'w-full sm:w-auto')}
            </div>
          </div>
        </article>
      `;
    }

    // Card de Resumo final da aula (estilo slide 20)
    if (card.kind === 'summary') {
      return `
        <article class="md:col-span-2 rounded-3xl bg-navy text-white p-6 sm:p-8 shadow-lift fade-in">
          <h3 class="font-display font-extrabold text-2xl sm:text-3xl mb-5">
            ${escapeHtml(card.title)} <span aria-hidden="true">${card.emoji || '🎉'}</span>
          </h3>
          <div class="grid gap-3 sm:grid-cols-2">
            ${(card.items || [])
              .map(
                (it) => `
              <div class="bg-menta text-navy rounded-2xl px-5 py-4 font-display font-bold text-base sm:text-lg flex items-center gap-3">
                <span aria-hidden="true">✅</span>
                <span><strong>${escapeHtml(it.label)}</strong> ${escapeHtml(it.text || '')}</span>
              </div>
            `
              )
              .join('')}
          </div>
        </article>
      `;
    }

    // Card padrão (código ou conceito)
    const actionBtnHtml = renderPlaygroundActionBtn(card, 'w-full');
    return `
      <article class="rounded-3xl bg-white border border-navy/10 p-6 shadow-soft hover:shadow-lift transition flex flex-col gap-4 fade-in">
        <div class="flex items-center justify-between gap-2">
          <span class="badge ${color.badge}">${escapeHtml(card.tag || '')}</span>
          ${isDone ? `<span class="badge bg-menta-soft text-teal-900">${escapeHtml(t('lessons.testedBadge'))}</span>` : ''}
        </div>
        <div>
          <h3 class="font-display font-extrabold text-xl sm:text-2xl tracking-tight flex items-center gap-2">
            <span>${escapeHtml(card.title)}</span>
            <span aria-hidden="true">${card.emoji || ''}</span>
          </h3>
          ${card.text ? `<p class="text-navy/70 mt-1.5 text-base leading-relaxed">${escapeHtml(card.text)}</p>` : ''}
        </div>

        ${card.code ? renderCodeBlock(card.code, card.lang) : ''}

        ${
          card.output
            ? `
          <div class="output-box">
            <div class="flex items-center justify-between mb-1">
              <span class="text-xs font-extrabold uppercase tracking-wider text-emerald-800">${escapeHtml(t('lessons.expectedOutputLabel'))}</span>
              ${card.output.includes('[[') ? `<span class="text-xs font-semibold text-amber-800 bg-sol-soft px-2 py-0.5 rounded-md">${escapeHtml(t('lessons.typedBadge'))}</span>` : ''}
            </div>
            <pre>${formatOutput(card.output)}</pre>
          </div>
        `
            : ''
        }

        ${renderItemsPills(card.items)}

        ${card.tip ? `<div class="tip-box mt-auto"><span aria-hidden="true">💡</span><span>${escapeHtml(card.tip)}</span></div>` : ''}

        ${actionBtnHtml ? `<div class="pt-1 mt-auto">${actionBtnHtml}</div>` : ''}
      </article>
    `;
  }

  function renderLessonNav(lesson) {
    const host = document.getElementById('lesson-nav');
    if (!host) return;
    const lessons = getLocalizedLessons();
    const idx = lessons.findIndex((l) => l.id === lesson.id);
    const prev = lessons[idx - 1];
    const next = lessons[idx + 1];

    host.innerHTML = `
      <div>
        ${
          prev
            ? `<button type="button" data-select-lesson="${prev.id}" class="btn-soft">
                ← ${escapeHtml(t('lessons.lessonLabel', { n: prev.number }))}: ${escapeHtml(prev.title)}
              </button>`
            : ''
        }
      </div>
      <div class="flex flex-wrap gap-3">
        <button type="button" data-go-tab="glossario" data-go-glossary-track="${escapeHtml(currentTrackId)}" class="btn-soft">${escapeHtml(t('lessons.viewGlossaryBtn'))}</button>
        ${
          next
            ? `<button type="button" data-select-lesson="${next.id}" class="btn-primary">
                ${escapeHtml(t('lessons.nextLessonBtn', { n: next.number, title: next.title }))}
              </button>`
            : `<button type="button" data-go-tab="playground" class="btn-primary">
                ${escapeHtml(t('lessons.openFreePlaygroundBtn'))}
              </button>`
        }
      </div>
    `;
  }

  function renderLessons() {
    const trackObj = getCurrentTrackMeta();
    renderTrackDetailHeader(trackObj);
    const lesson = getCurrentLesson();
    if (!lesson) return;
    renderTrackProgress();
    renderLessonPicker();
    renderLessonHero(lesson);

    const cardsHost = document.getElementById('lesson-cards');
    if (cardsHost) {
      cardsHost.innerHTML = lesson.cards.map(renderCard).join('');
      if (TPT.inlineGlossary && typeof TPT.inlineGlossary.enhanceLessonCards === 'function') {
        TPT.inlineGlossary.enhanceLessonCards(cardsHost, {
          lang: currentLang(),
          glossary: getLocalizedGlossary(),
          t,
        });
      }
    }
    renderLessonCompleteBar(lesson);
    renderLessonNav(lesson);
  }

  /* =========================================================
     3. GLOSSÁRIO DE PALAVRAS
     ========================================================= */
  function getTrackLabel(trackKey) {
    const key = TRACK_LABEL_KEYS[trackKey] || TRACK_LABEL_KEYS.general;
    const translated = t(key);
    return translated && translated !== key ? translated : trackKey;
  }

  function syncGlossaryHash() {
    if (currentTab !== 'glossario') return;
    const nextHash =
      currentGlossaryTrack !== 'all'
        ? `#glossario?track=${encodeURIComponent(currentGlossaryTrack)}`
        : '#glossario';
    history.replaceState(null, '', nextHash);
  }

  function renderGlossaryTrackFilters(localizedGlossary) {
    const host = document.getElementById('glossary-track-filters');
    if (!host) return;
    clearNode(host);

    const gf = TPT.glossaryFilter;
    const order = gf ? gf.TRACK_ORDER : ['all', 'logic', 'python', 'html_css', 'general'];
    const counts = gf ? gf.countTermsByTrack(localizedGlossary) : { all: localizedGlossary.length };

    const frag = document.createDocumentFragment();
    order.forEach((trackKey) => {
      const active = trackKey === currentGlossaryTrack;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.setAttribute('data-glossary-track', trackKey);
      btn.setAttribute('aria-pressed', active ? 'true' : 'false');
      btn.className = 'glossary-track-chip';
      btn.textContent = `${getTrackLabel(trackKey)} (${counts[trackKey] || 0})`;
      frag.appendChild(btn);
    });
    host.appendChild(frag);
  }

  function getCategories() {
    const set = new Set(['all']);
    GLOSSARY.forEach((item) => {
      if (item.category) set.add(item.category);
    });
    return [...set];
  }

  function getCategoryLabel(catKey) {
    const translated = t(`glossary.categories.${catKey}`);
    return translated && translated !== `glossary.categories.${catKey}` ? translated : catKey;
  }

  function renderGlossaryFilters() {
    const host = document.getElementById('glossary-filters');
    if (!host) return;
    host.innerHTML = getCategories()
      .map((cat) => {
        const active = cat === currentGlossaryCat;
        return `
          <button type="button" data-glossary-cat="${escapeHtml(cat)}" aria-pressed="${active ? 'true' : 'false'}"
            class="px-4 py-2 rounded-xl font-bold text-sm transition border ${
              active
                ? 'bg-navy text-white border-navy shadow-soft'
                : 'bg-white text-navy/75 border-navy/10 hover:bg-creme-200'
            }">
            ${escapeHtml(getCategoryLabel(cat))}
          </button>
        `;
      })
      .join('');
  }

  function renderGlossary() {
    const localizedGlossary = getLocalizedGlossary();
    renderGlossaryTrackFilters(localizedGlossary);
    renderGlossaryFilters();

    const grid = document.getElementById('glossary-grid');
    const empty = document.getElementById('glossary-empty');
    const crossFallback = document.getElementById('glossary-cross-fallback');
    const crossMsg = document.getElementById('glossary-cross-msg');
    const crossBtn = document.getElementById('glossary-cross-btn');
    const count = document.getElementById('glossary-count');
    if (!grid) return;

    const gf = TPT.glossaryFilter;
    const filterResult = gf.filterGlossary(localizedGlossary, {
      track: currentGlossaryTrack,
      category: currentGlossaryCat,
      query: glossaryQuery,
      getHaystack: (item) => {
        const tracks = gf.normalizeItemTracks(item).map(getTrackLabel).join(' ');
        return [
          item.term,
          item.displayTerm,
          item.category,
          getCategoryLabel(item.category),
          tracks,
          item.simple,
          item.example,
          item.tr && item.tr.es,
          item.tr && item.tr.en,
          item.tr && item.tr.fr,
        ]
          .filter(Boolean)
          .join(' ');
      },
    });
    const filtered = filterResult.items;

    if (count) {
      count.textContent =
        filtered.length === localizedGlossary.length
          ? t('glossary.countAll', { total: localizedGlossary.length })
          : t('glossary.countFiltered', { found: filtered.length, total: localizedGlossary.length });
    }

    if (!filtered.length) {
      grid.innerHTML = '';
      if (empty) empty.classList.remove('hidden');
      if (crossFallback) {
        if (filterResult.crossTrackCount > 0) {
          crossFallback.hidden = false;
          if (crossMsg) {
            crossMsg.textContent = t('glossary.crossTrackMessage', {
              track: getTrackLabel(currentGlossaryTrack),
            });
          }
          if (crossBtn) {
            crossBtn.textContent = t('glossary.crossTrackAction', {
              count: filterResult.crossTrackCount,
            });
          }
        } else {
          crossFallback.hidden = true;
        }
      }
      return;
    }
    if (empty) empty.classList.add('hidden');
    if (crossFallback) crossFallback.hidden = true;

    grid.innerHTML = filtered
      .map((item) => {
        const encoded = item.example ? encodeURIComponent(item.example) : '';
        const encodedTitle = encodeURIComponent(item.displayTerm || item.term);
        const trackBadges = gf
          .normalizeItemTracks(item)
          .map((tk) => `<span class="glossary-track-badge">${escapeHtml(getTrackLabel(tk))}</span>`)
          .join('');
        return `
          <article class="rounded-3xl bg-white border border-navy/10 p-6 shadow-soft flex flex-col gap-3.5 fade-in">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div class="flex flex-wrap items-center gap-1.5">
                <span class="badge bg-ceu-soft text-sky-950">${escapeHtml(getCategoryLabel(item.category))}</span>
                ${trackBadges}
              </div>
              <span class="text-xs font-bold text-navy/45">${escapeHtml(t('glossary.lessonTag', { n: item.lesson || 1 }))}</span>
            </div>
            <h3 class="font-mono font-extrabold text-xl text-navy flex items-center gap-2">
              <span aria-hidden="true">${item.emoji || '📌'}</span>
              <span>${escapeHtml(item.displayTerm || item.term)}</span>
            </h3>
            <p class="text-navy/80 text-base leading-relaxed">${escapeHtml(item.simple)}</p>

            ${
              item.tr
                ? `
              <div class="flex flex-wrap gap-1.5 text-xs font-semibold text-navy/70">
                ${item.tr.es ? `<span class="bg-creme px-2.5 py-1 rounded-lg border border-navy/5">🇪🇸 ${escapeHtml(item.tr.es)}</span>` : ''}
                ${item.tr.en ? `<span class="bg-creme px-2.5 py-1 rounded-lg border border-navy/5">🇬🇧 ${escapeHtml(item.tr.en)}</span>` : ''}
                ${item.tr.fr ? `<span class="bg-creme px-2.5 py-1 rounded-lg border border-navy/5">🇫🇷 ${escapeHtml(item.tr.fr)}</span>` : ''}
              </div>
            `
                : ''
            }

            ${item.example ? renderCodeBlock(item.example) : ''}
            ${
              item.output
                ? `<div class="output-box"><span class="text-xs font-extrabold uppercase tracking-wider text-emerald-800 block mb-0.5">${escapeHtml(t('glossary.outputLabel'))}</span><pre>${escapeHtml(item.output)}</pre></div>`
                : ''
            }
            ${
              item.example
                ? `
              <button type="button" class="btn-soft mt-auto text-sm"
                data-try-code="${encoded}" data-try-title="${encodedTitle}">
                ${escapeHtml(t('glossary.tryBtn'))}
              </button>
            `
                : ''
            }
          </article>
        `;
      })
      .join('');
  }

  /* =========================================================
     4. EVENTOS E INICIALIZAÇÃO
     ========================================================= */
  function bindEvents() {
    // Abas
    document.querySelectorAll('[role="tab"][data-tab]').forEach((btn) => {
      btn.addEventListener('click', () => switchTab(btn.getAttribute('data-tab')));
    });

    // Delegação de cliques (cards, copiar, trocar aula, filtros)
    document.addEventListener('click', (e) => {
      const tryBtn = e.target.closest('[data-try-code]');
      if (tryBtn) {
        let code = decodeURIComponent(tryBtn.getAttribute('data-try-code') || '');
        const titleKey = tryBtn.getAttribute('data-try-title-key');
        const title = titleKey
          ? t(titleKey)
          : decodeURIComponent(tryBtn.getAttribute('data-try-title') || t('lessons.defaultExampleTitle'));
        if (tryBtn.id === 'home-preview-run-btn') {
          code = `nome = input(${JSON.stringify(t('home.hero.previewCodePrompt'))})\nprint(${JSON.stringify(t('home.hero.previewCodeGreeting'))}, nome)`;
        }
        const cardId = tryBtn.getAttribute('data-card-id') || null;
        openInPlayground(code, title, cardId);
        return;
      }

      const copyBtn = e.target.closest('[data-copy-code]');
      if (copyBtn) {
        const code = decodeURIComponent(copyBtn.getAttribute('data-copy-code') || '');
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(code).then(() => showToast(t('lessons.copiedToast')));
        }
        return;
      }

      const openTrackBtn = e.target.closest('[data-open-track]');
      if (openTrackBtn) {
        if (TPT.inlineGlossary && typeof TPT.inlineGlossary.closePopover === 'function') {
          TPT.inlineGlossary.closePopover({ restoreFocus: false });
        }
        const trackId = openTrackBtn.getAttribute('data-open-track');
        if (trackId && getTrackBaseLessons(trackId).length > 0) {
          currentTrackId = trackId;
          lessonsViewMode = 'track';
          if (!currentLessonByTrack[trackId]) {
            currentLessonByTrack[trackId] = getTrackBaseLessons(trackId)[0].id;
          }
          renderAulasView();
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }
        return;
      }

      const backHubBtn = e.target.closest('[data-back-to-hub]');
      if (backHubBtn) {
        if (TPT.inlineGlossary && typeof TPT.inlineGlossary.closePopover === 'function') {
          TPT.inlineGlossary.closePopover({ restoreFocus: false });
        }
        lessonsViewMode = 'hub';
        renderAulasView();
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }

      const tryWebBtn = e.target.closest('[data-try-web-card]');
      if (tryWebBtn) {
        const cardId = tryWebBtn.getAttribute('data-try-web-card');
        const found = findCardInTrackById(cardId);
        if (found && found.webCode) {
          completedCards.add(cardId);
          saveCompleted();
          renderLessons();
          switchTab('playground');
          if (TPT.playground && typeof TPT.playground.openWebCode === 'function') {
            TPT.playground.openWebCode(found.webCode.html, found.webCode.css, found.title);
          }
        }
        return;
      }

      const lessonBtn = e.target.closest('[data-select-lesson]');
      if (lessonBtn) {
        if (TPT.inlineGlossary && typeof TPT.inlineGlossary.closePopover === 'function') {
          TPT.inlineGlossary.closePopover({ restoreFocus: false });
        }
        const targetId = lessonBtn.getAttribute('data-select-lesson');
        currentLessonByTrack[currentTrackId] = targetId;
        if (currentTrackId === 'python') {
          currentLessonId = targetId;
          try {
            localStorage.setItem(STORAGE_LESSON_KEY, currentLessonId);
          } catch (_) {}
        }
        renderLessons();
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }

      const toggleCompleteBtn = e.target.closest('[data-toggle-lesson-complete]');
      if (toggleCompleteBtn) {
        const lessonId = toggleCompleteBtn.getAttribute('data-toggle-lesson-complete');
        if (lessonId && TPT.progress && typeof TPT.progress.toggleLessonCompleted === 'function') {
          const res = TPT.progress.toggleLessonCompleted(lessonId, currentTrackId);
          renderLessons();
          const stats = getTrackProgressStats(currentTrackId);
          if (res.completed) {
            showToast(stats.isComplete ? t('progress.trackCompleteToast') : t('progress.markedDoneToast'));
            if (res.changed && TPT.telemetry && typeof TPT.telemetry.trackEvent === 'function') {
              TPT.telemetry.trackEvent('lesson_completed', {
                track: currentTrackId,
                lesson_id: lessonId,
                lang: currentLang(),
              });
            }
          } else {
            showToast(t('progress.markedUndoneToast'));
          }
        }
        return;
      }

      const quizCheckBtn = e.target.closest('[data-quiz-check]');
      if (quizCheckBtn) {
        const cardId = quizCheckBtn.getAttribute('data-quiz-check');
        const found = findCardInTrackById(cardId);
        if (!found || !found.quiz) return;
        const st = getQuizState(cardId);
        if (!st.selectedOption) {
          st.feedback = 'empty';
        } else if (st.selectedOption === found.quiz.answer) {
          st.feedback = 'correct';
          showToast(t('lessons.quizCorrect'));
        } else {
          st.feedback = 'wrong';
        }
        renderLessons();
        return;
      }

      const quizRetryBtn = e.target.closest('[data-quiz-retry]');
      if (quizRetryBtn) {
        const cardId = quizRetryBtn.getAttribute('data-quiz-retry');
        const st = getQuizState(cardId);
        st.selectedOption = null;
        st.feedback = null;
        renderLessons();
        return;
      }

      const openCertBtn = e.target.closest('[data-open-certificate]');
      if (openCertBtn) {
        const track = openCertBtn.getAttribute('data-open-certificate') || currentTrackId || 'python';
        const stats = getTrackProgressStats(track);
        if (!stats.isComplete) {
          showToast(t('progress.certLockedHint'));
          return;
        }
        if (TPT.certificate && typeof TPT.certificate.openModal === 'function') {
          TPT.certificate.openModal(track);
        }
        return;
      }

      const trackBtn = e.target.closest('[data-glossary-track]');
      if (trackBtn) {
        const gf = TPT.glossaryFilter;
        const raw = trackBtn.getAttribute('data-glossary-track') || 'all';
        currentGlossaryTrack = gf ? gf.parseTrackParam(raw) : 'all';
        syncGlossaryHash();
        renderGlossary();
        return;
      }

      const resetTrackBtn = e.target.closest('[data-glossary-reset-track]');
      if (resetTrackBtn) {
        currentGlossaryTrack = 'all';
        currentGlossaryCat = 'all';
        syncGlossaryHash();
        renderGlossary();
        return;
      }

      const catBtn = e.target.closest('[data-glossary-cat]');
      if (catBtn) {
        currentGlossaryCat = catBtn.getAttribute('data-glossary-cat') || 'all';
        renderGlossary();
        return;
      }

      const goTabBtn = e.target.closest('[data-go-tab]');
      if (goTabBtn) {
        const presetTrack = goTabBtn.getAttribute('data-go-glossary-track');
        if (presetTrack && TPT.glossaryFilter) {
          currentGlossaryTrack = TPT.glossaryFilter.parseTrackParam(presetTrack);
        }
        switchTab(goTabBtn.getAttribute('data-go-tab'));
        return;
      }

      const mcHintBtn = e.target.closest('[data-mc-hint]');
      if (mcHintBtn) {
        const cardId = mcHintBtn.getAttribute('data-mc-hint');
        const foundCard = findCardInTrackById(cardId);
        const total = foundCard && foundCard.miniChallenge && Array.isArray(foundCard.miniChallenge.hints)
          ? foundCard.miniChallenge.hints.length
          : 0;
        const st = getChallengeState(cardId);
        if (st.hintsRevealed < total) {
          st.hintsRevealed += 1;
          renderLessons();
        }
        return;
      }

      const mcCheckBtn = e.target.closest('[data-mc-check]');
      if (mcCheckBtn) {
        const cardId = mcCheckBtn.getAttribute('data-mc-check');
        const foundCard = findCardInTrackById(cardId);
        const mc = foundCard && foundCard.miniChallenge;
        if (!mc) return;
        const st = getChallengeState(cardId);
        if (!st.selectedOption) {
          st.feedback = 'empty';
        } else if (st.selectedOption === mc.answer) {
          st.feedback = 'correct';
          if (TPT.progress && typeof TPT.progress.setChallengeCompleted === 'function') {
            TPT.progress.setChallengeCompleted(cardId, true, currentTrackId);
          }
          showToast(t('lessons.miniChallengeCorrect'));
        } else {
          st.feedback = 'wrong';
        }
        renderLessons();
        return;
      }

      const mcRetryBtn = e.target.closest('[data-mc-retry]');
      if (mcRetryBtn) {
        const cardId = mcRetryBtn.getAttribute('data-mc-retry');
        const st = getChallengeState(cardId);
        st.selectedOption = null;
        st.hintsRevealed = 0;
        st.feedback = null;
        renderLessons();
      }
    });

    // Seleção de alternativa nos mini-desafios
    document.addEventListener('change', (e) => {
      const optInput = e.target.closest('input[data-mc-option]');
      if (!optInput) return;
      const cardId = optInput.getAttribute('data-mc-option');
      if (!cardId) return;
      const st = getChallengeState(cardId);
      st.selectedOption = optInput.value || null;
      if (st.feedback === 'empty') {
        st.feedback = null;
        renderLessons();
        const restored = document.querySelector(`input[name="mc-${cardId}"][value="${optInput.value}"]`);
        if (restored) restored.focus({ preventScroll: true });
      }
    });

    // Seleção de alternativa nos quizzes de Lógica
    document.addEventListener('change', (e) => {
      const optInput = e.target.closest('input[data-quiz-option]');
      if (!optInput) return;
      const cardId = optInput.getAttribute('data-quiz-option');
      if (!cardId) return;
      const st = getQuizState(cardId);
      st.selectedOption = optInput.value || null;
      if (st.feedback === 'empty') {
        st.feedback = null;
        renderLessons();
        const restored = document.querySelector(`input[name="quiz-${cardId}"][value="${optInput.value}"]`);
        if (restored) restored.focus({ preventScroll: true });
      }
    });

    // Busca no glossário com debounce leve de 120ms
    const searchInput = document.getElementById('glossary-search');
    if (searchInput) {
      const applySearch = (immediate) => {
        glossaryQuery = searchInput.value || '';
        if (glossarySearchTimer) clearTimeout(glossarySearchTimer);
        if (immediate) {
          glossarySearchTimer = null;
          renderGlossary();
          return;
        }
        glossarySearchTimer = setTimeout(() => {
          glossarySearchTimer = null;
          renderGlossary();
        }, 120);
      };
      searchInput.addEventListener('input', () => applySearch(false));
      searchInput.addEventListener('search', () => applySearch(true));
    }

    // Hash da URL (#inicio, #aulas, #glossario?track=..., #playground, #melhorias)
    function applyRouteFromLocation(skipHash) {
      const gf = TPT.glossaryFilter;
      const tab = gf ? gf.parseHashTab(location.hash) : (location.hash || '').replace('#', '');
      const targetTab = VALID_TABS.includes(tab) ? tab : 'inicio';
      if (gf && (targetTab === 'glossario' || !tab)) {
        const urlTrack = gf.extractTrackFromLocation(location.hash, location.search);
        if (urlTrack !== 'all' || targetTab === 'glossario') {
          currentGlossaryTrack = urlTrack;
        }
      }
      switchTab(targetTab, { skipHash: Boolean(skipHash), keepScroll: Boolean(skipHash) });
    }

    window.addEventListener('hashchange', () => {
      applyRouteFromLocation(true);
    });
    return applyRouteFromLocation;
  }

  function init() {
    if (TPT.i18n) {
      TPT.i18n.init();
      TPT.i18n.onChange(() => {
        renderAulasView();
        renderGlossary();
        if (TPT.inlineGlossary && typeof TPT.inlineGlossary.refreshIfOpen === 'function') {
          TPT.inlineGlossary.refreshIfOpen();
        }
      });
    }
    if (TPT.theme) TPT.theme.init();
    if (TPT.auth) TPT.auth.init();
    if (TPT.progress) {
      if (typeof TPT.progress.onChange === 'function') {
        TPT.progress.onChange((evt) => {
          if (evt && evt.type === 'sync') {
            loadCompletedCards();
            renderAulasView();
          }
        });
      }
      if (typeof TPT.progress.initCloudSync === 'function') {
        TPT.progress.initCloudSync();
      }
    }
    if (TPT.playground) TPT.playground.init();
    if (TPT.certificate) TPT.certificate.init();
    if (TPT.issues) TPT.issues.init(showToast);
    if (TPT.legal) TPT.legal.init();
    if (TPT.inlineGlossary && typeof TPT.inlineGlossary.init === 'function') {
      TPT.inlineGlossary.init({
        getLang: currentLang,
        getLocalizedGlossary,
        t,
        onOpenInGlossary(termLabel) {
          currentGlossaryTrack = 'all';
          currentGlossaryCat = 'all';
          const searchEl = document.getElementById('glossary-search');
          glossaryQuery = termLabel || '';
          if (searchEl) searchEl.value = glossaryQuery;
          switchTab('glossario');
          renderGlossary();
        },
      });
    }
    renderAulasView();
    const applyRouteFromLocation = bindEvents();
    applyRouteFromLocation(true);
    renderGlossary();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
