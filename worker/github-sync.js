/**
 * Integração assíncrona e segura com a API de Issues do GitHub.
 */

const GITHUB_API_BASE = 'https://api.github.com';
const TITLE_CTRL_RE = /[\x00-\x1f\x7f]+/g;
const MENTION_RE = /(?<![A-Za-z0-9_])@([A-Za-z0-9-]+)/g;
const ISSUE_REF_RE = /(?<![A-Za-z0-9_])#(\d+)/g;

export function sanitizeIssueTitle(rawTitle) {
  return String(rawTitle || '').replace(TITLE_CTRL_RE, ' ').trim();
}

export function sanitizeIssueMarkdown(rawText) {
  const text = String(rawText || '').replace(/\r\n/g, '\n').trim();
  if (!text) return '_Sem descrição informada._';
  const safe = text
    .replace(MENTION_RE, '@\u200b$1')
    .replace(ISSUE_REF_RE, '#\u200b$1')
    .replace(/```/g, '`\u200b``');
  return `\`\`\`text\n${safe}\n\`\`\``;
}

export function isValidGitHubUrl(rawUrl) {
  return typeof rawUrl === 'string' && rawUrl.startsWith('https://github.com/');
}

function githubHeaders(token) {
  return {
    Authorization: `Bearer ${token}`,
    Accept: 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28',
    'User-Agent': 'tpt-tasks-api',
    'Content-Type': 'application/json',
  };
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function computeRetryDelayMs(resp, attempt, maxRetryWaitMs = 2000) {
  const status = resp.status;
  const retryAfterRaw = (resp.headers.get('retry-after') || '').trim();
  const remainingRaw = (resp.headers.get('x-ratelimit-remaining') || '').trim();
  const resetRaw = (resp.headers.get('x-ratelimit-reset') || '').trim();

  const isRateLimited =
    status === 429 || (status === 403 && (Boolean(retryAfterRaw) || remainingRaw === '0'));
  if (!isRateLimited && status < 500) return null;

  let waitMs = null;
  if (retryAfterRaw && !Number.isNaN(Number(retryAfterRaw))) {
    waitMs = Math.max(0, Number(retryAfterRaw) * 1000);
  } else if (isRateLimited && resetRaw && !Number.isNaN(Number(resetRaw))) {
    waitMs = Math.max(0, Number(resetRaw) * 1000 - Date.now());
  }

  if (waitMs === null) {
    waitMs = 250 * 2 ** attempt;
  }
  return Math.min(waitMs, maxRetryWaitMs);
}

async function sendGitHubRequest(method, url, payload, token, fetchImpl = fetch) {
  const maxAttempts = 2;
  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    let resp;
    try {
      resp = await fetchImpl(url, {
        method,
        headers: githubHeaders(token),
        body: JSON.stringify(payload),
      });
    } catch (err) {
      if (attempt + 1 < maxAttempts) {
        await sleep(200);
        continue;
      }
      console.error('Erro de transporte ao comunicar com GitHub API:', String(err?.message || err));
      return null;
    }

    if (resp.status === 401) {
      console.error('ALERTA: GitHub API retornou 401 Unauthorized — token expirado ou revogado.');
      return resp;
    }

    if (attempt + 1 < maxAttempts) {
      const delayMs = computeRetryDelayMs(resp, attempt);
      if (delayMs !== null) {
        await sleep(delayMs);
        continue;
      }
    }
    return resp;
  }
  return null;
}

export async function createGitHubIssueForTask(task, env, fetchImpl = fetch) {
  const token = env && typeof env.GITHUB_TOKEN === 'string' ? env.GITHUB_TOKEN.trim() : '';
  const repo = env && typeof env.GITHUB_REPO === 'string' ? env.GITHUB_REPO.trim() : '';
  if (!token || !repo || !env.DB) return;

  const moduleName = task.module;
  const safeTitle = sanitizeIssueTitle(task.title);
  const safeDescBlock = sanitizeIssueMarkdown(task.description || '');
  const issueTitle = `[Task - ${moduleName}] ${safeTitle}`;
  const issueBody =
    `${safeDescBlock}\n\n` +
    '---\n' +
    `- **Módulo:** \`${moduleName}\`\n` +
    `- **Prioridade:** \`${task.priority}\`\n` +
    `- **ID da Task:** \`${task.id}\`\n` +
    `- **Criada em:** \`${task.created_at}\`\n`;

  const payload = {
    title: issueTitle,
    body: issueBody,
    labels: ['platform-task', moduleName, 'nao-verificado'],
  };

  const url = `${GITHUB_API_BASE}/repos/${repo}/issues`;
  const resp = await sendGitHubRequest('POST', url, payload, token, fetchImpl);
  if (!resp) return;

  if (resp.status === 201) {
    const data = await resp.json();
    const issueNumber = Number(data?.number);
    const issueUrl = data?.html_url;
    if (Number.isInteger(issueNumber) && issueNumber > 0 && isValidGitHubUrl(issueUrl)) {
      const now = new Date().toISOString();
      await env.DB.prepare(
        'UPDATE tasks SET github_issue_number = ?, github_issue_url = ?, updated_at = ? WHERE id = ?;'
      )
        .bind(issueNumber, issueUrl, now, task.id)
        .run();
      console.log(`Issue #${issueNumber} criada no GitHub para task ${task.id}`);
    } else {
      console.error(`Resposta 201 do GitHub sem number/html_url válido para task ${task.id}`);
    }
  } else {
    console.error(`Falha ao criar Issue no GitHub para task ${task.id}: status=${resp.status}`);
  }
}

export async function closeGitHubIssue(issueNumber, env, fetchImpl = fetch) {
  const token = env && typeof env.GITHUB_TOKEN === 'string' ? env.GITHUB_TOKEN.trim() : '';
  const repo = env && typeof env.GITHUB_REPO === 'string' ? env.GITHUB_REPO.trim() : '';
  const num = Number(issueNumber);
  if (!token || !repo || !Number.isInteger(num) || num <= 0) return;

  const url = `${GITHUB_API_BASE}/repos/${repo}/issues/${num}`;
  const resp = await sendGitHubRequest('PATCH', url, { state: 'closed' }, token, fetchImpl);
  if (!resp) return;

  if (resp.status === 200 || resp.status === 201) {
    console.log(`Issue #${num} fechada no GitHub.`);
  } else {
    console.warn(`Não foi possível fechar Issue #${num} no GitHub: status=${resp.status}`);
  }
}
