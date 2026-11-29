/* =========================================================
   Tecnologia para Todos — Progresso do Aluno (localStorage)
   ---------------------------------------------------------
   • Persiste sob a chave única `tpt_progress`:
     {
       "anon_id": "usr_<hex-curto>",
       "completed": { "python": ["aula-1", "aula-2"] }
     }
   • 100% resiliente offline, sem usar innerHTML e com auto-reparo
     caso o JSON salvo esteja corrompido ou adulterado.
   ========================================================= */
(function (root) {
  'use strict';

  const STORAGE_KEY = 'tpt_progress';
  const DEFAULT_TRACK = 'python';
  const ANON_ID_RE = /^usr_[a-f0-9]{8,16}$/;
  const TRACK_ID_RE = /^[a-z][a-z0-9_-]{0,31}$/;
  const LESSON_ID_RE = /^[a-z0-9_-]{1,32}$/;

  const TPT = (root.TPT = root.TPT || {});
  const listeners = new Set();

  function safeStorageGet(key) {
    try {
      return typeof localStorage !== 'undefined' ? localStorage.getItem(key) : null;
    } catch (_) {
      return null;
    }
  }

  function safeStorageSet(key, value) {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(key, value);
        return true;
      }
    } catch (_) {}
    return false;
  }

  function generateAnonId() {
    let hex = '';
    try {
      if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
        const bytes = new Uint8Array(6);
        crypto.getRandomValues(bytes);
        hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
      }
    } catch (_) {}
    if (!hex) {
      for (let i = 0; i < 12; i += 1) {
        hex += Math.floor(Math.random() * 16).toString(16);
      }
    }
    return `usr_${hex}`;
  }

  function normalizeTrack(track) {
    const cleaned = String(track || DEFAULT_TRACK).trim().toLowerCase();
    return TRACK_ID_RE.test(cleaned) ? cleaned : DEFAULT_TRACK;
  }

  function sanitizeCompletedList(rawList) {
    if (!Array.isArray(rawList)) return [];
    const seen = new Set();
    const out = [];
    for (let i = 0; i < rawList.length; i += 1) {
      const val = rawList[i];
      if (typeof val !== 'string') continue;
      const trimmed = val.trim();
      if (!LESSON_ID_RE.test(trimmed) || seen.has(trimmed)) continue;
      seen.add(trimmed);
      out.push(trimmed);
    }
    return out;
  }

  function normalizeState(raw) {
    const obj = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
    const validAnon =
      typeof obj.anon_id === 'string' && ANON_ID_RE.test(obj.anon_id)
        ? obj.anon_id
        : generateAnonId();
    const rawCompleted =
      obj.completed && typeof obj.completed === 'object' && !Array.isArray(obj.completed)
        ? obj.completed
        : {};

    const completed = {};
    Object.keys(rawCompleted).forEach((trackKey) => {
      if (!TRACK_ID_RE.test(trackKey)) return;
      completed[trackKey] = sanitizeCompletedList(rawCompleted[trackKey]);
    });
    if (!Array.isArray(completed[DEFAULT_TRACK])) {
      completed[DEFAULT_TRACK] = [];
    }

    return { anon_id: validAnon, completed };
  }

  function loadState() {
    const rawStr = safeStorageGet(STORAGE_KEY);
    if (!rawStr) {
      const fresh = normalizeState(null);
      safeStorageSet(STORAGE_KEY, JSON.stringify(fresh));
      return fresh;
    }

    try {
      const parsed = JSON.parse(rawStr);
      const normalized = normalizeState(parsed);
      const needsRepair =
        !parsed ||
        typeof parsed !== 'object' ||
        parsed.anon_id !== normalized.anon_id ||
        !parsed.completed ||
        typeof parsed.completed !== 'object';
      if (needsRepair) {
        safeStorageSet(STORAGE_KEY, JSON.stringify(normalized));
      }
      return normalized;
    } catch (_) {
      const repaired = normalizeState(null);
      safeStorageSet(STORAGE_KEY, JSON.stringify(repaired));
      return repaired;
    }
  }

  function saveState(state) {
    const normalized = normalizeState(state);
    safeStorageSet(STORAGE_KEY, JSON.stringify(normalized));
    return normalized;
  }

  function notifyListeners(payload) {
    listeners.forEach((cb) => {
      try {
        cb(payload);
      } catch (_) {}
    });
  }

  function getAnonId() {
    return loadState().anon_id;
  }

  function getCompletedLessons(track) {
    const trackKey = normalizeTrack(track);
    const state = loadState();
    const list = state.completed[trackKey];
    return Array.isArray(list) ? list.slice() : [];
  }

  function isLessonCompleted(lessonId, track) {
    if (typeof lessonId !== 'string' || !LESSON_ID_RE.test(lessonId)) return false;
    return getCompletedLessons(track).includes(lessonId);
  }

  function setLessonCompleted(lessonId, completed, track) {
    const cleanId = typeof lessonId === 'string' ? lessonId.trim() : '';
    if (!LESSON_ID_RE.test(cleanId)) {
      return { changed: false, completed: false };
    }

    const trackKey = normalizeTrack(track);
    const state = loadState();
    const currentList = Array.isArray(state.completed[trackKey])
      ? state.completed[trackKey].slice()
      : [];
    const exists = currentList.includes(cleanId);
    const targetCompleted = Boolean(completed);

    let changed = false;
    if (targetCompleted && !exists) {
      currentList.push(cleanId);
      changed = true;
    } else if (!targetCompleted && exists) {
      const idx = currentList.indexOf(cleanId);
      if (idx !== -1) currentList.splice(idx, 1);
      changed = true;
    }

    if (changed) {
      state.completed[trackKey] = currentList;
      saveState(state);
      notifyListeners({
        track: trackKey,
        lessonId: cleanId,
        completed: targetCompleted,
        completedLessons: currentList.slice(),
      });
    }

    return { changed, completed: targetCompleted };
  }

  function toggleLessonCompleted(lessonId, track) {
    const nextState = !isLessonCompleted(lessonId, track);
    return setLessonCompleted(lessonId, nextState, track);
  }

  function getTrackStats(validLessonIds, track) {
    const trackKey = normalizeTrack(track);
    const validIds = Array.isArray(validLessonIds)
      ? validLessonIds.filter((id) => typeof id === 'string' && LESSON_ID_RE.test(id))
      : [];
    const completedSet = new Set(getCompletedLessons(trackKey));
    const completedIds = validIds.filter((id) => completedSet.has(id));
    const total = validIds.length;
    const completedCount = completedIds.length;
    const percent = total > 0 ? Math.round((completedCount / total) * 100) : 0;
    const isComplete = total > 0 && completedCount === total;

    return {
      track: trackKey,
      total,
      completedCount,
      completedIds,
      percent,
      isComplete,
    };
  }

  function onChange(cb) {
    if (typeof cb === 'function') listeners.add(cb);
    return () => listeners.delete(cb);
  }

  TPT.progress = {
    STORAGE_KEY,
    DEFAULT_TRACK,
    ANON_ID_RE,
    getAnonId,
    getCompletedLessons,
    isLessonCompleted,
    setLessonCompleted,
    toggleLessonCompleted,
    getTrackStats,
    onChange,
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = TPT.progress;
  }
})(typeof window !== 'undefined' ? window : globalThis);
