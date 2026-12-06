/* =========================================================
   Tecnologia para Todos — Hub de Trilhas (Visão Geral)
   ---------------------------------------------------------
   • Renderiza progresso geral entre trilhas e cards de módulos.
   • Atualiza o cabeçalho contextual ao entrar em uma trilha.
   ========================================================= */
(function () {
  'use strict';

  const TPT = (window.TPT = window.TPT || {});

  function renderTracksHub() {
    const appState = TPT.appState;
    const {
      t,
      clearNode,
      getLocalizedTracks,
      getTrackProgressStats,
      createProgressBarEl,
    } = appState;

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
        metaRow.className = 'mt-auto pt-2 flex items-center justify-between gap-2 text-xs font-bold text-navy/70';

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
    const { state, t, clearNode } = TPT.appState;
    const emojiEl = document.getElementById('track-detail-emoji');
    const subEl = document.getElementById('track-detail-subtitle');
    if (emojiEl && trackObj) emojiEl.textContent = trackObj.emoji || '📘';
    if (!subEl) return;
    clearNode(subEl);

    if (state.currentTrackId === 'logic') {
      subEl.textContent = t('lessons.logicHintSubtitle');
    } else if (state.currentTrackId === 'html_css') {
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

  TPT.hubView = {
    renderTracksHub,
    renderTrackDetailHeader,
  };
})();
