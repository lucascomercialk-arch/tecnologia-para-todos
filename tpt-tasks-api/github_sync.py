"""Integração assíncrona e segura com a API de Issues do GitHub."""

from __future__ import annotations

import asyncio
import logging
import random
import re
import time
from typing import Any, Optional

import httpx

from config import Settings
from database import TaskDatabase
from logging_utils import redact_text

logger = logging.getLogger("tpt.github_sync")

GITHUB_API_BASE = "https://api.github.com"
_GITHUB_TIMEOUT = httpx.Timeout(connect=5.0, read=10.0, write=5.0, pool=5.0)
_TITLE_CTRL_RE = re.compile(r"[\x00-\x1f\x7f]+")
_MENTION_RE = re.compile(r"(?<![A-Za-z0-9_])@([A-Za-z0-9-]+)")
_ISSUE_REF_RE = re.compile(r"(?<![A-Za-z0-9_])#(\d+)")


def _github_headers(token: str) -> dict[str, str]:
    return {
        "Authorization": f"Bearer {token}",
        "Accept": "application/vnd.github+json",
        "X-GitHub-Api-Version": "2022-11-28",
        "User-Agent": "tpt-tasks-api",
    }


def _sanitize_issue_title(raw_title: str) -> str:
    return _TITLE_CTRL_RE.sub(" ", str(raw_title or "")).strip()


def _sanitize_issue_markdown(raw_text: str) -> str:
    """Neutraliza @menções, referências #123 e escapes de bloco antes de publicar no GitHub."""
    text = str(raw_text or "").replace("\r\n", "\n").strip()
    if not text:
        return "_Sem descrição informada._"
    text = _MENTION_RE.sub("@\u200b\\1", text)
    text = _ISSUE_REF_RE.sub("#\u200b\\1", text)
    text = text.replace("```", "`\u200b``")
    return f"```text\n{text}\n```"


def _is_valid_github_url(raw_url: Any) -> bool:
    return isinstance(raw_url, str) and raw_url.startswith("https://github.com/")


def _get_header_ci(resp: Any, name: str) -> str:
    headers = getattr(resp, "headers", None)
    if not headers:
        return ""
    target = name.lower()
    for k, v in dict(headers).items():
        if str(k).lower() == target:
            return str(v).strip()
    return ""


def _compute_retry_delay(resp: Any, attempt: int, max_retry_wait: float) -> Optional[float]:
    """Calcula atraso para retry em 429/403 (rate limit) ou 5xx, limitado por max_retry_wait."""
    status_code = getattr(resp, "status_code", 0)
    retry_after_raw = _get_header_ci(resp, "retry-after")
    reset_raw = _get_header_ci(resp, "x-ratelimit-reset")
    remaining_raw = _get_header_ci(resp, "x-ratelimit-remaining")

    is_rate_limited = status_code == 429 or (
        status_code == 403 and (bool(retry_after_raw) or remaining_raw == "0")
    )
    if not is_rate_limited and status_code < 500:
        return None

    wait: Optional[float] = None
    if retry_after_raw:
        try:
            wait = max(0.0, float(retry_after_raw))
        except ValueError:
            wait = None
    elif reset_raw and is_rate_limited:
        try:
            wait = max(0.0, float(reset_raw) - time.time())
        except ValueError:
            wait = None

    if wait is None:
        base = 0.25 * (2**attempt)
        wait = base + random.uniform(0.0, 0.1)

    cap = max(0.0, float(max_retry_wait))
    return min(wait, cap)


async def _send_github_request(
    method: str,
    url: str,
    *,
    payload: dict[str, Any],
    settings: Settings,
    max_retry_wait: float = 2.0,
) -> Optional[httpx.Response]:
    """Executa requisição HTTP para o GitHub com backoff limitado e alerta para HTTP 401."""
    secrets_to_mask = tuple(getattr(settings, "admin_keys", ()) or ()) + (
        settings.admin_key,
        settings.github_token,
    )
    max_attempts = 2
    for attempt in range(max_attempts):
        try:
            async with httpx.AsyncClient(timeout=_GITHUB_TIMEOUT) as client:
                if method == "POST":
                    resp = await client.post(
                        url, json=payload, headers=_github_headers(settings.github_token)
                    )
                else:
                    resp = await client.patch(
                        url, json=payload, headers=_github_headers(settings.github_token)
                    )
        except httpx.TransportError as exc:
            if attempt + 1 < max_attempts:
                await asyncio.sleep(min(0.2, max(0.0, float(max_retry_wait))))
                continue
            logger.error(
                "Erro de transporte ao comunicar com GitHub API (%s): %s",
                method,
                redact_text(str(exc), secrets_to_mask),
            )
            return None
        except Exception as exc:  # pragma: no cover - proteção adicional contra erro inesperado
            logger.error(
                "Erro inesperado ao comunicar com GitHub API (%s): %s",
                method,
                redact_text(str(exc), secrets_to_mask),
            )
            return None

        if resp.status_code == 401:
            logger.error(
                "ALERTA: GitHub API retornou 401 Unauthorized (%s) — token expirado ou revogado.",
                url,
            )
            return resp

        delay = _compute_retry_delay(resp, attempt, max_retry_wait) if attempt + 1 < max_attempts else None
        if delay is not None:
            logger.warning(
                "GitHub API retornou %s (%s); tentando novamente em %.2fs.",
                resp.status_code,
                method,
                delay,
            )
            await asyncio.sleep(delay)
            continue
        return resp
    return None


async def create_github_issue_for_task(
    task: dict[str, Any],
    settings: Settings,
    db: TaskDatabase,
) -> None:
    """Abre uma Issue no GitHub para task moderada e salva número/URL no SQLite."""
    if not settings.github_token or not settings.github_repo:
        logger.debug("Sincronização com GitHub desativada (GITHUB_TOKEN ou GITHUB_REPO ausente).")
        return

    secrets_to_mask = tuple(getattr(settings, "admin_keys", ()) or ()) + (
        settings.admin_key,
        settings.github_token,
    )
    module = task["module"]
    safe_title = _sanitize_issue_title(task["title"])
    safe_desc_block = _sanitize_issue_markdown(task.get("description") or "")
    issue_title = f"[Task - {module}] {safe_title}"
    issue_body = (
        f"{safe_desc_block}\n\n"
        "---\n"
        f"- **Módulo:** `{module}`\n"
        f"- **Prioridade:** `{task['priority']}`\n"
        f"- **ID da Task:** `{task['id']}`\n"
        f"- **Criada em:** `{task['created_at']}`\n"
    )
    payload = {
        "title": issue_title,
        "body": issue_body,
        "labels": ["platform-task", module, "nao-verificado"],
    }
    url = f"{GITHUB_API_BASE}/repos/{settings.github_repo}/issues"

    resp = await _send_github_request("POST", url, payload=payload, settings=settings)
    if resp is None:
        return

    if resp.status_code == 201:
        data = resp.json()
        issue_number = data.get("number")
        issue_url = data.get("html_url")
        if issue_number and _is_valid_github_url(issue_url):
            db.set_github_issue(task["id"], int(issue_number), str(issue_url))
            logger.info("Issue #%s criada no GitHub para task %s", issue_number, task["id"])
        else:
            logger.error("Resposta 201 do GitHub sem number/html_url válido para task %s", task["id"])
    else:
        logger.error(
            "Falha ao criar Issue no GitHub para task %s: status=%s body=%s",
            task["id"],
            resp.status_code,
            redact_text(resp.text[:400], secrets_to_mask),
        )


async def close_github_issue(issue_number: int, settings: Settings) -> None:
    """Fecha no GitHub a Issue vinculada quando a task é marcada como 'done'."""
    if not settings.github_token or not settings.github_repo or not issue_number:
        return

    secrets_to_mask = tuple(getattr(settings, "admin_keys", ()) or ()) + (
        settings.admin_key,
        settings.github_token,
    )
    url = f"{GITHUB_API_BASE}/repos/{settings.github_repo}/issues/{int(issue_number)}"
    resp = await _send_github_request("PATCH", url, payload={"state": "closed"}, settings=settings)
    if resp is None:
        return

    if resp.status_code in (200, 201):
        logger.info("Issue #%s fechada no GitHub.", issue_number)
    else:
        logger.warning(
            "Não foi possível fechar Issue #%s no GitHub: status=%s body=%s",
            issue_number,
            resp.status_code,
            redact_text(resp.text[:300], secrets_to_mask),
        )
