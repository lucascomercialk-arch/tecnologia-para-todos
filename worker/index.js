/**
 * Cloudflare Worker entrypoint: serve assets estáticos e roteia /api/* para D1 + GitHub Issues.
 */

import { closeGitHubIssue, createGitHubIssueForTask } from './github-sync.js';
import { checkAndRecordKeys, isLimited, recordHit } from './rate-limit.js';
import {
  applySecurityHeaders,
  extractClientIp,
  isAdminRequest,
  isAuthorized,
  makeErrorResponse,
  makeJsonResponse,
  resolveRequestId,
} from './security.js';
import {
  ALLOWED_METRIC_EVENTS,
  ALLOWED_MODULES,
  ALLOWED_STATUSES,
  validateClientId,
  validateMetricEvent,
  validateTaskCreate,
  validateTaskId,
  validateTaskUpdate,
} from './validation.js';

const PUBLIC_COLUMNS = [
  'id',
  'title',
  'module',
  'description',
  'priority',
  'status',
  'github_issue_number',
  'github_issue_url',
  'created_at',
  'updated_at',
];

const PUBLIC_COLS_SQL = PUBLIC_COLUMNS.join(', ');
const UPDATABLE_COLUMNS = new Set(['title', 'module', 'description', 'priority', 'status']);
const MODULE_SET = new Set(ALLOWED_MODULES);
const STATUS_SET = new Set(ALLOWED_STATUSES);
const textEncoder = new TextEncoder();

function intEnv(env, name, fallback) {
  const raw = env && env[name];
  if (raw === undefined || raw === null || raw === '') return fallback;
  const parsed = Number.parseInt(String(raw), 10);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

function getCorsAllowedOrigins(env, requestUrl) {
  const allowed = new Set([requestUrl.origin]);
  if (env && typeof env.CORS_ORIGINS === 'string' && env.CORS_ORIGINS.trim()) {
    for (const part of env.CORS_ORIGINS.split(',')) {
      const cleaned = part.trim().replace(/\/+$/, '');
      if (cleaned && cleaned !== '*') {
        allowed.add(cleaned);
      }
    }
  }
  return allowed;
}

function isOriginAllowed(origin, env, requestUrl) {
  if (!origin) return true;
  const normalized = origin.trim().replace(/\/+$/, '');
  const allowed = getCorsAllowedOrigins(env, requestUrl);
  if (allowed.has(normalized)) return true;
  // Permite desenvolvimento local via wrangler dev / servidor estático
  if (/^http:\/\/(localhost|127\.0\.0\.1)(:\d{1,5})?$/.test(normalized)) {
    return true;
  }
  return false;
}

function buildCorsHeaders(request, env, requestUrl) {
  const origin = (request.headers.get('Origin') || '').trim().replace(/\/+$/, '');
  if (!origin || !isOriginAllowed(origin, env, requestUrl)) {
    return {};
  }
  return {
    'Access-Control-Allow-Origin': origin,
    'Access-Control-Allow-Methods': 'GET, POST, PATCH, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, X-Client-Id, X-Admin-Key, X-Request-Id',
    Vary: 'Origin',
  };
}

function withCors(response, corsHeaders) {
  for (const [k, v] of Object.entries(corsHeaders)) {
    response.headers.set(k, v);
  }
  return response;
}

function toPublicTask(row) {
  if (!row) return null;
  const out = {};
  for (const col of PUBLIC_COLUMNS) {
    out[col] = row[col] === undefined ? null : row[col];
  }
  return out;
}

async function readBoundedBody(request, maxBytes, requestId) {
  const rawContentLength = request.headers.get('Content-Length');
  if (rawContentLength !== null) {
    const parsed = Number(rawContentLength);
    if (!Number.isInteger(parsed) || String(parsed) !== rawContentLength.trim()) {
      return {
        error: makeErrorResponse(
          400,
          'invalid_content_length',
          'Header Content-Length inválido.',
          requestId
        ),
      };
    }
    if (parsed < 0) {
      return {
        error: makeErrorResponse(
          400,
          'invalid_content_length',
          'Header Content-Length não pode ser negativo.',
          requestId
        ),
      };
    }
    if (parsed > maxBytes) {
      return {
        error: makeErrorResponse(
          413,
          'payload_too_large',
          `Corpo da requisição excede o limite de ${maxBytes} bytes.`,
          requestId
        ),
      };
    }
  }

  const text = await request.text();
  const byteLen = textEncoder.encode(text).length;
  if (byteLen > maxBytes) {
    return {
      error: makeErrorResponse(
        413,
        'payload_too_large',
        `Corpo da requisição excede o limite de ${maxBytes} bytes.`,
        requestId
      ),
    };
  }
  return { text };
}

async function guardMutationRequest(request, env, taskId, requestId) {
  const idCheck = validateTaskId(taskId);
  if (!idCheck.ok) {
    return {
      error: makeErrorResponse(400, 'bad_request', idCheck.message, requestId),
    };
  }

  const clientIp = extractClientIp(request);
  const mutLimit = intEnv(env, 'MUTATION_RATE_LIMIT_MAX', 30);
  const windowSec = intEnv(env, 'RATE_LIMIT_WINDOW_SECONDS', 3600);
  const { allowed, retryAfter } = await checkAndRecordKeys(
    env.DB,
    [`mut:${clientIp}`],
    mutLimit,
    windowSec
  );
  if (!allowed) {
    return {
      error: makeErrorResponse(
        429,
        'rate_limit_exceeded',
        'Muitas tentativas de alteração. Aguarde alguns instantes.',
        requestId,
        { headers: { 'Retry-After': String(retryAfter) } }
      ),
    };
  }

  const xAdminKey = request.headers.get('X-Admin-Key');
  if (xAdminKey && xAdminKey.trim()) {
    const adminFailMax = intEnv(env, 'ADMIN_FAIL_LIMIT_MAX', 10);
    const adminFailWindow = intEnv(env, 'ADMIN_FAIL_WINDOW_SECONDS', 900);
    const failStatus = await isLimited(env.DB, `admin_fail:${clientIp}`, adminFailMax);
    if (failStatus.limited) {
      return {
        error: makeErrorResponse(
          429,
          'rate_limit_exceeded',
          'Muitas tentativas inválidas de chave administrativa. Tente mais tarde.',
          requestId,
          { headers: { 'Retry-After': String(failStatus.retryAfter) } }
        ),
      };
    }
    if (!(await isAdminRequest(xAdminKey, env))) {
      await recordHit(env.DB, `admin_fail:${clientIp}`, adminFailWindow);
      console.warn(`Tentativa com X-Admin-Key inválida bloqueada. request_id=${requestId}`);
    }
  }

  return { taskId: idCheck.value };
}

async function pruneMetricsEvents(db, retentionDays, maxRows) {
  if (retentionDays > 0) {
    await db
      .prepare("DELETE FROM metrics_events WHERE created_at < datetime('now', ?);")
      .bind(`-${retentionDays} days`)
      .run();
  }
  if (maxRows > 0) {
    await db
      .prepare(
        `DELETE FROM metrics_events
         WHERE id <= (
           SELECT id FROM metrics_events
           ORDER BY id DESC
           LIMIT 1 OFFSET ?
         );`
      )
      .bind(maxRows)
      .run();
  }
}

async function getMetricsSummary(db, days) {
  const hasDays = days !== null && days !== undefined;
  const dayOffset = hasDays ? `-${days} days` : null;
  const whereAll = hasDays ? "WHERE created_at >= datetime('now', ?)" : '';
  const whereEv = hasDays
    ? "WHERE created_at >= datetime('now', ?) AND event_type = ?"
    : 'WHERE event_type = ?';

  const bindAll = (stmt) => (hasDays ? stmt.bind(dayOffset) : stmt);
  const bindEv = (stmt, ev) => (hasDays ? stmt.bind(dayOffset, ev) : stmt.bind(ev));

  const totalsRow = await bindAll(
    db.prepare(
      `SELECT COUNT(*) AS total_events, COUNT(DISTINCT anon_id) AS unique_users
       FROM metrics_events ${whereAll};`
    )
  ).first();

  const totalEvents = Number(totalsRow?.total_events || 0);
  const uniqueUsers = Number(totalsRow?.unique_users || 0);

  const eventsByType = {};
  for (const ev of ALLOWED_METRIC_EVENTS) eventsByType[ev] = 0;

  const typeRows = await bindAll(
    db.prepare(
      `SELECT event_type, COUNT(*) AS cnt FROM metrics_events ${whereAll} GROUP BY event_type;`
    )
  ).all();
  for (const row of typeRows?.results || []) {
    eventsByType[String(row.event_type)] = Number(row.cnt);
  }

  const lessonsCompleted = {};
  const lessonRows = await bindEv(
    db.prepare(
      `SELECT json_extract(meta_json, '$.lesson_id') AS lesson_id, COUNT(*) AS cnt
       FROM metrics_events ${whereEv}
       GROUP BY lesson_id
       ORDER BY cnt DESC, lesson_id ASC;`
    ),
    'lesson_completed'
  ).all();
  for (const row of lessonRows?.results || []) {
    if (row.lesson_id) lessonsCompleted[String(row.lesson_id)] = Number(row.cnt);
  }

  const tabViews = {};
  const tabRows = await bindEv(
    db.prepare(
      `SELECT json_extract(meta_json, '$.tab') AS tab_name, COUNT(*) AS cnt
       FROM metrics_events ${whereEv}
       GROUP BY tab_name
       ORDER BY cnt DESC, tab_name ASC;`
    ),
    'tab_view'
  ).all();
  for (const row of tabRows?.results || []) {
    if (row.tab_name) tabViews[String(row.tab_name)] = Number(row.cnt);
  }

  let pgSuccess = 0;
  let pgError = 0;
  const errorsByType = {};
  const pgRows = await bindEv(
    db.prepare(
      `SELECT
         json_extract(meta_json, '$.success') AS success_flag,
         json_extract(meta_json, '$.error_type') AS error_type,
         COUNT(*) AS cnt
       FROM metrics_events ${whereEv}
       GROUP BY success_flag, error_type;`
    ),
    'playground_run'
  ).all();
  for (const row of pgRows?.results || []) {
    const cnt = Number(row.cnt);
    const isOk = row.success_flag === 1 || row.success_flag === true || row.success_flag === 'true';
    if (isOk) {
      pgSuccess += cnt;
    } else {
      pgError += cnt;
      if (row.error_type) {
        const key = String(row.error_type);
        errorsByType[key] = (errorsByType[key] || 0) + cnt;
      }
    }
  }

  let certTotal = 0;
  const certByTrack = {};
  const certByLanguage = {};
  const certRows = await bindEv(
    db.prepare(
      `SELECT
         json_extract(meta_json, '$.track') AS track_name,
         json_extract(meta_json, '$.lang') AS lang_name,
         COUNT(*) AS cnt
       FROM metrics_events ${whereEv}
       GROUP BY track_name, lang_name;`
    ),
    'certificate_issued'
  ).all();
  for (const row of certRows?.results || []) {
    const cnt = Number(row.cnt);
    certTotal += cnt;
    if (row.track_name) {
      const tr = String(row.track_name);
      certByTrack[tr] = (certByTrack[tr] || 0) + cnt;
    }
    if (row.lang_name) {
      const lg = String(row.lang_name);
      certByLanguage[lg] = (certByLanguage[lg] || 0) + cnt;
    }
  }

  return {
    total_events: totalEvents,
    unique_users: uniqueUsers,
    events_by_type: eventsByType,
    lessons_completed: lessonsCompleted,
    tab_views: tabViews,
    playground_runs: {
      total: pgSuccess + pgError,
      success: pgSuccess,
      error: pgError,
      errors_by_type: errorsByType,
    },
    certificates: {
      total: certTotal,
      by_track: certByTrack,
      by_language: certByLanguage,
    },
  };
}

export async function handleApiRequest(request, env, ctx, fetchImpl = fetch) {
  const url = new URL(request.url);
  const path = url.pathname;
  const method = request.method.toUpperCase();
  const requestId = resolveRequestId(request);
  const corsHeaders = buildCorsHeaders(request, env, url);

  if (method === 'OPTIONS') {
    const preflight = new Response(null, { status: 204, headers: corsHeaders });
    return applySecurityHeaders(preflight, requestId);
  }

  if (!env || !env.DB) {
    return withCors(
      makeErrorResponse(
        503,
        'service_unavailable',
        'Banco de dados indisponível no momento.',
        requestId
      ),
      corsHeaders
    );
  }

  try {
    // GET /api/health
    if (path === '/api/health' && method === 'GET') {
      try {
        await env.DB.prepare('SELECT 1;').first();
        return withCors(makeJsonResponse(200, { status: 'ok' }, requestId), corsHeaders);
      } catch (_) {
        return withCors(
          makeErrorResponse(
            503,
            'service_unavailable',
            'Banco de dados indisponível no momento.',
            requestId
          ),
          corsHeaders
        );
      }
    }

    // GET /api/tasks
    if (path === '/api/tasks' && method === 'GET') {
      const rawModule = url.searchParams.get('module');
      const rawStatus = url.searchParams.get('status');
      const cleanModule = rawModule ? rawModule.trim().toLowerCase() : null;
      const cleanStatus = rawStatus ? rawStatus.trim().toLowerCase() : null;

      if (cleanModule && !MODULE_SET.has(cleanModule)) {
        return withCors(
          makeErrorResponse(
            400,
            'bad_request',
            `Filtro 'module' inválido. Permitidos: ${ALLOWED_MODULES.join(', ')}.`,
            requestId
          ),
          corsHeaders
        );
      }
      if (cleanStatus && !STATUS_SET.has(cleanStatus)) {
        return withCors(
          makeErrorResponse(
            400,
            'bad_request',
            `Filtro 'status' inválido. Permitidos: ${ALLOWED_STATUSES.join(', ')}.`,
            requestId
          ),
          corsHeaders
        );
      }

      const rawLimit = url.searchParams.get('limit');
      const rawOffset = url.searchParams.get('offset');
      const limit = rawLimit === null ? 100 : Number(rawLimit);
      const offset = rawOffset === null ? 0 : Number(rawOffset);

      if (!Number.isInteger(limit) || limit < 1 || limit > 200) {
        return withCors(
          makeErrorResponse(
            422,
            'validation_error',
            "Parâmetro 'limit' deve estar entre 1 e 200.",
            requestId,
            { fields: [{ field: 'limit', message: "Parâmetro 'limit' deve estar entre 1 e 200." }] }
          ),
          corsHeaders
        );
      }
      if (!Number.isInteger(offset) || offset < 0) {
        return withCors(
          makeErrorResponse(
            422,
            'validation_error',
            "Parâmetro 'offset' deve ser maior ou igual a 0.",
            requestId,
            { fields: [{ field: 'offset', message: "Parâmetro 'offset' deve ser maior ou igual a 0." }] }
          ),
          corsHeaders
        );
      }

      const clauses = [];
      const params = [];
      if (cleanModule) {
        clauses.push('module = ?');
        params.push(cleanModule);
      }
      if (cleanStatus) {
        clauses.push('status = ?');
        params.push(cleanStatus);
      }
      const whereSql = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
      const sql = `SELECT ${PUBLIC_COLS_SQL} FROM tasks ${whereSql} ORDER BY created_at DESC LIMIT ? OFFSET ?;`;
      params.push(limit, offset);

      const res = await env.DB.prepare(sql)
        .bind(...params)
        .all();
      const tasks = (res?.results || []).map(toPublicTask);
      return withCors(makeJsonResponse(200, tasks, requestId), corsHeaders);
    }

    // POST /api/tasks
    if (path === '/api/tasks' && method === 'POST') {
      const maxBody = intEnv(env, 'MAX_REQUEST_BODY_BYTES', 16384);
      const bodyRead = await readBoundedBody(request, maxBody, requestId);
      if (bodyRead.error) return withCors(bodyRead.error, corsHeaders);

      let parsedBody;
      try {
        parsedBody = JSON.parse(bodyRead.text);
      } catch (_) {
        return withCors(
          makeErrorResponse(422, 'validation_error', 'JSON inválido no corpo da requisição.', requestId),
          corsHeaders
        );
      }

      const clientCheck = validateClientId(request.headers.get('X-Client-Id'));
      if (!clientCheck.ok) {
        return withCors(
          makeErrorResponse(400, 'bad_request', clientCheck.message, requestId),
          corsHeaders
        );
      }

      const payloadCheck = validateTaskCreate(parsedBody);
      if (!payloadCheck.ok) {
        return withCors(
          makeErrorResponse(422, 'validation_error', payloadCheck.message, requestId, {
            fields: payloadCheck.fields,
          }),
          corsHeaders
        );
      }

      const clientIp = extractClientIp(request);
      const rateMax = intEnv(env, 'RATE_LIMIT_MAX', 5);
      const rateWindow = intEnv(env, 'RATE_LIMIT_WINDOW_SECONDS', 3600);
      const { allowed, retryAfter } = await checkAndRecordKeys(
        env.DB,
        [`ip:${clientIp}`, `client:${clientCheck.value}`],
        rateMax,
        rateWindow
      );
      if (!allowed) {
        return withCors(
          makeErrorResponse(
            429,
            'rate_limit_exceeded',
            `Limite de criações atingido (máximo de ${rateMax} por hora). Tente novamente mais tarde.`,
            requestId,
            { headers: { 'Retry-After': String(retryAfter) } }
          ),
          corsHeaders
        );
      }

      const taskId = crypto.randomUUID();
      const now = new Date().toISOString();
      const { title, module: modName, description, priority } = payloadCheck.data;

      await env.DB.prepare(
        `INSERT INTO tasks (
          id, title, module, description, priority, status,
          owner_id, github_issue_number, github_issue_url, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, 'pending', ?, NULL, NULL, ?, ?);`
      )
        .bind(taskId, title, modName, description, priority, clientCheck.value, now, now)
        .run();

      const row = await env.DB.prepare(`SELECT ${PUBLIC_COLS_SQL} FROM tasks WHERE id = ?;`)
        .bind(taskId)
        .first();
      return withCors(makeJsonResponse(201, toPublicTask(row), requestId), corsHeaders);
    }

    // PATCH / DELETE /api/tasks/:id
    const taskMatch = path.match(/^\/api\/tasks\/([^/]+)$/);
    if (taskMatch && (method === 'PATCH' || method === 'DELETE')) {
      const rawTaskId = decodeURIComponent(taskMatch[1]);

      if (method === 'PATCH') {
        const maxBody = intEnv(env, 'MAX_REQUEST_BODY_BYTES', 16384);
        const bodyRead = await readBoundedBody(request, maxBody, requestId);
        if (bodyRead.error) return withCors(bodyRead.error, corsHeaders);

        let parsedBody;
        try {
          parsedBody = JSON.parse(bodyRead.text);
        } catch (_) {
          return withCors(
            makeErrorResponse(
              422,
              'validation_error',
              'JSON inválido no corpo da requisição.',
              requestId
            ),
            corsHeaders
          );
        }

        const guard = await guardMutationRequest(request, env, rawTaskId, requestId);
        if (guard.error) return withCors(guard.error, corsHeaders);

        const existing = await env.DB.prepare('SELECT * FROM tasks WHERE id = ?;')
          .bind(guard.taskId)
          .first();
        if (!existing) {
          return withCors(
            makeErrorResponse(404, 'not_found', 'Task não encontrada.', requestId),
            corsHeaders
          );
        }

        const xClientId = request.headers.get('X-Client-Id');
        const xAdminKey = request.headers.get('X-Admin-Key');
        if (!(await isAuthorized(existing, xClientId, xAdminKey, env))) {
          return withCors(
            makeErrorResponse(
              403,
              'forbidden',
              'Você não tem permissão para alterar esta task.',
              requestId
            ),
            corsHeaders
          );
        }

        const updateCheck = validateTaskUpdate(parsedBody);
        if (!updateCheck.ok) {
          return withCors(
            makeErrorResponse(422, 'validation_error', updateCheck.message, requestId, {
              fields: updateCheck.fields,
            }),
            corsHeaders
          );
        }
        const updates = updateCheck.data;
        if (Object.keys(updates).length === 0) {
          return withCors(
            makeErrorResponse(
              400,
              'bad_request',
              'Nenhum campo válido informado para atualização.',
              requestId
            ),
            corsHeaders
          );
        }

        const adminCaller = await isAdminRequest(xAdminKey, env);
        if (Object.prototype.hasOwnProperty.call(updates, 'status') && !adminCaller) {
          return withCors(
            makeErrorResponse(
              403,
              'forbidden',
              'Apenas administradores podem alterar o status de uma task.',
              requestId
            ),
            corsHeaders
          );
        }

        const hasGitHub = Boolean(env.GITHUB_TOKEN && env.GITHUB_REPO);
        const shouldCreateIssue =
          adminCaller &&
          existing.status === 'pending' &&
          updates.status === 'in_progress' &&
          !existing.github_issue_number &&
          hasGitHub;

        let openApprovedBefore = 0;
        if (shouldCreateIssue) {
          const countRow = await env.DB.prepare(
            "SELECT COUNT(*) AS cnt FROM tasks WHERE status = 'in_progress' OR (github_issue_number IS NOT NULL AND status != 'done');"
          ).first();
          openApprovedBefore = Number(countRow?.cnt || 0);
        }

        const now = new Date().toISOString();
        const setCols = [];
        const bindValues = [];
        for (const [col, val] of Object.entries(updates)) {
          if (UPDATABLE_COLUMNS.has(col)) {
            setCols.push(`${col} = ?`);
            bindValues.push(val);
          }
        }
        setCols.push('updated_at = ?');
        bindValues.push(now, guard.taskId);

        await env.DB.prepare(`UPDATE tasks SET ${setCols.join(', ')} WHERE id = ?;`)
          .bind(...bindValues)
          .run();

        const updated = await env.DB.prepare(`SELECT ${PUBLIC_COLS_SQL} FROM tasks WHERE id = ?;`)
          .bind(guard.taskId)
          .first();
        if (!updated) {
          return withCors(
            makeErrorResponse(404, 'not_found', 'Task não encontrada.', requestId),
            corsHeaders
          );
        }

        const publicTask = toPublicTask(updated);
        const maxOpenGithub = intEnv(env, 'MAX_OPEN_TASKS_FOR_GITHUB', 200);
        if (shouldCreateIssue) {
          if (openApprovedBefore < maxOpenGithub) {
            const p = createGitHubIssueForTask(publicTask, env, fetchImpl);
            if (ctx && typeof ctx.waitUntil === 'function') ctx.waitUntil(p);
          } else {
            console.warn(
              `Limite de ${maxOpenGithub} tasks abertas atingido; Issue no GitHub não criada para task ${publicTask.id}.`
            );
          }
        }

        if (
          updates.status === 'done' &&
          existing.status !== 'done' &&
          existing.github_issue_number
        ) {
          const p = closeGitHubIssue(existing.github_issue_number, env, fetchImpl);
          if (ctx && typeof ctx.waitUntil === 'function') ctx.waitUntil(p);
        }

        return withCors(makeJsonResponse(200, publicTask, requestId), corsHeaders);
      }

      // DELETE /api/tasks/:id
      const guard = await guardMutationRequest(request, env, rawTaskId, requestId);
      if (guard.error) return withCors(guard.error, corsHeaders);

      const existing = await env.DB.prepare('SELECT * FROM tasks WHERE id = ?;')
        .bind(guard.taskId)
        .first();
      if (!existing) {
        return withCors(
          makeErrorResponse(404, 'not_found', 'Task não encontrada.', requestId),
          corsHeaders
        );
      }

      const xClientId = request.headers.get('X-Client-Id');
      const xAdminKey = request.headers.get('X-Admin-Key');
      if (!(await isAuthorized(existing, xClientId, xAdminKey, env))) {
        return withCors(
          makeErrorResponse(
            403,
            'forbidden',
            'Você não tem permissão para excluir esta task.',
            requestId
          ),
          corsHeaders
        );
      }

      await env.DB.prepare('DELETE FROM tasks WHERE id = ?;').bind(guard.taskId).run();
      return withCors(
        makeJsonResponse(200, { deleted: true, id: guard.taskId }, requestId),
        corsHeaders
      );
    }

    // POST /api/metrics
    if (path === '/api/metrics' && method === 'POST') {
      const origin = (request.headers.get('Origin') || '').trim().replace(/\/+$/, '');
      if (origin && !isOriginAllowed(origin, env, url)) {
        return withCors(
          makeErrorResponse(
            403,
            'forbidden',
            'Origem não autorizada para envio de métricas.',
            requestId
          ),
          corsHeaders
        );
      }

      const rawCt = request.headers.get('Content-Type') || '';
      const mediaType = rawCt.split(';', 1)[0].trim().toLowerCase();
      if (!['', 'application/json', 'text/plain'].includes(mediaType)) {
        return withCors(
          makeErrorResponse(
            422,
            'validation_error',
            'Content-Type não suportado para métricas.',
            requestId
          ),
          corsHeaders
        );
      }

      const bodyRead = await readBoundedBody(request, 2048, requestId);
      if (bodyRead.error) return withCors(bodyRead.error, corsHeaders);

      let parsedBody;
      try {
        parsedBody = JSON.parse(bodyRead.text);
      } catch (_) {
        return withCors(
          makeErrorResponse(
            422,
            'validation_error',
            'JSON inválido no corpo da requisição de métricas.',
            requestId
          ),
          corsHeaders
        );
      }

      const metricCheck = validateMetricEvent(parsedBody);
      if (!metricCheck.ok) {
        return withCors(
          makeErrorResponse(422, 'validation_error', metricCheck.message, requestId, {
            fields: metricCheck.fields,
          }),
          corsHeaders
        );
      }

      const clientIp = extractClientIp(request);
      const metricsMax = intEnv(env, 'METRICS_RATE_LIMIT_MAX', 30);
      const metricsWindow = intEnv(env, 'METRICS_RATE_LIMIT_WINDOW_SECONDS', 60);
      const { allowed, retryAfter } = await checkAndRecordKeys(
        env.DB,
        [`metrics_ip:${clientIp}`, `metrics_anon:${metricCheck.data.anon_id}`],
        metricsMax,
        metricsWindow
      );
      if (!allowed) {
        return withCors(
          makeErrorResponse(
            429,
            'rate_limit_exceeded',
            'Limite de envio de métricas excedido. Tente novamente em instantes.',
            requestId,
            { headers: { 'Retry-After': String(retryAfter) } }
          ),
          corsHeaders
        );
      }

      const insertRes = await env.DB.prepare(
        'INSERT INTO metrics_events (event_type, anon_id, meta_json) VALUES (?, ?, ?);'
      )
        .bind(
          metricCheck.data.event_type,
          metricCheck.data.anon_id,
          metricCheck.data.meta_json
        )
        .run();

      const eventId = Number(insertRes?.meta?.last_row_id || 0);
      const retentionDays = intEnv(env, 'METRICS_RETENTION_DAYS', 180);
      const maxRows = intEnv(env, 'METRICS_MAX_ROWS', 100000);
      await pruneMetricsEvents(env.DB, retentionDays, maxRows);

      return withCors(
        makeJsonResponse(201, { status: 'recorded', id: eventId }, requestId),
        corsHeaders
      );
    }

    // GET /api/admin/metrics
    if (path === '/api/admin/metrics' && method === 'GET') {
      const clientIp = extractClientIp(request);
      const adminFailMax = intEnv(env, 'ADMIN_FAIL_LIMIT_MAX', 10);
      const adminFailWindow = intEnv(env, 'ADMIN_FAIL_WINDOW_SECONDS', 900);
      const failStatus = await isLimited(env.DB, `admin_fail:${clientIp}`, adminFailMax);
      if (failStatus.limited) {
        return withCors(
          makeErrorResponse(
            429,
            'rate_limit_exceeded',
            'Muitas tentativas inválidas de chave administrativa. Tente mais tarde.',
            requestId,
            { headers: { 'Retry-After': String(failStatus.retryAfter) } }
          ),
          corsHeaders
        );
      }

      const xAdminKey = request.headers.get('X-Admin-Key');
      if (!xAdminKey || !xAdminKey.trim()) {
        return withCors(
          makeErrorResponse(401, 'unauthorized', 'Header X-Admin-Key é obrigatório.', requestId),
          corsHeaders
        );
      }

      if (!(await isAdminRequest(xAdminKey, env))) {
        await recordHit(env.DB, `admin_fail:${clientIp}`, adminFailWindow);
        console.warn(`Acesso administrativo negado em /api/admin/metrics. request_id=${requestId}`);
        return withCors(
          makeErrorResponse(403, 'forbidden', 'Chave administrativa inválida.', requestId),
          corsHeaders
        );
      }

      const rawDays = url.searchParams.get('days');
      let days = null;
      if (rawDays !== null && rawDays !== '') {
        days = Number(rawDays);
        if (!Number.isInteger(days) || days < 1 || days > 3650) {
          return withCors(
            makeErrorResponse(
              422,
              'validation_error',
              "Parâmetro 'days' deve estar entre 1 e 3650.",
              requestId,
              { fields: [{ field: 'days', message: "Parâmetro 'days' deve estar entre 1 e 3650." }] }
            ),
            corsHeaders
          );
        }
      }

      const summary = await getMetricsSummary(env.DB, days);
      return withCors(makeJsonResponse(200, summary, requestId), corsHeaders);
    }

    return withCors(
      makeErrorResponse(404, 'not_found', 'Endpoint não encontrado.', requestId),
      corsHeaders
    );
  } catch (err) {
    console.error('Erro interno no Worker:', String(err?.message || err));
    return withCors(
      makeErrorResponse(
        500,
        'internal_error',
        'Erro interno ao processar a requisição.',
        requestId
      ),
      corsHeaders
    );
  }
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    if (url.pathname.startsWith('/api/')) {
      return handleApiRequest(request, env, ctx);
    }
    if (env && env.ASSETS) {
      return env.ASSETS.fetch(request);
    }
    return new Response('Not Found', { status: 404 });
  },
};
