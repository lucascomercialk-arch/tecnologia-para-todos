/**
 * Utilitários de segurança HTTP, comparação em tempo constante e respostas padronizadas.
 */

const REQUEST_ID_RE = /^[A-Za-z0-9._-]{1,64}$/;
const IPV4_OR_V6_RE = /^[0-9a-fA-F:.]{2,45}$/;
const encoder = new TextEncoder();

export async function constantTimeEqual(a, b) {
  if (typeof a !== 'string' || typeof b !== 'string') return false;
  const [hashA, hashB] = await Promise.all([
    crypto.subtle.digest('SHA-256', encoder.encode(a)),
    crypto.subtle.digest('SHA-256', encoder.encode(b)),
  ]);
  const bytesA = new Uint8Array(hashA);
  const bytesB = new Uint8Array(hashB);
  let diff = 0;
  for (let i = 0; i < bytesA.length; i += 1) {
    diff |= bytesA[i] ^ bytesB[i];
  }
  return diff === 0 && a.length === b.length;
}

export function getAdminKeys(env) {
  const keys = [];
  if (env && typeof env.ADMIN_KEY === 'string' && env.ADMIN_KEY.trim()) {
    keys.push(env.ADMIN_KEY.trim());
  }
  if (env && typeof env.ADMIN_KEYS === 'string' && env.ADMIN_KEYS.trim()) {
    for (const part of env.ADMIN_KEYS.split(',')) {
      const cleaned = part.trim();
      if (cleaned && !keys.includes(cleaned)) {
        keys.push(cleaned);
      }
    }
  }
  return keys;
}

export async function isAdminRequest(xAdminKey, env) {
  if (typeof xAdminKey !== 'string' || !xAdminKey.trim()) return false;
  const candidate = xAdminKey.trim();
  const keys = getAdminKeys(env);
  if (keys.length === 0) return false;
  let matched = false;
  for (const key of keys) {
    if (await constantTimeEqual(candidate, key)) {
      matched = true;
    }
  }
  return matched;
}

export async function isAuthorized(taskRaw, xClientId, xAdminKey, env) {
  if (await isAdminRequest(xAdminKey, env)) return true;
  if (
    typeof xClientId === 'string' &&
    xClientId.trim() &&
    taskRaw &&
    typeof taskRaw.owner_id === 'string' &&
    taskRaw.owner_id
  ) {
    return constantTimeEqual(xClientId.trim(), taskRaw.owner_id);
  }
  return false;
}

export function extractClientIp(request) {
  const raw = (request.headers.get('CF-Connecting-IP') || '').trim();
  if (raw && IPV4_OR_V6_RE.test(raw)) {
    return raw;
  }
  return 'unknown';
}

export function resolveRequestId(request) {
  const raw = (request.headers.get('X-Request-Id') || '').trim();
  if (raw && REQUEST_ID_RE.test(raw)) {
    return raw;
  }
  return crypto.randomUUID().replace(/-/g, '');
}

export function applySecurityHeaders(response, requestId) {
  const headers = response.headers;
  if (!headers.has('X-Content-Type-Options')) headers.set('X-Content-Type-Options', 'nosniff');
  if (!headers.has('X-Frame-Options')) headers.set('X-Frame-Options', 'DENY');
  if (!headers.has('Referrer-Policy')) headers.set('Referrer-Policy', 'no-referrer');
  if (!headers.has('Cache-Control')) headers.set('Cache-Control', 'no-store');
  if (!headers.has('Content-Security-Policy')) {
    headers.set('Content-Security-Policy', "default-src 'none'; frame-ancestors 'none'");
  }
  if (!headers.has('Permissions-Policy')) headers.set('Permissions-Policy', '()');
  if (!headers.has('Cross-Origin-Resource-Policy')) {
    headers.set('Cross-Origin-Resource-Policy', 'same-site');
  }
  if (!headers.has('Strict-Transport-Security')) {
    headers.set('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  }
  if (requestId) {
    headers.set('X-Request-Id', requestId);
  }
  return response;
}

export function makeJsonResponse(status, body, requestId, extraHeaders = {}) {
  const headers = new Headers({
    'Content-Type': 'application/json; charset=utf-8',
    ...extraHeaders,
  });
  const response = new Response(JSON.stringify(body), { status, headers });
  return applySecurityHeaders(response, requestId);
}

export function makeErrorResponse(
  status,
  code,
  message,
  requestId,
  { fields = null, headers = {} } = {}
) {
  const errorBody = {
    code,
    message,
    request_id: requestId,
  };
  if (fields !== null && fields !== undefined) {
    errorBody.fields = fields;
  }
  return makeJsonResponse(status, { error: errorBody, detail: message }, requestId, headers);
}
