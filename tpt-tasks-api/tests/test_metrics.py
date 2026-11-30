"""Testes automatizados do coletor de métricas anônimas e resumo administrativo."""

from __future__ import annotations

import json
import os
import sqlite3
import sys
from contextlib import closing
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

API_DIR = Path(__file__).resolve().parent.parent
if str(API_DIR) not in sys.path:
    sys.path.insert(0, str(API_DIR))

os.environ.setdefault("AUTO_WRITE_ENV", "false")
os.environ.setdefault("DB_PATH", ":memory:")

from config import ConfigurationError, PROD_CORS_ORIGINS, Settings, validate_settings  # noqa: E402
from main import create_app  # noqa: E402


def make_metrics_app(
    tmp_path: Path,
    *,
    app_env: str = "development",
    admin_key: str = "super-secret-admin-key-very-strong-1234",
    cors_origins: tuple[str, ...] = PROD_CORS_ORIGINS + ("http://localhost:5500",),
    trust_proxy_headers: bool = False,
    metrics_rate_limit_max: int = 30,
    metrics_rate_limit_window_seconds: int = 60,
    metrics_retention_days: int = 180,
    metrics_max_rows: int = 100_000,
    admin_fail_limit_max: int = 5,
):
    settings = Settings(
        app_env=app_env,
        port=3050,
        db_path=str(tmp_path / "metrics_test.db"),
        admin_key=admin_key,
        github_token="",
        cors_origins=cors_origins,
        trust_proxy_headers=trust_proxy_headers,
        metrics_rate_limit_max=metrics_rate_limit_max,
        metrics_rate_limit_window_seconds=metrics_rate_limit_window_seconds,
        metrics_retention_days=metrics_retention_days,
        metrics_max_rows=metrics_max_rows,
        admin_fail_limit_max=admin_fail_limit_max,
        admin_fail_window_seconds=900,
    )
    return create_app(settings)


def test_metrics_table_exists_and_wal_mode_active(tmp_path: Path) -> None:
    app = make_metrics_app(tmp_path)
    client = TestClient(app)
    health = client.get("/api/health")
    assert health.status_code == 200
    assert health.json() == {"status": "ok"}
    assert app.state.db.get_journal_mode() == "wal"

    with closing(sqlite3.connect(app.state.settings.db_path)) as conn:
        row = conn.execute(
            "SELECT name FROM sqlite_master WHERE type='table' AND name='metrics_events';"
        ).fetchone()
        assert row is not None


def test_post_metrics_accepts_all_allowed_events_json_and_beacon(tmp_path: Path) -> None:
    app = make_metrics_app(tmp_path)
    client = TestClient(app)
    origin = {"Origin": "https://lucascomercialk-arch.github.io"}

    r1 = client.post(
        "/api/metrics",
        json={"event_type": "tab_view", "anon_id": "usr_a1b2c3d4", "meta": {"tab": "aulas", "lang": "pt"}},
        headers=origin,
    )
    assert r1.status_code == 201
    assert r1.json()["status"] == "recorded"
    assert isinstance(r1.json()["id"], int)
    assert r1.headers.get("access-control-allow-origin") == "https://lucascomercialk-arch.github.io"

    # Simula navigator.sendBeacon enviando Blob text/plain
    beacon_payload = json.dumps(
        {
            "event_type": "lesson_completed",
            "anon_id": "usr_a1b2c3d4",
            "meta": {"track": "python", "lesson_id": "aula-1", "lang": "es"},
        }
    )
    r2 = client.post(
        "/api/metrics",
        content=beacon_payload.encode("utf-8"),
        headers={**origin, "Content-Type": "text/plain;charset=UTF-8"},
    )
    assert r2.status_code == 201

    r3 = client.post(
        "/api/metrics",
        json={
            "event_type": "playground_run",
            "anon_id": "usr_0011223344556677",
            "meta": {"success": True, "lang": "en"},
        },
        headers=origin,
    )
    assert r3.status_code == 201

    r4 = client.post(
        "/api/metrics",
        json={
            "event_type": "playground_run",
            "anon_id": "usr_0011223344556677",
            "meta": {"success": False, "error_type": "SyntaxError", "lang": "pt"},
        },
        headers=origin,
    )
    assert r4.status_code == 201

    r5 = client.post(
        "/api/metrics",
        json={
            "event_type": "certificate_issued",
            "anon_id": "usr_deadbeef12",
            "meta": {"track": "python", "lang": "en"},
        },
        headers=origin,
    )
    assert r5.status_code == 201


def test_post_metrics_strict_allowlist_and_anti_abuse_validation(tmp_path: Path) -> None:
    app = make_metrics_app(tmp_path)
    client = TestClient(app)

    # Evento fora da allowlist -> 422
    bad_event = client.post(
        "/api/metrics",
        json={"event_type": "arbitrary_hack", "anon_id": "usr_a1b2c3d4", "meta": {}},
    )
    assert bad_event.status_code == 422
    assert bad_event.json()["error"]["code"] == "validation_error"

    # anon_id fora do padrão ^usr_[a-f0-9]{8,16}$ -> 422
    for invalid_id in (
        "a1b2c3d4",
        "usr_short",
        "usr_ABCDEF12",
        "usr_" + ("a" * 17),
        "usr_a1b2c3d4\n",
        "usr_a1b2c3d4'; DROP TABLE metrics_events;--",
    ):
        resp = client.post(
            "/api/metrics",
            json={"event_type": "tab_view", "anon_id": invalid_id, "meta": {"tab": "inicio"}},
        )
        assert resp.status_code == 422, f"Esperado 422 para anon_id={invalid_id!r}"

    # Campo extra no topo -> 422
    extra_top = client.post(
        "/api/metrics",
        json={
            "event_type": "tab_view",
            "anon_id": "usr_a1b2c3d4",
            "meta": {"tab": "inicio"},
            "extra": "nope",
        },
    )
    assert extra_top.status_code == 422

    # Chaves não permitidas em meta (ex.: código-fonte ou nome do aluno) -> 422
    disallowed_code = client.post(
        "/api/metrics",
        json={
            "event_type": "playground_run",
            "anon_id": "usr_a1b2c3d4",
            "meta": {"success": True, "code": "print('secret')"},
        },
    )
    assert disallowed_code.status_code == 422

    disallowed_name = client.post(
        "/api/metrics",
        json={
            "event_type": "certificate_issued",
            "anon_id": "usr_a1b2c3d4",
            "meta": {"track": "python", "lang": "pt", "name": "Maria"},
        },
    )
    assert disallowed_name.status_code == 422

    # error_type quando success=True -> 422
    inconsistent_pg = client.post(
        "/api/metrics",
        json={
            "event_type": "playground_run",
            "anon_id": "usr_a1b2c3d4",
            "meta": {"success": True, "error_type": "SyntaxError"},
        },
    )
    assert inconsistent_pg.status_code == 422

    # Payload meta > 512 bytes -> 422
    oversized_meta = client.post(
        "/api/metrics",
        json={
            "event_type": "lesson_completed",
            "anon_id": "usr_a1b2c3d4",
            "meta": {"track": "python", "lesson_id": "aula-1", "junk": "x" * 600},
        },
    )
    assert oversized_meta.status_code == 422
    assert "512" in oversized_meta.json()["detail"]

    # Corpo bruto > 2048 bytes -> 413
    oversized_body = client.post(
        "/api/metrics",
        json={
            "event_type": "tab_view",
            "anon_id": "usr_a1b2c3d4",
            "meta": {"tab": "inicio", "padding": "A" * 2500},
        },
    )
    assert oversized_body.status_code == 413
    assert oversized_body.json()["error"]["code"] == "payload_too_large"


def test_post_metrics_enforces_origin_restriction(tmp_path: Path) -> None:
    app = make_metrics_app(
        tmp_path,
        app_env="production",
        admin_key="prod-secret-key-at-least-32-characters-ok",
        cors_origins=PROD_CORS_ORIGINS,
    )
    client = TestClient(app)

    blocked_evil = client.post(
        "/api/metrics",
        json={"event_type": "tab_view", "anon_id": "usr_a1b2c3d4", "meta": {"tab": "inicio"}},
        headers={"Origin": "https://evil.example.com"},
    )
    assert blocked_evil.status_code == 403
    assert blocked_evil.headers.get("access-control-allow-origin") is None

    blocked_local = client.post(
        "/api/metrics",
        json={"event_type": "tab_view", "anon_id": "usr_a1b2c3d4", "meta": {"tab": "inicio"}},
        headers={"Origin": "http://localhost:5500"},
    )
    assert blocked_local.status_code == 403

    allowed_prod = client.post(
        "/api/metrics",
        json={"event_type": "tab_view", "anon_id": "usr_a1b2c3d4", "meta": {"tab": "inicio"}},
        headers={"Origin": "https://lucascomercialk-arch.github.io"},
    )
    assert allowed_prod.status_code == 201


def test_post_metrics_rate_limit_by_ip_and_anon_id(tmp_path: Path) -> None:
    app = make_metrics_app(
        tmp_path,
        metrics_rate_limit_max=3,
        metrics_rate_limit_window_seconds=60,
        trust_proxy_headers=True,
    )
    client = TestClient(app, client=("127.0.0.1", 50000))

    # 1. Mesmo IP rotacionando anon_id -> bloqueado no 4º evento
    for i in range(3):
        resp = client.post(
            "/api/metrics",
            json={"event_type": "tab_view", "anon_id": f"usr_1111111{i}", "meta": {"tab": "inicio"}},
            headers={"CF-Connecting-IP": "198.51.100.20"},
        )
        assert resp.status_code == 201

    ip_limited = client.post(
        "/api/metrics",
        json={"event_type": "tab_view", "anon_id": "usr_11111119", "meta": {"tab": "inicio"}},
        headers={"CF-Connecting-IP": "198.51.100.20"},
    )
    assert ip_limited.status_code == 429
    assert ip_limited.json()["error"]["code"] == "rate_limit_exceeded"
    assert "Retry-After" in ip_limited.headers

    # 2. Mesmo anon_id rotacionando IP -> bloqueado no 4º evento
    for i in range(3):
        resp = client.post(
            "/api/metrics",
            json={"event_type": "tab_view", "anon_id": "usr_deadbeef", "meta": {"tab": "aulas"}},
            headers={"CF-Connecting-IP": f"203.0.113.{10 + i}"},
        )
        assert resp.status_code == 201

    anon_limited = client.post(
        "/api/metrics",
        json={"event_type": "tab_view", "anon_id": "usr_deadbeef", "meta": {"tab": "aulas"}},
        headers={"CF-Connecting-IP": "203.0.113.99"},
    )
    assert anon_limited.status_code == 429


def test_metrics_retention_and_max_rows_pruning(tmp_path: Path) -> None:
    app = make_metrics_app(tmp_path, metrics_retention_days=30, metrics_max_rows=100)
    db = app.state.db

    # Insere diretamente mais de 100 registros no SQLite e valida retenção temporal + max_rows
    with closing(sqlite3.connect(app.state.settings.db_path)) as conn:
        with conn:
            conn.execute(
                """
                INSERT INTO metrics_events (event_type, anon_id, meta_json, created_at)
                VALUES ('tab_view', 'usr_old00001', '{"tab":"inicio"}', datetime('now', '-60 days'));
                """
            )
            for i in range(105):
                conn.execute(
                    """
                    INSERT INTO metrics_events (event_type, anon_id, meta_json)
                    VALUES ('tab_view', ?, '{"tab":"aulas"}');
                    """,
                    (f"usr_{i:08x}",),
                )

    deleted = db.prune_metrics_events(retention_days=30, max_rows=100)
    assert deleted >= 6

    with closing(sqlite3.connect(app.state.settings.db_path)) as conn:
        total = conn.execute("SELECT COUNT(*) FROM metrics_events;").fetchone()[0]
        old_left = conn.execute(
            "SELECT COUNT(*) FROM metrics_events WHERE anon_id = 'usr_old00001';"
        ).fetchone()[0]
        assert total == 100
        assert old_left == 0


def test_metrics_config_validation_rejects_invalid_bounds(tmp_path: Path) -> None:
    base_kwargs = dict(
        port=3050,
        db_path=str(tmp_path / "cfg.db"),
        admin_key="super-secret-admin-key-very-strong-1234",
        cors_origins=PROD_CORS_ORIGINS,
    )
    with pytest.raises(ConfigurationError, match="METRICS_RATE_LIMIT_MAX"):
        validate_settings(Settings(**base_kwargs, metrics_rate_limit_max=0))
    with pytest.raises(ConfigurationError, match="METRICS_RATE_LIMIT_WINDOW_SECONDS"):
        validate_settings(Settings(**base_kwargs, metrics_rate_limit_window_seconds=0))
    with pytest.raises(ConfigurationError, match="METRICS_RETENTION_DAYS"):
        validate_settings(Settings(**base_kwargs, metrics_retention_days=0))
    with pytest.raises(ConfigurationError, match="METRICS_MAX_ROWS"):
        validate_settings(Settings(**base_kwargs, metrics_max_rows=50))


def test_admin_metrics_auth_lockout_and_aggregation(tmp_path: Path) -> None:
    admin_key = "super-secret-admin-key-very-strong-1234"
    app = make_metrics_app(
        tmp_path,
        admin_key=admin_key,
        admin_fail_limit_max=3,
        metrics_rate_limit_max=50,
    )
    client = TestClient(app, client=("198.51.100.55", 50000))

    # Sem X-Admin-Key -> 401
    no_key = client.get("/api/admin/metrics")
    assert no_key.status_code == 401
    assert no_key.json()["error"]["code"] == "unauthorized"

    # Popula eventos variados de 2 usuários distintos
    events = [
        {"event_type": "tab_view", "anon_id": "usr_aaaa1111", "meta": {"tab": "inicio", "lang": "pt"}},
        {"event_type": "tab_view", "anon_id": "usr_aaaa1111", "meta": {"tab": "aulas", "lang": "pt"}},
        {"event_type": "tab_view", "anon_id": "usr_bbbb2222", "meta": {"tab": "aulas", "lang": "es"}},
        {"event_type": "lesson_completed", "anon_id": "usr_aaaa1111", "meta": {"track": "python", "lesson_id": "aula-1", "lang": "pt"}},
        {"event_type": "lesson_completed", "anon_id": "usr_aaaa1111", "meta": {"track": "python", "lesson_id": "aula-2", "lang": "pt"}},
        {"event_type": "lesson_completed", "anon_id": "usr_bbbb2222", "meta": {"track": "python", "lesson_id": "aula-1", "lang": "es"}},
        {"event_type": "playground_run", "anon_id": "usr_aaaa1111", "meta": {"success": True, "lang": "pt"}},
        {"event_type": "playground_run", "anon_id": "usr_bbbb2222", "meta": {"success": False, "error_type": "SyntaxError", "lang": "es"}},
        {"event_type": "playground_run", "anon_id": "usr_bbbb2222", "meta": {"success": False, "error_type": "NameError", "lang": "es"}},
        {"event_type": "certificate_issued", "anon_id": "usr_aaaa1111", "meta": {"track": "python", "lang": "pt"}},
        {"event_type": "certificate_issued", "anon_id": "usr_bbbb2222", "meta": {"track": "python", "lang": "en"}},
    ]
    for ev in events:
        res = client.post("/api/metrics", json=ev)
        assert res.status_code == 201

    # Insere também um evento antigo (40 dias atrás) para validar filtro ?days=
    with closing(sqlite3.connect(app.state.settings.db_path)) as conn:
        with conn:
            conn.execute(
                """
                INSERT INTO metrics_events (event_type, anon_id, meta_json, created_at)
                VALUES ('tab_view', 'usr_cccc3333', '{"tab":"glossario"}', datetime('now', '-40 days'));
                """
            )

    # Consulta autenticada (tudo)
    resp = client.get("/api/admin/metrics", headers={"X-Admin-Key": admin_key})
    assert resp.status_code == 200
    summary = resp.json()
    assert summary["total_events"] == 12
    assert summary["unique_users"] == 3
    assert summary["events_by_type"] == {
        "tab_view": 4,
        "lesson_completed": 3,
        "playground_run": 3,
        "certificate_issued": 2,
    }
    assert summary["lessons_completed"] == {"aula-1": 2, "aula-2": 1}
    assert summary["tab_views"] == {"aulas": 2, "glossario": 1, "inicio": 1}
    assert summary["playground_runs"] == {
        "total": 3,
        "success": 1,
        "error": 2,
        "errors_by_type": {"SyntaxError": 1, "NameError": 1},
    }
    assert summary["certificates"] == {
        "total": 2,
        "by_track": {"python": 2},
        "by_language": {"pt": 1, "en": 1},
    }

    # Filtro ?days=7 exclui evento de 40 dias atrás
    resp_7d = client.get("/api/admin/metrics?days=7", headers={"X-Admin-Key": admin_key})
    assert resp_7d.status_code == 200
    s7 = resp_7d.json()
    assert s7["total_events"] == 11
    assert s7["unique_users"] == 2
    assert "glossario" not in s7["tab_views"]

    # Chave errada -> 403 e lockout 429 após exceder admin_fail_limit_max
    for idx in range(3):
        bad = client.get("/api/admin/metrics", headers={"X-Admin-Key": f"wrong-{idx}"})
        assert bad.status_code == 403
        assert bad.json()["error"]["code"] == "forbidden"

    locked = client.get("/api/admin/metrics", headers={"X-Admin-Key": admin_key})
    assert locked.status_code == 429
    assert locked.json()["error"]["code"] == "rate_limit_exceeded"
    assert "Retry-After" in locked.headers

