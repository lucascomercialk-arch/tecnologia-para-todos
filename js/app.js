/* =========================================================
   Tecnologia para Todos — Aplicação Principal (Orquestrador)
   ---------------------------------------------------------
   • Gerencia roteamento por abas/hash, delegação global de eventos
     e inicialização dos módulos (app-state, hub-view, lesson-view,
     glossary-view, playground, auth, progress, legal, etc.).
   ========================================================= */
(function () {
  'use strict';

  const TPT = (window.TPT = window.TPT || {});

  function renderAulasView() {
    const { state } = TPT.appState;
    const hubEl = document.getElementById('tracks-hub-view');
    const detailEl = document.getElementById('track-detail-view');
    const isHub = state.lessonsViewMode === 'hub';
    if (hubEl) hubEl.hidden = !isHub;
    if (detailEl) detailEl.hidden = isHub;
    if (isHub) {
      if (TPT.hubView) TPT.hubView.renderTracksHub();
    } else if (TPT.lessonView) {
      TPT.lessonView.renderLessons();
    }
  }

  function renderLessons() {
    if (TPT.lessonView) TPT.lessonView.renderLessons();
  }

  function renderGlossary() {
    if (TPT.glossaryView) TPT.glossaryView.renderGlossary();
  }

  function switchTab(tab, opts) {
    const { VALID_TABS, state, currentLang } = TPT.appState;
    const options = opts || {};
    const target = VALID_TABS.includes(tab) ? tab : 'inicio';
    state.currentTab = target;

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
        target === 'glossario' && state.currentGlossaryTrack !== 'all'
          ? `#glossario?track=${encodeURIComponent(state.currentGlossaryTrack)}`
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
    const { state, saveCompleted, showToast, t } = TPT.appState;
    if (cardId) {
      state.completedCards.add(cardId);
      saveCompleted();
      renderLessons();
    }
    switchTab('playground');
    if (TPT.playground) {
      TPT.playground.setCode(code, title);
    }
    showToast(t('lessons.loadedToast', { title }));
  }

  function bindEvents() {
    const {
      STORAGE_LESSON_KEY,
      VALID_TABS,
      state,
      t,
      currentLang,
      getTrackBaseLessons,
      findCardInTrackById,
      getTrackProgressStats,
      getChallengeState,
      getQuizState,
      saveCompleted,
      showToast,
    } = TPT.appState;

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
          state.currentTrackId = trackId;
          state.lessonsViewMode = 'track';
          if (!state.currentLessonByTrack[trackId]) {
            state.currentLessonByTrack[trackId] = getTrackBaseLessons(trackId)[0].id;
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
        state.lessonsViewMode = 'hub';
        renderAulasView();
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }

      const tryWebBtn = e.target.closest('[data-try-web-card]');
      if (tryWebBtn) {
        const cardId = tryWebBtn.getAttribute('data-try-web-card');
        const found = findCardInTrackById(cardId);
        if (found && found.webCode) {
          state.completedCards.add(cardId);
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
        state.currentLessonByTrack[state.currentTrackId] = targetId;
        if (state.currentTrackId === 'python') {
          state.currentLessonId = targetId;
          try {
            localStorage.setItem(STORAGE_LESSON_KEY, state.currentLessonId);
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
          const res = TPT.progress.toggleLessonCompleted(lessonId, state.currentTrackId);
          renderLessons();
          const stats = getTrackProgressStats(state.currentTrackId);
          if (res.completed) {
            showToast(stats.isComplete ? t('progress.trackCompleteToast') : t('progress.markedDoneToast'));
            if (res.changed && TPT.telemetry && typeof TPT.telemetry.trackEvent === 'function') {
              TPT.telemetry.trackEvent('lesson_completed', {
                track: state.currentTrackId,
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
        const track = openCertBtn.getAttribute('data-open-certificate') || state.currentTrackId || 'python';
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
        state.currentGlossaryTrack = gf ? gf.parseTrackParam(raw) : 'all';
        if (TPT.glossaryView) TPT.glossaryView.syncGlossaryHash();
        renderGlossary();
        return;
      }

      const resetTrackBtn = e.target.closest('[data-glossary-reset-track]');
      if (resetTrackBtn) {
        state.currentGlossaryTrack = 'all';
        state.currentGlossaryCat = 'all';
        if (TPT.glossaryView) TPT.glossaryView.syncGlossaryHash();
        renderGlossary();
        return;
      }

      const catBtn = e.target.closest('[data-glossary-cat]');
      if (catBtn) {
        state.currentGlossaryCat = catBtn.getAttribute('data-glossary-cat') || 'all';
        renderGlossary();
        return;
      }

      const goTabBtn = e.target.closest('[data-go-tab]');
      if (goTabBtn) {
        const presetTrack = goTabBtn.getAttribute('data-go-glossary-track');
        if (presetTrack && TPT.glossaryFilter) {
          state.currentGlossaryTrack = TPT.glossaryFilter.parseTrackParam(presetTrack);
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
            TPT.progress.setChallengeCompleted(cardId, true, state.currentTrackId);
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
        state.glossaryQuery = searchInput.value || '';
        if (state.glossarySearchTimer) clearTimeout(state.glossarySearchTimer);
        if (immediate) {
          state.glossarySearchTimer = null;
          renderGlossary();
          return;
        }
        state.glossarySearchTimer = setTimeout(() => {
          state.glossarySearchTimer = null;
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
          state.currentGlossaryTrack = urlTrack;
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
    const {
      state,
      t,
      currentLang,
      getLocalizedGlossary,
      loadCompletedCards,
      showToast,
    } = TPT.appState;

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
          state.currentGlossaryTrack = 'all';
          state.currentGlossaryCat = 'all';
          const searchEl = document.getElementById('glossary-search');
          state.glossaryQuery = termLabel || '';
          if (searchEl) searchEl.value = state.glossaryQuery;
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

  TPT.app = {
    switchTab,
    openInPlayground,
    renderAulasView,
    renderLessons,
    renderGlossary,
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
