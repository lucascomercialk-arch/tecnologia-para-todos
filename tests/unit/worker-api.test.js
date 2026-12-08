import { describe, expect, it, vi } from 'vitest';
import { sanitizeIssueMarkdown, sanitizeIssueTitle } from '../../worker/github-sync.js';
import worker, { handleApiRequest } from '../../worker/index.js';

/**
 * Mock puro em JS do Cloudflare D1 (compatível com Node 20 sem node:sqlite).
 */
function createMockD1({ failAll = false } = {}) {
  const tasks = [];
  const metrics = [];
  const rateLimits = new Map();
  let nextMetricId = 1;

  function parseDaysCutoff(offsetStr) {
    const m = String(offsetStr || '').match(/^-(\d+)\s+days$/);
    if (!m) return 0;
    return Date.now() - Number(m[1]) * 86400 * 1000;
  }

  function formatTimestamp(ms) {
    return new Date(ms).toISOString().slice(0, 19).replace('T', ' ');
  }

  function prepare(sql) {
    let params = [];
    const stmt = {
      bind(...args) {
        params = args;
        return stmt;
      },
      async first() {
        if (failAll) throw new Error('D1 unavailable');

        if (sql.startsWith('SELECT 1')) {
          return { 1: 1 };
        }
        if (sql.startsWith('SELECT count, reset_at FROM rate_limits')) {
          return rateLimits.get(params[0]) || null;
        }
        if (sql.startsWith('SELECT * FROM tasks WHERE id = ?')) {
          const row = tasks.find((t) => t.id === params[0]);
          return row ? { ...row } : null;
        }
        if (sql.includes('FROM tasks WHERE id = ?')) {
          const row = tasks.find((t) => t.id === params[0]);
          if (!row) return null;
          const { owner_id: _omit, ...pub } = row;
          return pub;
        }
        if (sql.startsWith("SELECT COUNT(*) AS cnt FROM tasks WHERE status = 'in_progress'")) {
          const cnt = tasks.filter(
            (t) => t.status === 'in_progress' || (t.github_issue_number !== null && t.status !== 'done')
          ).length;
          return { cnt };
        }
        if (sql.includes('COUNT(*) AS total_events')) {
          let filtered = metrics;
          if (sql.includes("created_at >= datetime('now', ?)")) {
            const cutoffStr = formatTimestamp(parseDaysCutoff(params[0]));
            filtered = metrics.filter((m) => m.created_at >= cutoffStr);
          }
          const unique = new Set(filtered.map((m) => m.anon_id)).size;
          return { total_events: filtered.length, unique_users: unique };
        }
        return null;
      },
      async all() {
        if (failAll) throw new Error('D1 unavailable');

        if (sql.includes('FROM tasks') && sql.includes('ORDER BY created_at DESC')) {
          let list = [...tasks].sort((a, b) => b.created_at.localeCompare(a.created_at));
          let idx = 0;
          if (sql.includes('module = ?')) {
            const mod = params[idx++];
            list = list.filter((t) => t.module === mod);
          }
          if (sql.includes('status = ?')) {
            const st = params[idx++];
            list = list.filter((t) => t.status === st);
          }
          const limit = Number(params[idx++]);
          const offset = Number(params[idx++]);
          const sliced = list.slice(offset, offset + limit).map((row) => {
            const { owner_id: _omit, ...pub } = row;
            return pub;
          });
          return { results: sliced };
        }

        if (sql.includes('FROM metrics_events')) {
          let filtered = metrics;
          let idx = 0;
          if (sql.includes("created_at >= datetime('now', ?)")) {
            const cutoffStr = formatTimestamp(parseDaysCutoff(params[idx++]));
            filtered = filtered.filter((m) => m.created_at >= cutoffStr);
          }
          if (sql.includes('event_type = ?')) {
            const ev = params[idx++];
            filtered = filtered.filter((m) => m.event_type === ev);
          }

          if (sql.includes('GROUP BY event_type')) {
            const counts = new Map();
            for (const m of filtered) {
              counts.set(m.event_type, (counts.get(m.event_type) || 0) + 1);
            }
            return {
              results: [...counts.entries()].map(([event_type, cnt]) => ({ event_type, cnt })),
            };
          }

          if (sql.includes("$.lesson_id")) {
            const counts = new Map();
            for (const m of filtered) {
              const meta = JSON.parse(m.meta_json);
              const k = meta.lesson_id || null;
              if (k) counts.set(k, (counts.get(k) || 0) + 1);
            }
            return {
              results: [...counts.entries()].map(([lesson_id, cnt]) => ({ lesson_id, cnt })),
            };
          }

          if (sql.includes("$.tab")) {
            const counts = new Map();
            for (const m of filtered) {
              const meta = JSON.parse(m.meta_json);
              const k = meta.tab || null;
              if (k) counts.set(k, (counts.get(k) || 0) + 1);
            }
            return {
              results: [...counts.entries()].map(([tab_name, cnt]) => ({ tab_name, cnt })),
            };
          }

          if (sql.includes("$.success")) {
            const counts = new Map();
            for (const m of filtered) {
              const meta = JSON.parse(m.meta_json);
              const key = `${Boolean(meta.success)}|${meta.error_type || ''}`;
              const prev = counts.get(key) || {
                success_flag: meta.success ? 1 : 0,
                error_type: meta.error_type || null,
                cnt: 0,
              };
              prev.cnt += 1;
              counts.set(key, prev);
            }
            return { results: [...counts.values()] };
          }

          if (sql.includes("$.track")) {
            const counts = new Map();
            for (const m of filtered) {
              const meta = JSON.parse(m.meta_json);
              const key = `${meta.track || ''}|${meta.lang || ''}`;
              const prev = counts.get(key) || {
                track_name: meta.track || null,
                lang_name: meta.lang || null,
                cnt: 0,
              };
              prev.cnt += 1;
              counts.set(key, prev);
            }
            return { results: [...counts.values()] };
          }
        }

        return { results: [] };
      },
      async run() {
        if (failAll) throw new Error('D1 unavailable');

        if (sql.startsWith('INSERT INTO rate_limits')) {
          const [key, nextReset, now] = params;
          const existing = rateLimits.get(key);
          if (!existing || existing.reset_at <= now) {
            rateLimits.set(key, { key, count: 1, reset_at: nextReset });
          } else {
            existing.count += 1;
          }
          return { success: true };
        }
        if (sql.startsWith('DELETE FROM rate_limits')) {
          const now = params[0];
          for (const [k, v] of rateLimits.entries()) {
            if (v.reset_at <= now) rateLimits.delete(k);
          }
          return { success: true };
        }
        if (sql.startsWith('INSERT INTO tasks')) {
          const [id, title, mod, description, priority, owner_id, created_at, updated_at] = params;
          tasks.push({
            id,
            title,
            module: mod,
            description,
            priority,
            status: 'pending',
            owner_id,
            github_issue_number: null,
            github_issue_url: null,
            created_at,
            updated_at,
          });
          return { success: true };
        }
        if (sql.startsWith('UPDATE tasks SET github_issue_number')) {
          const [num, url, updatedAt, id] = params;
          const row = tasks.find((t) => t.id === id);
          if (row) {
            row.github_issue_number = num;
            row.github_issue_url = url;
            row.updated_at = updatedAt;
          }
          return { success: true };
        }
        if (sql.startsWith('UPDATE tasks SET')) {
          const taskId = params[params.length - 1];
          const row = tasks.find((t) => t.id === taskId);
          if (row) {
            const setPart = sql.slice('UPDATE tasks SET '.length, sql.indexOf(' WHERE id = ?'));
            const cols = setPart.split(',').map((s) => s.trim().split(' = ')[0]);
            cols.forEach((col, i) => {
              row[col] = params[i];
            });
          }
          return { success: true };
        }
        if (sql.startsWith('DELETE FROM tasks WHERE id = ?')) {
          const idx = tasks.findIndex((t) => t.id === params[0]);
          if (idx >= 0) tasks.splice(idx, 1);
          return { success: true };
        }
        if (sql.startsWith('INSERT INTO metrics_events')) {
          const [event_type, anon_id, meta_json] = params;
          const id = nextMetricId++;
          metrics.push({
            id,
            event_type,
            anon_id,
            meta_json,
            created_at: formatTimestamp(Date.now()),
          });
          return { success: true, meta: { last_row_id: id } };
        }
        if (sql.startsWith('DELETE FROM metrics_events WHERE created_at')) {
          const cutoffStr = formatTimestamp(parseDaysCutoff(params[0]));
          for (let i = metrics.length - 1; i >= 0; i -= 1) {
            if (metrics[i].created_at < cutoffStr) metrics.splice(i, 1);
          }
          return { success: true };
        }
        if (sql.startsWith('DELETE FROM metrics_events') && sql.includes('LIMIT 1 OFFSET ?')) {
          const maxRows = Number(params[0]);
          if (metrics.length > maxRows) {
            metrics.splice(0, metrics.length - maxRows);
          }
          return { success: true };
        }
        return { success: true };
      },
    };
    return stmt;
  }

  return { prepare, _tasks: tasks, _metrics: metrics };
}

function makeEnv(overrides = {}) {
  return {
    DB: createMockD1(),
    ASSETS: { fetch: vi.fn(async () => new Response('static-ok', { status: 200 })) },
    ADMIN_KEY: 'super-secret-admin-key-24chars',
    GITHUB_TOKEN: 'ghp_fake_token_for_tests',
    GITHUB_REPO: 'lucascomercialk-arch/tecnologia-para-todos',
    RATE_LIMIT_MAX: '5',
    RATE_LIMIT_WINDOW_SECONDS: '3600',
    MUTATION_RATE_LIMIT_MAX: '30',
    ADMIN_FAIL_LIMIT_MAX: '10',
    ADMIN_FAIL_WINDOW_SECONDS: '900',
    MAX_OPEN_TASKS_FOR_GITHUB: '200',
    MAX_REQUEST_BODY_BYTES: '16384',
    METRICS_RATE_LIMIT_MAX: '30',
    METRICS_RATE_LIMIT_WINDOW_SECONDS: '60',
    METRICS_RETENTION_DAYS: '180',
    METRICS_MAX_ROWS: '100000',
    ...overrides,
  };
}

function makeCtx() {
  const promises = [];
  return {
    waitUntil(p) {
      promises.push(Promise.resolve(p));
    },
    async flush() {
      await Promise.all(promises);
    },
  };
}

function req(path, { method = 'GET', body = undefined, headers = {}, ip = '198.51.100.10' } = {}) {
  const h = new Headers({
    'CF-Connecting-IP': ip,
    ...headers,
  });
  let serialized;
  if (body !== undefined) {
    serialized = typeof body === 'string' ? body : JSON.stringify(body);
    if (!h.has('Content-Type')) h.set('Content-Type', 'application/json');
  }
  return new Request(`https://tecnologia-para-todos.lucascomercialk.workers.dev${path}`, {
    method,
    headers: h,
    body: serialized,
  });
}

describe('Cloudflare Worker API (/api/*)', () => {
  it('roteia assets fora de /api/* e valida /api/health', async () => {
    const env = makeEnv();
    const assetResp = await worker.fetch(req('/index.html'), env, makeCtx());
    expect(assetResp.status).toBe(200);
    expect(await assetResp.text()).toBe('static-ok');
    expect(env.ASSETS.fetch).toHaveBeenCalledTimes(1);

    const okHealth = await worker.fetch(req('/api/health'), env, makeCtx());
    expect(okHealth.status).toBe(200);
    expect(await okHealth.json()).toEqual({ status: 'ok' });
    expect(okHealth.headers.get('X-Content-Type-Options')).toBe('nosniff');

    const failEnv = makeEnv({ DB: createMockD1({ failAll: true }) });
    const badHealth = await worker.fetch(req('/api/health'), failEnv, makeCtx());
    expect(badHealth.status).toBe(503);
  });

  it('valida criação de task, omite owner_id no GET e aplica rate limit 429', async () => {
    const env = makeEnv({ RATE_LIMIT_MAX: '2' });

    const missingCid = await handleApiRequest(
      req('/api/tasks', { method: 'POST', body: { title: 'Ideia valida' } }),
      env,
      makeCtx()
    );
    expect(missingCid.status).toBe(400);

    const extraField = await handleApiRequest(
      req('/api/tasks', {
        method: 'POST',
        headers: { 'X-Client-Id': 'client-abc-123' },
        body: { title: 'Ideia valida', hacker: true },
      }),
      env,
      makeCtx()
    );
    expect(extraField.status).toBe(422);

    const create1 = await handleApiRequest(
      req('/api/tasks', {
        method: 'POST',
        headers: { 'X-Client-Id': 'client-abc-123' },
        body: {
          title: 'Adicionar exercicio de listas',
          module: 'python',
          description: 'Descricao detalhada com mais de dez caracteres.',
          priority: 'alta',
        },
      }),
      env,
      makeCtx()
    );
    expect(create1.status).toBe(201);
    const created1 = await create1.json();
    expect(created1.status).toBe('pending');
    expect(created1.owner_id).toBeUndefined();

    const create2 = await handleApiRequest(
      req('/api/tasks', {
        method: 'POST',
        headers: { 'X-Client-Id': 'client-abc-123' },
        body: { title: 'Segunda melhoria valida' },
      }),
      env,
      makeCtx()
    );
    expect(create2.status).toBe(201);

    const blocked = await handleApiRequest(
      req('/api/tasks', {
        method: 'POST',
        headers: { 'X-Client-Id': 'client-abc-123' },
        body: { title: 'Terceira tentativa bloqueada' },
      }),
      env,
      makeCtx()
    );
    expect(blocked.status).toBe(429);
    expect(Number(blocked.headers.get('Retry-After'))).toBeGreaterThanOrEqual(1);

    const listResp = await handleApiRequest(req('/api/tasks?module=python'), env, makeCtx());
    expect(listResp.status).toBe(200);
    const list = await listResp.json();
    expect(list).toHaveLength(1);
    expect(list[0].title).toBe('Adicionar exercicio de listas');
    expect(list[0].owner_id).toBeUndefined();
  });

  it('protege PATCH/DELETE por autoria, abre e fecha Issue no GitHub via admin e bloqueia força bruta', async () => {
    const env = makeEnv({ ADMIN_FAIL_LIMIT_MAX: '2' });
    const ctx = makeCtx();
    const ghCalls = [];
    const mockFetch = vi.fn(async (url, opts) => {
      ghCalls.push({ url, method: opts.method, body: JSON.parse(opts.body) });
      if (opts.method === 'POST') {
        return new Response(
          JSON.stringify({
            number: 77,
            html_url: 'https://github.com/lucascomercialk-arch/tecnologia-para-todos/issues/77',
          }),
          { status: 201 }
        );
      }
      return new Response(JSON.stringify({ state: 'closed' }), { status: 200 });
    });

    const createResp = await handleApiRequest(
      req('/api/tasks', {
        method: 'POST',
        headers: { 'X-Client-Id': 'creator-123456' },
        body: { title: 'Corrigir exemplo de laco while', module: 'python' },
      }),
      env,
      ctx,
      mockFetch
    );
    const created = await createResp.json();

    // Outro usuário não pode editar
    const foreignPatch = await handleApiRequest(
      req(`/api/tasks/${created.id}`, {
        method: 'PATCH',
        headers: { 'X-Client-Id': 'other-user-9999' },
        body: { title: 'Tentativa indevida' },
      }),
      env,
      ctx,
      mockFetch
    );
    expect(foreignPatch.status).toBe(403);

    // Criador não pode mudar status para in_progress
    const ownerStatus = await handleApiRequest(
      req(`/api/tasks/${created.id}`, {
        method: 'PATCH',
        headers: { 'X-Client-Id': 'creator-123456' },
        body: { status: 'in_progress' },
      }),
      env,
      ctx,
      mockFetch
    );
    expect(ownerStatus.status).toBe(403);

    // Admin aprova para in_progress -> cria Issue no GitHub em background
    const approveResp = await handleApiRequest(
      req(`/api/tasks/${created.id}`, {
        method: 'PATCH',
        headers: { 'X-Admin-Key': env.ADMIN_KEY },
        body: { status: 'in_progress' },
      }),
      env,
      ctx,
      mockFetch
    );
    expect(approveResp.status).toBe(200);
    await ctx.flush();

    expect(ghCalls).toHaveLength(1);
    expect(ghCalls[0].method).toBe('POST');
    expect(ghCalls[0].body.title).toBe('[Task - python] Corrigir exemplo de laco while');
    expect(env.DB._tasks[0].github_issue_number).toBe(77);

    // Admin conclui task -> fecha Issue #77
    const doneResp = await handleApiRequest(
      req(`/api/tasks/${created.id}`, {
        method: 'PATCH',
        headers: { 'X-Admin-Key': env.ADMIN_KEY },
        body: { status: 'done' },
      }),
      env,
      ctx,
      mockFetch
    );
    expect(doneResp.status).toBe(200);
    await ctx.flush();

    expect(ghCalls).toHaveLength(2);
    expect(ghCalls[1].method).toBe('PATCH');
    expect(ghCalls[1].url).toContain('/issues/77');
    expect(ghCalls[1].body).toEqual({ state: 'closed' });

    // Força bruta admin bloqueada após 2 falhas
    for (let i = 0; i < 2; i += 1) {
      const bad = await handleApiRequest(
        req('/api/admin/metrics', {
          headers: { 'X-Admin-Key': 'wrong-key', 'CF-Connecting-IP': '203.0.113.5' },
        }),
        env,
        ctx
      );
      expect(bad.status).toBe(403);
    }
    const locked = await handleApiRequest(
      req('/api/admin/metrics', {
        headers: { 'X-Admin-Key': env.ADMIN_KEY, 'CF-Connecting-IP': '203.0.113.5' },
      }),
      env,
      ctx
    );
    expect(locked.status).toBe(429);

    // Exclusão pelo criador
    const delResp = await handleApiRequest(
      req(`/api/tasks/${created.id}`, {
        method: 'DELETE',
        headers: { 'X-Client-Id': 'creator-123456' },
      }),
      env,
      ctx
    );
    expect(delResp.status).toBe(200);
    expect(await delResp.json()).toEqual({ deleted: true, id: created.id });
  });

  it('ingere métricas anônimas (sendBeacon text/plain e JSON), valida allowlist e agrega para admin', async () => {
    const env = makeEnv();
    const ctx = makeCtx();

    // Origin não autorizada -> 403
    const badOrigin = await handleApiRequest(
      req('/api/metrics', {
        method: 'POST',
        headers: { Origin: 'https://evil.example.com' },
        body: { event_type: 'tab_view', anon_id: 'usr_a1b2c3d4', meta: { tab: 'inicio' } },
      }),
      env,
      ctx
    );
    expect(badOrigin.status).toBe(403);

    // Payload > 2048 bytes -> 413
    const tooLarge = await handleApiRequest(
      req('/api/metrics', {
        method: 'POST',
        body: 'x'.repeat(2100),
      }),
      env,
      ctx
    );
    expect(tooLarge.status).toBe(413);

    // sendBeacon envia text/plain
    const m1 = await handleApiRequest(
      req('/api/metrics', {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain;charset=UTF-8' },
        body: JSON.stringify({
          event_type: 'tab_view',
          anon_id: 'usr_a1b2c3d4',
          meta: { tab: 'aulas', lang: 'pt' },
        }),
      }),
      env,
      ctx
    );
    expect(m1.status).toBe(201);

    const m2 = await handleApiRequest(
      req('/api/metrics', {
        method: 'POST',
        body: {
          event_type: 'playground_run',
          anon_id: 'usr_a1b2c3d4',
          meta: { success: false, error_type: 'SyntaxError', lang: 'es' },
        },
      }),
      env,
      ctx
    );
    expect(m2.status).toBe(201);

    // Sem chave admin -> 401
    const unauth = await handleApiRequest(req('/api/admin/metrics'), env, ctx);
    expect(unauth.status).toBe(401);

    // Admin autenticado recebe resumo agregado
    const summaryResp = await handleApiRequest(
      req('/api/admin/metrics?days=30', { headers: { 'X-Admin-Key': env.ADMIN_KEY } }),
      env,
      ctx
    );
    expect(summaryResp.status).toBe(200);
    const summary = await summaryResp.json();
    expect(summary).toEqual({
      total_events: 2,
      unique_users: 1,
      events_by_type: {
        tab_view: 1,
        lesson_completed: 0,
        playground_run: 1,
        certificate_issued: 0,
      },
      lessons_completed: {},
      tab_views: { aulas: 1 },
      playground_runs: {
        total: 1,
        success: 0,
        error: 1,
        errors_by_type: { SyntaxError: 1 },
      },
      certificates: {
        total: 0,
        by_track: {},
        by_language: {},
      },
    });
  });

  it('neutraliza menções, referências de issue e code fences no markdown do GitHub', () => {
    expect(sanitizeIssueTitle('Bug\ncom\r\tcontrole')).toBe('Bug com controle');
    const md = sanitizeIssueMarkdown('Olha @admin e #42 ```js\nalert(1)\n```');
    expect(md).toContain('@\u200badmin');
    expect(md).toContain('#\u200b42');
    expect(md).toContain('`\u200b``js');
  });
});
