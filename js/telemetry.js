/* =========================================================
   Tecnologia para Todos — Telemetria Fire-and-Forget
   ---------------------------------------------------------
   • Envia eventos anônimos via navigator.sendBeacon (fallback
     fetch com keepalive: true) dentro de try/catch silencioso.
   • Falhas de rede ou backend offline são ignoradas sem impactar
     o aluno ou gerar erros no console.
   • Debounce no cliente evita disparos duplicados em cliques
     repetidos no mesmo alvo dentro de poucos segundos.
   • Nunca envia código-fonte, nomes pessoais ou metadados fora
     da allowlist do backend.
   ========================================================= */
(function (root) {
  'use strict';

  const TPT = (root.TPT = root.TPT || {});

  const PRODUCTION_API_BASE_URL = 'https://atlas-hub.tail16e072.ts.net:8443';
  const LOCAL_API_BASE_URL = 'http://localhost:3050';
  const MAX_META_BYTES = 512;

  const ALLOWED_EVENTS = [
    'tab_view',
    'lesson_completed',
    'playground_run',
    'certificate_issued',
  ];

  const DEFAULT_DEBOUNCE_MS = {
    tab_view: 5000,
    lesson_completed: 5000,
    playground_run: 1500,
    certificate_issued: 3000,
  };

  const ANON_ID_RE = /^usr_[a-f0-9]{8,16}$/;
  const TRACK_RE = /^[a-z][a-z0-9_-]{0,31}$/;
  const LESSON_RE = /^[a-z0-9_-]{1,32}$/;
  const ERROR_TYPE_RE = /^[A-Za-z][A-Za-z0-9_]{0,63}$/;
  const ALLOWED_TABS = new Set(['inicio', 'aulas', 'glossario', 'playground', 'melhorias']);
  const ALLOWED_LANGS = new Set(['pt', 'es', 'en']);

  const debounceMap = new Map();

  function getApiBaseUrl() {
    if (TPT.tasksApi && typeof TPT.tasksApi.API_BASE_URL === 'string' && TPT.tasksApi.API_BASE_URL) {
      return TPT.tasksApi.API_BASE_URL.replace(/\/+$/, '');
    }
    if (root && typeof root.TPT_API_BASE_URL === 'string' && root.TPT_API_BASE_URL) {
      return root.TPT_API_BASE_URL.replace(/\/+$/, '');
    }
    const isLocal =
      typeof location !== 'undefined' &&
      (location.hostname === 'localhost' ||
        location.hostname === '127.0.0.1' ||
        location.protocol === 'file:');
    return (isLocal ? LOCAL_API_BASE_URL : PRODUCTION_API_BASE_URL).replace(/\/+$/, '');
  }

  function getEndpointUrl() {
    return `${getApiBaseUrl()}/api/metrics`;
  }

  function utf8ByteLength(str) {
    if (typeof TextEncoder !== 'undefined') {
      return new TextEncoder().encode(str).length;
    }
    return unescape(encodeURIComponent(str)).length;
  }

  function sanitizeLang(rawLang) {
    if (typeof rawLang !== 'string') return null;
    const cleaned = rawLang.trim().toLowerCase();
    return ALLOWED_LANGS.has(cleaned) ? cleaned : null;
  }

  function sanitizeMeta(eventType, rawMeta) {
    if (!ALLOWED_EVENTS.includes(eventType)) return null;
    const src = rawMeta && typeof rawMeta === 'object' && !Array.isArray(rawMeta) ? rawMeta : {};
    const out = {};

    if (eventType === 'tab_view') {
      const tab = typeof src.tab === 'string' ? src.tab.trim().toLowerCase() : '';
      if (!ALLOWED_TABS.has(tab)) return null;
      out.tab = tab;
      const lang = sanitizeLang(src.lang);
      if (lang) out.lang = lang;
    } else if (eventType === 'lesson_completed') {
      const track =
        typeof src.track === 'string' && src.track.trim()
          ? src.track.trim().toLowerCase()
          : 'python';
      const lessonId = typeof src.lesson_id === 'string' ? src.lesson_id.trim() : '';
      if (!TRACK_RE.test(track) || !LESSON_RE.test(lessonId)) return null;
      out.track = track;
      out.lesson_id = lessonId;
      const lang = sanitizeLang(src.lang);
      if (lang) out.lang = lang;
    } else if (eventType === 'playground_run') {
      if (typeof src.success !== 'boolean') return null;
      out.success = src.success;
      if (!src.success && typeof src.error_type === 'string') {
        const errType = src.error_type.trim();
        if (ERROR_TYPE_RE.test(errType)) out.error_type = errType;
      }
      const lang = sanitizeLang(src.lang);
      if (lang) out.lang = lang;
    } else if (eventType === 'certificate_issued') {
      const track =
        typeof src.track === 'string' && src.track.trim()
          ? src.track.trim().toLowerCase()
          : 'python';
      const lang = sanitizeLang(src.lang);
      if (!TRACK_RE.test(track) || !lang) return null;
      out.track = track;
      out.lang = lang;
    }

    const serialized = JSON.stringify(out);
    if (utf8ByteLength(serialized) > MAX_META_BYTES) return null;
    return out;
  }

  function buildDebounceKey(eventType, cleanMeta) {
    if (eventType === 'tab_view') {
      return `tab_view:${cleanMeta.tab}`;
    }
    if (eventType === 'lesson_completed') {
      return `lesson_completed:${cleanMeta.track}:${cleanMeta.lesson_id}`;
    }
    if (eventType === 'playground_run') {
      return `playground_run:${cleanMeta.success ? 'ok' : 'err'}:${cleanMeta.error_type || ''}`;
    }
    if (eventType === 'certificate_issued') {
      return `certificate_issued:${cleanMeta.track}:${cleanMeta.lang}`;
    }
    return eventType;
  }

  function resolveAnonId() {
    if (!TPT.progress || typeof TPT.progress.getAnonId !== 'function') return null;
    const id = TPT.progress.getAnonId();
    return typeof id === 'string' && ANON_ID_RE.test(id) ? id : null;
  }

  function clearDebounce() {
    debounceMap.clear();
  }

  function trackEvent(eventType, meta, options) {
    try {
      if (!ALLOWED_EVENTS.includes(eventType)) return false;
      if (typeof navigator !== 'undefined' && navigator.onLine === false) return false;

      const cleanMeta = sanitizeMeta(eventType, meta);
      if (!cleanMeta) return false;

      const opts = options || {};
      const now = typeof opts.now === 'number' ? opts.now : Date.now();
      const cooldown =
        typeof opts.debounceMs === 'number'
          ? opts.debounceMs
          : DEFAULT_DEBOUNCE_MS[eventType] || 0;
      const key = buildDebounceKey(eventType, cleanMeta);

      if (cooldown > 0 && debounceMap.has(key)) {
        const lastSent = debounceMap.get(key);
        if (now - lastSent < cooldown) return false;
      }

      const anonId = resolveAnonId();
      if (!anonId) return false;

      if (debounceMap.size > 200) {
        debounceMap.clear();
      }
      debounceMap.set(key, now);

      const payload = JSON.stringify({
        event_type: eventType,
        anon_id: anonId,
        meta: cleanMeta,
      });
      const endpoint = getEndpointUrl();

      if (
        typeof navigator !== 'undefined' &&
        typeof navigator.sendBeacon === 'function' &&
        typeof Blob !== 'undefined'
      ) {
        try {
          const blob = new Blob([payload], { type: 'text/plain;charset=UTF-8' });
          if (navigator.sendBeacon(endpoint, blob)) {
            return true;
          }
        } catch (_) {}
      }

      if (typeof fetch === 'function') {
        Promise.resolve(
          fetch(endpoint, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: payload,
            keepalive: true,
            credentials: 'omit',
          })
        ).catch(function () {});
        return true;
      }

      return false;
    } catch (_) {
      return false;
    }
  }

  TPT.telemetry = {
    ALLOWED_EVENTS,
    DEFAULT_DEBOUNCE_MS,
    getEndpointUrl,
    sanitizeMeta,
    trackEvent,
    clearDebounce,
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = TPT.telemetry;
  }
})(typeof window !== 'undefined' ? window : globalThis);
