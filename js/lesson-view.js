/* =========================================================
   Tecnologia para Todos — Visualização de Aulas e Cards
   ---------------------------------------------------------
   • Renderiza banner de progresso da trilha, seletor de aulas,
     hero, cards (conceito, desafio, mini-desafio, quiz, projeto,
     resumo), barra de conclusão e navegação entre aulas.
   ========================================================= */
(function () {
  'use strict';

  const TPT = (window.TPT = window.TPT || {});

  function renderTrackProgress() {
    const {
      state,
      t,
      clearNode,
      getCurrentTrackMeta,
      getTrackProgressStats,
      getChallengeProgressStats,
      getNextIncompleteLessonObj,
      getCurrentLesson,
      createProgressBarEl,
    } = TPT.appState;

    const host = document.getElementById('track-progress-banner');
    if (!host) return;
    clearNode(host);

    const trackObj = getCurrentTrackMeta();
    const stats = getTrackProgressStats(state.currentTrackId);
    const challengeStats = getChallengeProgressStats(state.currentTrackId);
    const nextLesson = getNextIncompleteLessonObj(state.currentTrackId);
    const currentLesson = getCurrentLesson();

    const card = document.createElement('div');
    card.className = 'track-progress-card';

    const main = document.createElement('div');
    main.className = 'track-progress-main';

    const head = document.createElement('div');
    head.className = 'track-progress-head';

    const titleEl = document.createElement('span');
    titleEl.className = 'track-progress-title';
    titleEl.textContent = t('progress.trackTitle', { track: trackObj.title || state.currentTrackId });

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
    certBtn.setAttribute('data-open-certificate', state.currentTrackId);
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
    const { state, t, clearNode, getTrackProgressStats } = TPT.appState;
    const host = document.getElementById('lesson-complete-bar');
    if (!host || !lesson) return;
    clearNode(host);

    const isDone = Boolean(
      TPT.progress &&
        typeof TPT.progress.isLessonCompleted === 'function' &&
        TPT.progress.isLessonCompleted(lesson.id, state.currentTrackId)
    );
    const stats = getTrackProgressStats(state.currentTrackId);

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
      certInlineBtn.setAttribute('data-open-certificate', state.currentTrackId);
      certInlineBtn.className = 'btn-cert-unlocked';
      certInlineBtn.textContent = t('progress.certUnlockedBtn');
      actions.appendChild(certInlineBtn);
    }

    card.appendChild(info);
    card.appendChild(actions);
    host.appendChild(card);
  }

  function renderLessonPicker() {
    const {
      state,
      t,
      clearNode,
      getNextIncompleteLessonObj,
      getCurrentLesson,
      getLocalizedLessons,
    } = TPT.appState;

    const host = document.getElementById('lesson-picker');
    if (!host) return;
    clearNode(host);

    const nextLesson = getNextIncompleteLessonObj(state.currentTrackId);
    const current = getCurrentLesson();
    const activeLessonId = current ? current.id : '';
    const frag = document.createDocumentFragment();
    getLocalizedLessons().forEach((lesson) => {
      const active = lesson.id === activeLessonId;
      const done = Boolean(
        TPT.progress &&
          typeof TPT.progress.isLessonCompleted === 'function' &&
          TPT.progress.isLessonCompleted(lesson.id, state.currentTrackId)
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
    const { state, COLOR_MAP, t, getCurrentTrackMeta } = TPT.appState;
    const { escapeHtml } = TPT.syntax;
    const host = document.getElementById('lesson-hero');
    if (!host || !lesson) return;

    const trackObj = getCurrentTrackMeta();
    const testableCards = lesson.cards.filter((c) => c.code || c.playground || c.webCode);
    const doneCount = testableCards.filter((c) => state.completedCards.has(c.id)).length;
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
              ${escapeHtml(t('lessons.heroEyebrow', { n: lesson.number, track: trackObj.title || state.currentTrackId }))}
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
    const { escapeHtml } = TPT.syntax;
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
    const { state, t, getChallengeState, renderCodeBlock } = TPT.appState;
    const { escapeHtml } = TPT.syntax;
    const mc = card && card.miniChallenge;
    if (!mc) return '';

    const safeId = escapeHtml(card.id);
    const challengeState = getChallengeState(card.id);
    const isPersistedDone = Boolean(
      TPT.progress &&
        typeof TPT.progress.isChallengeCompleted === 'function' &&
        TPT.progress.isChallengeCompleted(card.id, state.currentTrackId)
    );
    const hints = Array.isArray(mc.hints) ? mc.hints : [];
    const totalHints = hints.length;
    const hintsRevealed = Math.min(challengeState.hintsRevealed, totalHints);
    const hasHintsLeft = hintsRevealed < totalHints;
    const showRetry =
      challengeState.feedback === 'wrong' || challengeState.feedback === 'correct' || isPersistedDone;

    const optionsHtml = (mc.options || [])
      .map((opt) => {
        const optId = escapeHtml(opt.id);
        const checkedAttr = challengeState.selectedOption === opt.id ? ' checked' : '';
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
    if (challengeState.feedback === 'empty') {
      feedbackHtml = `
        <div class="mini-challenge-feedback is-info" role="status">
          ${escapeHtml(t('lessons.miniChallengeSelectFirst'))}
        </div>
      `;
    } else if (challengeState.feedback === 'wrong') {
      feedbackHtml = `
        <div class="mini-challenge-feedback is-wrong" role="status">
          ${escapeHtml(t('lessons.miniChallengeWrong'))}
        </div>
      `;
    } else if (challengeState.feedback === 'correct') {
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
    const { t } = TPT.appState;
    const { escapeHtml } = TPT.syntax;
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
    const {
      state,
      COLOR_MAP,
      t,
      getQuizState,
      formatOutput,
      renderCodeBlock,
    } = TPT.appState;
    const { escapeHtml } = TPT.syntax;

    const color = COLOR_MAP[card.color] || COLOR_MAP.sol;
    const codeForPlayground = card.playground || card.code || '';
    const encodedPlay = encodeURIComponent(codeForPlayground);
    const encodedTitle = encodeURIComponent(card.title);
    const isDone = state.completedCards.has(card.id);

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
    const { state, t, getLocalizedLessons } = TPT.appState;
    const { escapeHtml } = TPT.syntax;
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
        <button type="button" data-go-tab="glossario" data-go-glossary-track="${escapeHtml(state.currentTrackId)}" class="btn-soft">${escapeHtml(t('lessons.viewGlossaryBtn'))}</button>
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
    const {
      t,
      currentLang,
      getCurrentTrackMeta,
      getCurrentLesson,
      getLocalizedGlossary,
    } = TPT.appState;

    const trackObj = getCurrentTrackMeta();
    if (TPT.hubView && typeof TPT.hubView.renderTrackDetailHeader === 'function') {
      TPT.hubView.renderTrackDetailHeader(trackObj);
    }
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

  TPT.lessonView = {
    renderTrackProgress,
    renderLessonCompleteBar,
    renderLessonPicker,
    renderLessonHero,
    renderItemsPills,
    renderMiniChallenge,
    renderPlaygroundActionBtn,
    renderCard,
    renderLessonNav,
    renderLessons,
  };
})();
