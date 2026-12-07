/**
 * Regras estritas de validação para tasks e métricas anônimas (paridade com tpt-tasks-api/schemas.py).
 */

export const ALLOWED_MODULES = Object.freeze([
  'python',
  'html',
  'melhorias',
  'geral',
  'bug',
  'glossario',
  'playground',
]);
export const ALLOWED_PRIORITIES = Object.freeze(['baixa', 'normal', 'alta']);
export const ALLOWED_STATUSES = Object.freeze(['pending', 'in_progress', 'done']);

export const ALLOWED_METRIC_EVENTS = Object.freeze([
  'tab_view',
  'lesson_completed',
  'playground_run',
  'certificate_issued',
]);
export const ALLOWED_METRIC_TABS = Object.freeze([
  'inicio',
  'aulas',
  'glossario',
  'playground',
  'melhorias',
]);
export const ALLOWED_METRIC_LANGS = Object.freeze(['pt', 'es', 'en']);
export const MAX_METRIC_META_BYTES = 512;

const CLIENT_ID_RE = /^[A-Za-z0-9._-]{6,128}$/;
const TASK_ID_RE = /^[A-Za-z0-9_-]{1,64}$/;
const CONTROL_CHARS_TITLE_RE = /[\x00-\x1f\x7f]/;
const CONTROL_CHARS_DESC_RE = /[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/;

const ANON_ID_RE = /^usr_[a-f0-9]{8,16}$/;
const TRACK_ID_RE = /^[a-z][a-z0-9_-]{0,31}$/;
const LESSON_ID_RE = /^[a-z0-9_-]{1,32}$/;
const ERROR_TYPE_RE = /^[A-Za-z][A-Za-z0-9_]{0,63}$/;

const MODULE_SET = new Set(ALLOWED_MODULES);
const PRIORITY_SET = new Set(ALLOWED_PRIORITIES);
const STATUS_SET = new Set(ALLOWED_STATUSES);
const METRIC_EVENT_SET = new Set(ALLOWED_METRIC_EVENTS);
const METRIC_TAB_SET = new Set(ALLOWED_METRIC_TABS);
const METRIC_LANG_SET = new Set(ALLOWED_METRIC_LANGS);

const textEncoder = new TextEncoder();

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function utf8ByteLength(str) {
  return textEncoder.encode(str).length;
}

function fail(message, field = 'body') {
  return { ok: false, message, fields: [{ field, message }] };
}

export function validateClientId(rawValue) {
  const cleaned = typeof rawValue === 'string' ? rawValue.trim() : '';
  if (!cleaned) {
    return { ok: false, message: 'Header X-Client-Id é obrigatório e não pode ser vazio.' };
  }
  if (cleaned.length > 128) {
    return { ok: false, message: 'Header X-Client-Id excede o tamanho máximo permitido.' };
  }
  if (!CLIENT_ID_RE.test(cleaned)) {
    return {
      ok: false,
      message:
        "Header X-Client-Id inválido: use 6 a 128 caracteres (letras, números, '.', '_' ou '-').",
    };
  }
  return { ok: true, value: cleaned };
}

export function validateTaskId(rawValue) {
  const cleaned = typeof rawValue === 'string' ? rawValue.trim() : '';
  if (!TASK_ID_RE.test(cleaned)) {
    return { ok: false, message: 'Identificador de task inválido.' };
  }
  return { ok: true, value: cleaned };
}

function validateTitleValue(value) {
  if (typeof value !== 'string') {
    return { ok: false, message: 'O título deve ser uma string.' };
  }
  if (CONTROL_CHARS_TITLE_RE.test(value)) {
    return {
      ok: false,
      message: 'O título contém caracteres de controle ou quebras de linha inválidas.',
    };
  }
  const cleaned = value.trim();
  if (cleaned.length < 5 || cleaned.length > 120) {
    return { ok: false, message: 'O título deve ter entre 5 e 120 caracteres.' };
  }
  return { ok: true, value: cleaned };
}

function validateModuleValue(value) {
  if (typeof value !== 'string') {
    return { ok: false, message: 'O módulo deve ser uma string.' };
  }
  const cleaned = value.trim().toLowerCase();
  if (!MODULE_SET.has(cleaned)) {
    return {
      ok: false,
      message: `Módulo inválido. Valores permitidos: ${ALLOWED_MODULES.join(', ')}.`,
    };
  }
  return { ok: true, value: cleaned };
}

function validateDescriptionValue(value) {
  if (value === undefined || value === null) {
    return { ok: true, value: '' };
  }
  if (typeof value !== 'string') {
    return { ok: false, message: 'A descrição deve ser uma string.' };
  }
  const normalized = value.replace(/\r\n/g, '\n').replace(/\r/g, '\n');
  if (CONTROL_CHARS_DESC_RE.test(normalized)) {
    return { ok: false, message: 'A descrição contém caracteres de controle inválidos.' };
  }
  const cleaned = normalized.trim();
  if (!cleaned) {
    return { ok: true, value: '' };
  }
  if (cleaned.length < 10 || cleaned.length > 1000) {
    return {
      ok: false,
      message: 'A descrição (quando informada) deve ter entre 10 e 1000 caracteres.',
    };
  }
  return { ok: true, value: cleaned };
}

function validatePriorityValue(value) {
  if (typeof value !== 'string') {
    return { ok: false, message: 'A prioridade deve ser uma string.' };
  }
  const cleaned = value.trim().toLowerCase();
  if (!PRIORITY_SET.has(cleaned)) {
    return {
      ok: false,
      message: `Prioridade inválida. Valores permitidos: ${ALLOWED_PRIORITIES.join(', ')}.`,
    };
  }
  return { ok: true, value: cleaned };
}

function validateStatusValue(value) {
  if (typeof value !== 'string') {
    return { ok: false, message: 'O status deve ser uma string.' };
  }
  const cleaned = value.trim().toLowerCase();
  if (!STATUS_SET.has(cleaned)) {
    return {
      ok: false,
      message: `Status inválido. Valores permitidos: ${ALLOWED_STATUSES.join(', ')}.`,
    };
  }
  return { ok: true, value: cleaned };
}

function findExtraKeys(obj, allowedKeys) {
  return Object.keys(obj).filter((k) => !allowedKeys.has(k));
}

const TASK_CREATE_KEYS = new Set(['title', 'module', 'description', 'priority']);
const TASK_UPDATE_KEYS = new Set(['title', 'module', 'description', 'priority', 'status']);

export function validateTaskCreate(payload) {
  if (!isPlainObject(payload)) {
    return fail('O payload deve ser um objeto JSON.');
  }
  const extra = findExtraKeys(payload, TASK_CREATE_KEYS);
  if (extra.length > 0) {
    return fail(`Campos extras não permitidos: ${extra.join(', ')}.`, extra[0]);
  }
  if (!Object.prototype.hasOwnProperty.call(payload, 'title')) {
    return fail('O campo title é obrigatório.', 'title');
  }

  const titleRes = validateTitleValue(payload.title);
  if (!titleRes.ok) return fail(titleRes.message, 'title');

  const moduleInput =
    payload.module === undefined ? 'melhorias' : payload.module;
  const moduleRes = validateModuleValue(moduleInput);
  if (!moduleRes.ok) return fail(moduleRes.message, 'module');

  const descRes = validateDescriptionValue(payload.description);
  if (!descRes.ok) return fail(descRes.message, 'description');

  const priorityInput =
    payload.priority === undefined ? 'normal' : payload.priority;
  const priorityRes = validatePriorityValue(priorityInput);
  if (!priorityRes.ok) return fail(priorityRes.message, 'priority');

  return {
    ok: true,
    data: {
      title: titleRes.value,
      module: moduleRes.value,
      description: descRes.value,
      priority: priorityRes.value,
    },
  };
}

export function validateTaskUpdate(payload) {
  if (!isPlainObject(payload)) {
    return fail('O payload deve ser um objeto JSON.');
  }
  const extra = findExtraKeys(payload, TASK_UPDATE_KEYS);
  if (extra.length > 0) {
    return fail(`Campos extras não permitidos: ${extra.join(', ')}.`, extra[0]);
  }

  const updates = {};
  for (const requiredKey of ['title', 'module', 'priority', 'status']) {
    if (
      Object.prototype.hasOwnProperty.call(payload, requiredKey) &&
      payload[requiredKey] === null
    ) {
      return fail(`O campo '${requiredKey}' não pode ser nulo.`, requiredKey);
    }
  }

  if (payload.title !== undefined) {
    const res = validateTitleValue(payload.title);
    if (!res.ok) return fail(res.message, 'title');
    updates.title = res.value;
  }
  if (payload.module !== undefined) {
    const res = validateModuleValue(payload.module);
    if (!res.ok) return fail(res.message, 'module');
    updates.module = res.value;
  }
  if (Object.prototype.hasOwnProperty.call(payload, 'description')) {
    if (payload.description === null) {
      updates.description = '';
    } else {
      const res = validateDescriptionValue(payload.description);
      if (!res.ok) return fail(res.message, 'description');
      updates.description = res.value;
    }
  }
  if (payload.priority !== undefined) {
    const res = validatePriorityValue(payload.priority);
    if (!res.ok) return fail(res.message, 'priority');
    updates.priority = res.value;
  }
  if (payload.status !== undefined) {
    const res = validateStatusValue(payload.status);
    if (!res.ok) return fail(res.message, 'status');
    updates.status = res.value;
  }

  return { ok: true, data: updates };
}

const METRIC_TOP_KEYS = new Set(['event_type', 'anon_id', 'meta']);
const TAB_VIEW_META_KEYS = new Set(['tab', 'lang']);
const LESSON_META_KEYS = new Set(['track', 'lesson_id', 'lang']);
const PLAYGROUND_META_KEYS = new Set(['success', 'error_type', 'lang']);
const CERT_META_KEYS = new Set(['track', 'lang']);

function validateOptionalLang(meta) {
  if (!Object.prototype.hasOwnProperty.call(meta, 'lang') || meta.lang === null || meta.lang === undefined) {
    return { ok: true, value: undefined };
  }
  if (typeof meta.lang !== 'string' || !METRIC_LANG_SET.has(meta.lang)) {
    return { ok: false, message: 'meta.lang: Idioma inválido.' };
  }
  return { ok: true, value: meta.lang };
}

export function validateMetricEvent(payload) {
  if (!isPlainObject(payload)) {
    return fail('O payload de métricas deve ser um objeto JSON.');
  }
  const extraTop = findExtraKeys(payload, METRIC_TOP_KEYS);
  if (extraTop.length > 0) {
    return fail(`Campos extras não permitidos: ${extraTop.join(', ')}.`, extraTop[0]);
  }

  if (typeof payload.event_type !== 'string' || !METRIC_EVENT_SET.has(payload.event_type)) {
    return fail('event_type inválido.', 'event_type');
  }
  if (typeof payload.anon_id !== 'string' || !ANON_ID_RE.test(payload.anon_id)) {
    return fail(
      'anon_id inválido: deve seguir o padrão ^usr_[a-f0-9]{8,16}$.',
      'anon_id'
    );
  }

  const rawMeta = payload.meta === undefined ? {} : payload.meta;
  if (!isPlainObject(rawMeta)) {
    return fail('meta deve ser um objeto JSON.', 'meta');
  }

  const rawSerialized = JSON.stringify(rawMeta);
  if (utf8ByteLength(rawSerialized) > MAX_METRIC_META_BYTES) {
    return fail(
      `Payload meta_json excede o limite de ${MAX_METRIC_META_BYTES} bytes.`,
      'meta'
    );
  }

  const normalized = {};
  const ev = payload.event_type;

  if (ev === 'tab_view') {
    const extraMeta = findExtraKeys(rawMeta, TAB_VIEW_META_KEYS);
    if (extraMeta.length > 0) return fail(`meta.${extraMeta[0]}: Campo não permitido.`, 'meta');
    if (typeof rawMeta.tab !== 'string' || !METRIC_TAB_SET.has(rawMeta.tab)) {
      return fail('meta.tab: Aba inválida.', 'meta');
    }
    normalized.tab = rawMeta.tab;
    const langRes = validateOptionalLang(rawMeta);
    if (!langRes.ok) return fail(langRes.message, 'meta');
    if (langRes.value) normalized.lang = langRes.value;
  } else if (ev === 'lesson_completed') {
    const extraMeta = findExtraKeys(rawMeta, LESSON_META_KEYS);
    if (extraMeta.length > 0) return fail(`meta.${extraMeta[0]}: Campo não permitido.`, 'meta');
    const track = rawMeta.track === undefined ? 'python' : rawMeta.track;
    if (typeof track !== 'string' || !TRACK_ID_RE.test(track)) {
      return fail('meta.track: Identificador de trilha inválido.', 'meta');
    }
    if (typeof rawMeta.lesson_id !== 'string' || !LESSON_ID_RE.test(rawMeta.lesson_id)) {
      return fail('meta.lesson_id: Identificador de aula inválido.', 'meta');
    }
    normalized.track = track;
    normalized.lesson_id = rawMeta.lesson_id;
    const langRes = validateOptionalLang(rawMeta);
    if (!langRes.ok) return fail(langRes.message, 'meta');
    if (langRes.value) normalized.lang = langRes.value;
  } else if (ev === 'playground_run') {
    const extraMeta = findExtraKeys(rawMeta, PLAYGROUND_META_KEYS);
    if (extraMeta.length > 0) return fail(`meta.${extraMeta[0]}: Campo não permitido.`, 'meta');
    if (typeof rawMeta.success !== 'boolean') {
      return fail('meta.success: Deve ser booleano.', 'meta');
    }
    normalized.success = rawMeta.success;
    if (
      Object.prototype.hasOwnProperty.call(rawMeta, 'error_type') &&
      rawMeta.error_type !== null &&
      rawMeta.error_type !== undefined
    ) {
      if (typeof rawMeta.error_type !== 'string' || !ERROR_TYPE_RE.test(rawMeta.error_type)) {
        return fail('meta.error_type: Tipo de erro inválido.', 'meta');
      }
      if (rawMeta.success === true) {
        return fail(
          'meta: error_type não deve ser informado quando success é true.',
          'meta'
        );
      }
      normalized.error_type = rawMeta.error_type;
    }
    const langRes = validateOptionalLang(rawMeta);
    if (!langRes.ok) return fail(langRes.message, 'meta');
    if (langRes.value) normalized.lang = langRes.value;
  } else if (ev === 'certificate_issued') {
    const extraMeta = findExtraKeys(rawMeta, CERT_META_KEYS);
    if (extraMeta.length > 0) return fail(`meta.${extraMeta[0]}: Campo não permitido.`, 'meta');
    const track = rawMeta.track === undefined ? 'python' : rawMeta.track;
    if (typeof track !== 'string' || !TRACK_ID_RE.test(track)) {
      return fail('meta.track: Identificador de trilha inválido.', 'meta');
    }
    if (typeof rawMeta.lang !== 'string' || !METRIC_LANG_SET.has(rawMeta.lang)) {
      return fail('meta.lang: Idioma obrigatório inválido.', 'meta');
    }
    normalized.track = track;
    normalized.lang = rawMeta.lang;
  }

  const metaJson = JSON.stringify(normalized);
  if (utf8ByteLength(metaJson) > MAX_METRIC_META_BYTES) {
    return fail(
      `Payload meta_json excede o limite de ${MAX_METRIC_META_BYTES} bytes.`,
      'meta'
    );
  }

  return {
    ok: true,
    data: {
      event_type: ev,
      anon_id: payload.anon_id,
      meta: normalized,
      meta_json: metaJson,
    },
  };
}
