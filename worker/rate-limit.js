/**
 * Rate limiter persistente apoiado no Cloudflare D1 (tabela rate_limits).
 */

function nowSeconds(nowMs = Date.now()) {
  return Math.floor(nowMs / 1000);
}

export async function checkAndRecordKeys(db, keys, maxRequests, windowSeconds, nowMs = Date.now()) {
  const now = nowSeconds(nowMs);
  const limit = Math.max(1, Number(maxRequests) || 1);
  const windowSec = Math.max(1, Number(windowSeconds) || 60);
  const uniqueKeys = [...new Set(keys.filter(Boolean))];

  if (uniqueKeys.length === 0) {
    return { allowed: true, retryAfter: 0 };
  }

  let retryAfter = 0;
  for (const key of uniqueKeys) {
    const row = await db
      .prepare('SELECT count, reset_at FROM rate_limits WHERE key = ?;')
      .bind(key)
      .first();

    if (row && Number(row.reset_at) > now && Number(row.count) >= limit) {
      const wait = Math.max(1, Number(row.reset_at) - now);
      retryAfter = Math.max(retryAfter, wait);
    }
  }

  if (retryAfter > 0) {
    return { allowed: false, retryAfter };
  }

  const nextReset = now + windowSec;
  for (const key of uniqueKeys) {
    await db
      .prepare(
        `INSERT INTO rate_limits (key, count, reset_at) VALUES (?, 1, ?)
         ON CONFLICT(key) DO UPDATE SET
           count = CASE WHEN reset_at <= ? THEN 1 ELSE count + 1 END,
           reset_at = CASE WHEN reset_at <= ? THEN ? ELSE reset_at END;`
      )
      .bind(key, nextReset, now, now, nextReset)
      .run();
  }

  // Poda oportunista de chaves expiradas
  await db.prepare('DELETE FROM rate_limits WHERE reset_at <= ?;').bind(now).run();

  return { allowed: true, retryAfter: 0 };
}

export async function isLimited(db, key, maxRequests, nowMs = Date.now()) {
  if (!key) return { limited: false, retryAfter: 0 };
  const now = nowSeconds(nowMs);
  const limit = Math.max(1, Number(maxRequests) || 1);

  const row = await db
    .prepare('SELECT count, reset_at FROM rate_limits WHERE key = ?;')
    .bind(key)
    .first();

  if (!row || Number(row.reset_at) <= now) {
    return { limited: false, retryAfter: 0 };
  }
  if (Number(row.count) >= limit) {
    return { limited: true, retryAfter: Math.max(1, Number(row.reset_at) - now) };
  }
  return { limited: false, retryAfter: 0 };
}

export async function recordHit(db, key, windowSeconds, nowMs = Date.now()) {
  if (!key) return;
  const now = nowSeconds(nowMs);
  const windowSec = Math.max(1, Number(windowSeconds) || 60);
  const nextReset = now + windowSec;

  await db
    .prepare(
      `INSERT INTO rate_limits (key, count, reset_at) VALUES (?, 1, ?)
       ON CONFLICT(key) DO UPDATE SET
         count = CASE WHEN reset_at <= ? THEN 1 ELSE count + 1 END,
         reset_at = CASE WHEN reset_at <= ? THEN ? ELSE reset_at END;`
    )
    .bind(key, nextReset, now, now, nextReset)
    .run();
}
