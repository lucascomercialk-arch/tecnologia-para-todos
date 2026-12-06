/* =========================================================
   Tecnologia para Todos — Glossário de Palavras
   ---------------------------------------------------------
   • Renderiza filtros por trilha, categoria e busca textual.
   • Sincroniza hash de trilha do glossário e fallback entre trilhas.
   ========================================================= */
(function () {
  'use strict';

  const TPT = (window.TPT = window.TPT || {});

  function getTrackLabel(trackKey) {
    const { TRACK_LABEL_KEYS, t } = TPT.appState;
    const key = TRACK_LABEL_KEYS[trackKey] || TRACK_LABEL_KEYS.general;
    const translated = t(key);
    return translated && translated !== key ? translated : trackKey;
  }

  function syncGlossaryHash() {
    const { state } = TPT.appState;
    if (state.currentTab !== 'glossario') return;
    const nextHash =
      state.currentGlossaryTrack !== 'all'
        ? `#glossario?track=${encodeURIComponent(state.currentGlossaryTrack)}`
        : '#glossario';
    history.replaceState(null, '', nextHash);
  }

  function renderGlossaryTrackFilters(localizedGlossary) {
    const { state, clearNode } = TPT.appState;
    const host = document.getElementById('glossary-track-filters');
    if (!host) return;
    clearNode(host);

    const gf = TPT.glossaryFilter;
    const order = gf ? gf.TRACK_ORDER : ['all', 'logic', 'python', 'html_css', 'general'];
    const counts = gf ? gf.countTermsByTrack(localizedGlossary) : { all: localizedGlossary.length };

    const frag = document.createDocumentFragment();
    order.forEach((trackKey) => {
      const active = trackKey === state.currentGlossaryTrack;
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
    const { GLOSSARY } = TPT.appState;
    const set = new Set(['all']);
    GLOSSARY.forEach((item) => {
      if (item.category) set.add(item.category);
    });
    return [...set];
  }

  function getCategoryLabel(catKey) {
    const { t } = TPT.appState;
    const translated = t(`glossary.categories.${catKey}`);
    return translated && translated !== `glossary.categories.${catKey}` ? translated : catKey;
  }

  function renderGlossaryFilters() {
    const { state } = TPT.appState;
    const { escapeHtml } = TPT.syntax;
    const host = document.getElementById('glossary-filters');
    if (!host) return;
    host.innerHTML = getCategories()
      .map((cat) => {
        const active = cat === state.currentGlossaryCat;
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
    const { state, t, getLocalizedGlossary, renderCodeBlock } = TPT.appState;
    const { escapeHtml } = TPT.syntax;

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
      track: state.currentGlossaryTrack,
      category: state.currentGlossaryCat,
      query: state.glossaryQuery,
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
              track: getTrackLabel(state.currentGlossaryTrack),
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

  TPT.glossaryView = {
    getTrackLabel,
    syncGlossaryHash,
    renderGlossaryTrackFilters,
    getCategories,
    getCategoryLabel,
    renderGlossaryFilters,
    renderGlossary,
  };
})();
