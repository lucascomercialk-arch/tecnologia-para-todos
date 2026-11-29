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
  const CHALLENGE_STORAGE_KEY = 'tpt_challenges';
  const DEFAULT_TRACK = 'python';
  const ANON_ID_RE = /^usr_[a-f0-9]{8,16}$/;
  const TRACK_ID_RE = /^[a-z][a-z0-9_-]{0,31}$/;
  const LESSON_ID_RE = /^[a-z0-9_-]{1,32}$/;
  const CARD_ID_RE = /^[a-z0-9_-]{1,48}$/;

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

  function sanitizeIdList(rawList, pattern) {
    if (!Array.isArray(rawList)) return [];
    const seen = new Set();
    const out = [];
    for (let i = 0; i < rawList.length; i += 1) {
      const val = rawList[i];
      if (typeof val !== 'string') continue;
      const trimmed = val.trim();
      if (!pattern.test(trimmed) || seen.has(trimmed)) continue;
      seen.add(trimmed);
      out.push(trimmed);
    }
    return out;
  }

  function normalizeTrackMap(rawMap, itemPattern) {
    const src = rawMap && typeof rawMap === 'object' && !Array.isArray(rawMap) ? rawMap : {};
    const out = {};
    Object.keys(src).forEach((trackKey) => {
      if (!TRACK_ID_RE.test(trackKey)) return;
      out[trackKey] = sanitizeIdList(src[trackKey], itemPattern);
    });
    if (!Array.isArray(out[DEFAULT_TRACK])) {
      out[DEFAULT_TRACK] = [];
    }
    return out;
  }

  function normalizeState(raw) {
    const obj = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
    const validAnon =
      typeof obj.anon_id === 'string' && ANON_ID_RE.test(obj.anon_id)
        ? obj.anon_id
        : generateAnonId();
    const completed = normalizeTrackMap(obj.completed, LESSON_ID_RE);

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

  function normalizeChallengeState(raw) {
    return normalizeTrackMap(raw, CARD_ID_RE);
  }

  function isSameTrackMap(parsed, normalized) {
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return false;
    const parsedKeys = Object.keys(parsed);
    const normKeys = Object.keys(normalized);
    if (parsedKeys.some((k) => !TRACK_ID_RE.test(k))) return false;
    for (let i = 0; i < normKeys.length; i += 1) {
      const key = normKeys[i];
      if (!Array.isArray(parsed[key]) && !(key === DEFAULT_TRACK && !(key in parsed))) {
        return false;
      }
      if (Array.isArray(parsed[key])) {
        const list = parsed[key];
        const clean = normalized[key];
        if (list.length !== clean.length) return false;
        for (let j = 0; j < clean.length; j += 1) {
          if (list[j] !== clean[j]) return false;
        }
      }
    }
    return true;
  }

  function loadChallengeState() {
    const rawStr = safeStorageGet(CHALLENGE_STORAGE_KEY);
    if (!rawStr) {
      return normalizeChallengeState(null);
    }

    try {
      const parsed = JSON.parse(rawStr);
      const normalized = normalizeChallengeState(parsed);
      if (!isSameTrackMap(parsed, normalized)) {
        safeStorageSet(CHALLENGE_STORAGE_KEY, JSON.stringify(normalized));
      }
      return normalized;
    } catch (_) {
      const repaired = normalizeChallengeState(null);
      safeStorageSet(CHALLENGE_STORAGE_KEY, JSON.stringify(repaired));
      return repaired;
    }
  }

  function saveChallengeState(state) {
    const normalized = normalizeChallengeState(state);
    safeStorageSet(CHALLENGE_STORAGE_KEY, JSON.stringify(normalized));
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

  function updateTrackItem(currentList, cleanId, completed) {
    const list = Array.isArray(currentList) ? currentList.slice() : [];
    const exists = list.includes(cleanId);
    const targetCompleted = Boolean(completed);
    let changed = false;

    if (targetCompleted && !exists) {
      list.push(cleanId);
      changed = true;
    } else if (!targetCompleted && exists) {
      const idx = list.indexOf(cleanId);
      if (idx !== -1) list.splice(idx, 1);
      changed = true;
    }

    return { list, changed, completed: targetCompleted };
  }

  function setLessonCompleted(lessonId, completed, track) {
    const cleanId = typeof lessonId === 'string' ? lessonId.trim() : '';
    if (!LESSON_ID_RE.test(cleanId)) {
      return { changed: false, completed: false };
    }

    const trackKey = normalizeTrack(track);
    const state = loadState();
    const res = updateTrackItem(state.completed[trackKey], cleanId, completed);

    if (res.changed) {
      state.completed[trackKey] = res.list;
      saveState(state);
      notifyListeners({
        track: trackKey,
        lessonId: cleanId,
        completed: res.completed,
        completedLessons: res.list.slice(),
      });
    }

    return { changed: res.changed, completed: res.completed };
  }

  function toggleLessonCompleted(lessonId, track) {
    const nextState = !isLessonCompleted(lessonId, track);
    return setLessonCompleted(lessonId, nextState, track);
  }

  function computeTrackStats(validIds, completedList, trackKey, pattern) {
    const filteredIds = Array.isArray(validIds)
      ? validIds.filter((id) => typeof id === 'string' && pattern.test(id))
      : [];
    const completedSet = new Set(completedList);
    const completedIds = filteredIds.filter((id) => completedSet.has(id));
    const total = filteredIds.length;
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

  function getTrackStats(validLessonIds, track) {
    const trackKey = normalizeTrack(track);
    return computeTrackStats(validLessonIds, getCompletedLessons(trackKey), trackKey, LESSON_ID_RE);
  }

  function getCompletedChallenges(track) {
    const trackKey = normalizeTrack(track);
    const state = loadChallengeState();
    const list = state[trackKey];
    return Array.isArray(list) ? list.slice() : [];
  }

  function isChallengeCompleted(challengeId, track) {
    if (typeof challengeId !== 'string' || !CARD_ID_RE.test(challengeId)) return false;
    return getCompletedChallenges(track).includes(challengeId);
  }

  function setChallengeCompleted(challengeId, completed, track) {
    const cleanId = typeof challengeId === 'string' ? challengeId.trim() : '';
    if (!CARD_ID_RE.test(cleanId)) {
      return { changed: false, completed: false };
    }

    const trackKey = normalizeTrack(track);
    const state = loadChallengeState();
    const res = updateTrackItem(state[trackKey], cleanId, completed);

    if (res.changed) {
      state[trackKey] = res.list;
      saveChallengeState(state);
      notifyListeners({
        type: 'challenge',
        track: trackKey,
        challengeId: cleanId,
        completed: res.completed,
        completedChallenges: res.list.slice(),
      });
    }

    return { changed: res.changed, completed: res.completed };
  }

  function getChallengeStats(validChallengeIds, track) {
    const trackKey = normalizeTrack(track);
    return computeTrackStats(
      validChallengeIds,
      getCompletedChallenges(trackKey),
      trackKey,
      CARD_ID_RE
    );
  }

  function getNextIncompleteLesson(orderedLessonIds, track) {
    if (!Array.isArray(orderedLessonIds)) return null;
    const trackKey = normalizeTrack(track);
    const completedSet = new Set(getCompletedLessons(trackKey));
    for (let i = 0; i < orderedLessonIds.length; i += 1) {
      const id = orderedLessonIds[i];
      if (typeof id === 'string' && LESSON_ID_RE.test(id) && !completedSet.has(id)) {
        return id;
      }
    }
    return null;
  }

  function onChange(cb) {
    if (typeof cb === 'function') listeners.add(cb);
    return () => listeners.delete(cb);
  }

  TPT.progress = {
    STORAGE_KEY,
    CHALLENGE_STORAGE_KEY,
    DEFAULT_TRACK,
    ANON_ID_RE,
    getAnonId,
    getCompletedLessons,
    isLessonCompleted,
    setLessonCompleted,
    toggleLessonCompleted,
    getTrackStats,
    getCompletedChallenges,
    isChallengeCompleted,
    setChallengeCompleted,
    getChallengeStats,
    getNextIncompleteLesson,
    onChange,
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = TPT.progress;
  }
})(typeof window !== 'undefined' ? window : globalThis);
