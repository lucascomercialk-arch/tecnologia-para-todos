/* =========================================================
   Tecnologia para Todos — Filtro Inteligente do Glossário
   ---------------------------------------------------------
   • Normalização sem acentos, contagem dinâmica por matéria,
     validação estrita de ?track= via allowlist fechada e
     busca cruzada ("não encontrado nesta matéria, ver em Todos").
   • Zero innerHTML (100% puro / Anti-XSS).
   ========================================================= */
(function (root) {
  'use strict';

  const TPT = (root.TPT = root.TPT || {});

  const ITEM_TRACK_KEYS = ['logic', 'python', 'html_css', 'general'];
  const ALLOWED_ITEM_TRACKS = new Set(ITEM_TRACK_KEYS);
  const TRACK_ORDER = ['all', 'logic', 'python', 'html_css', 'general'];
  const ALLOWED_TRACKS = new Set(TRACK_ORDER);

  function normalizeText(str) {
    return String(str || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '');
  }

  function normalizeItemTracks(item) {
    const rawTracks = item && Array.isArray(item.tracks) ? item.tracks : null;
    if (!rawTracks) return ['general'];

    const out = [];
    const seen = new Set();
    for (let i = 0; i < rawTracks.length; i += 1) {
      const val = typeof rawTracks[i] === 'string' ? rawTracks[i].trim().toLowerCase() : '';
      if (!ALLOWED_ITEM_TRACKS.has(val) || seen.has(val)) continue;
      seen.add(val);
      out.push(val);
    }
    return out.length > 0 ? out : ['general'];
  }

  function parseTrackParam(raw) {
    if (typeof raw !== 'string') return 'all';
    const cleaned = raw.trim().toLowerCase();
    return ALLOWED_TRACKS.has(cleaned) ? cleaned : 'all';
  }

  function extractTrackFromLocation(hash, search) {
    const hashStr = String(hash || '');
    const qIdx = hashStr.indexOf('?');
    if (qIdx !== -1) {
      try {
        const params = new URLSearchParams(hashStr.slice(qIdx + 1));
        if (params.has('track')) return parseTrackParam(params.get('track'));
      } catch (_) {}
    }
    const searchStr = String(search || '');
    if (searchStr) {
      try {
        const params = new URLSearchParams(searchStr.startsWith('?') ? searchStr.slice(1) : searchStr);
        if (params.has('track')) return parseTrackParam(params.get('track'));
      } catch (_) {}
    }
    return 'all';
  }

  function parseHashTab(hash) {
    const clean = String(hash || '').replace(/^#/, '');
    const qIdx = clean.indexOf('?');
    return (qIdx === -1 ? clean : clean.slice(0, qIdx)).trim().toLowerCase();
  }

  function countTermsByTrack(items) {
    const list = Array.isArray(items) ? items : [];
    const counts = {
      all: list.length,
      logic: 0,
      python: 0,
      html_css: 0,
      general: 0,
    };

    for (let i = 0; i < list.length; i += 1) {
      const tracks = normalizeItemTracks(list[i]);
      for (let j = 0; j < tracks.length; j += 1) {
        counts[tracks[j]] += 1;
      }
    }
    return counts;
  }

  function buildDefaultHaystack(item) {
    if (!item || typeof item !== 'object') return '';
    return [
      item.term,
      item.displayTerm,
      item.category,
      item.simple,
      item.example,
      item.tr && item.tr.es,
      item.tr && item.tr.en,
      item.tr && item.tr.fr,
    ]
      .filter(Boolean)
      .join(' ');
  }

  function filterGlossary(items, options) {
    const list = Array.isArray(items) ? items : [];
    const opts = options || {};
    const track = parseTrackParam(opts.track || 'all');
    const category = typeof opts.category === 'string' && opts.category ? opts.category : 'all';
    const q = normalizeText(opts.query || '').trim();
    const getHaystack = typeof opts.getHaystack === 'function' ? opts.getHaystack : buildDefaultHaystack;

    const matchesQuery = (item) => {
      if (!q) return true;
      return normalizeText(getHaystack(item)).includes(q);
    };

    const filtered = list.filter((item) => {
      if (track !== 'all' && !normalizeItemTracks(item).includes(track)) return false;
      if (category !== 'all' && item.category !== category) return false;
      return matchesQuery(item);
    });

    let crossTrackCount = 0;
    if (filtered.length === 0 && q && (track !== 'all' || category !== 'all')) {
      for (let i = 0; i < list.length; i += 1) {
        if (matchesQuery(list[i])) crossTrackCount += 1;
      }
    }

    return {
      track,
      category,
      query: q,
      items: filtered,
      crossTrackCount,
    };
  }

  TPT.glossaryFilter = {
    ITEM_TRACK_KEYS,
    TRACK_ORDER,
    ALLOWED_TRACKS,
    normalizeText,
    normalizeItemTracks,
    parseTrackParam,
    extractTrackFromLocation,
    parseHashTab,
    countTermsByTrack,
    filterGlossary,
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = TPT.glossaryFilter;
  }
})(typeof window !== 'undefined' ? window : globalThis);
