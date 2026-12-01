"""Camada de persistência SQLite (com WAL) para tasks da plataforma."""

from __future__ import annotations

import os
import sqlite3
import uuid
from contextlib import closing
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Optional

from schemas import (
    ALLOWED_METRIC_EVENTS,
    ALLOWED_MODULES,
    ALLOWED_PRIORITIES,
    ALLOWED_STATUSES,
)

PUBLIC_COLUMNS = (
    "id",
    "title",
    "module",
    "description",
    "priority",
    "status",
    "github_issue_number",
    "github_issue_url",
    "created_at",
    "updated_at",
)

UPDATABLE_FIELDS = ("title", "module", "description", "priority", "status")


def _utc_now_iso() -> str:
    return datetime.now(timezone.utc).isoformat().replace("+00:00", "Z")


def to_public_task(row: sqlite3.Row | dict[str, Any]) -> dict[str, Any]:
    """Converte uma linha do banco para dicionário público, omitindo owner_id."""
    data = dict(row)
    return {col: data.get(col) for col in PUBLIC_COLUMNS}


class TaskDatabase:
    """Repositório SQLite com WAL habilitado e restrições de integridade."""

    def __init__(self, db_path: str) -> None:
        self.db_path = db_path
        if db_path != ":memory:":
            Path(db_path).parent.mkdir(parents=True, exist_ok=True)

    def _connect(self) -> sqlite3.Connection:
        conn = sqlite3.connect(self.db_path, timeout=10.0)
        conn.row_factory = sqlite3.Row
        conn.execute("PRAGMA journal_mode=WAL;")
        conn.execute("PRAGMA synchronous=NORMAL;")
        conn.execute("PRAGMA busy_timeout=5000;")
        conn.execute("PRAGMA foreign_keys=ON;")
        conn.execute("PRAGMA temp_store=MEMORY;")
        return conn

    def init_db(self) -> None:
        """Cria a tabela tasks, CHECK constraints e índices caso ainda não existam."""
        modules_sql = ", ".join(f"'{m}'" for m in ALLOWED_MODULES)
        priorities_sql = ", ".join(f"'{p}'" for p in ALLOWED_PRIORITIES)
        statuses_sql = ", ".join(f"'{s}'" for s in ALLOWED_STATUSES)
        metric_events_sql = ", ".join(f"'{e}'" for e in ALLOWED_METRIC_EVENTS)

        with closing(self._connect()) as conn:
            with conn:
                conn.execute(
                    f"""
                    CREATE TABLE IF NOT EXISTS tasks (
                        id TEXT PRIMARY KEY,
                        title TEXT NOT NULL CHECK (length(title) BETWEEN 5 AND 120),
                        module TEXT NOT NULL CHECK (module IN ({modules_sql})),
                        description TEXT NOT NULL DEFAULT '' CHECK (length(description) <= 1000),
                        priority TEXT NOT NULL DEFAULT 'normal' CHECK (priority IN ({priorities_sql})),
                        status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ({statuses_sql})),
                        owner_id TEXT NOT NULL,
                        github_issue_number INTEGER,
                        github_issue_url TEXT,
                        created_at TEXT NOT NULL,
                        updated_at TEXT NOT NULL
                    );
                    """
                )
                conn.execute("CREATE INDEX IF NOT EXISTS idx_tasks_module ON tasks(module);")
                conn.execute("CREATE INDEX IF NOT EXISTS idx_tasks_status ON tasks(status);")
                conn.execute(
                    "CREATE INDEX IF NOT EXISTS idx_tasks_created_at ON tasks(created_at DESC);"
                )
                conn.execute(
                    f"""
                    CREATE TABLE IF NOT EXISTS metrics_events (
                        id INTEGER PRIMARY KEY AUTOINCREMENT,
                        event_type TEXT NOT NULL CHECK (event_type IN ({metric_events_sql})),
                        anon_id TEXT NOT NULL CHECK (length(anon_id) BETWEEN 12 AND 20),
                        meta_json TEXT NOT NULL DEFAULT '{{}}' CHECK (length(CAST(meta_json AS BLOB)) <= 512),
                        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
                    );
                    """
                )
                conn.execute(
                    "CREATE INDEX IF NOT EXISTS idx_metrics_created_at ON metrics_events(created_at DESC);"
                )
                conn.execute(
                    "CREATE INDEX IF NOT EXISTS idx_metrics_event_type ON metrics_events(event_type);"
                )
                conn.execute(
                    "CREATE INDEX IF NOT EXISTS idx_metrics_anon_id ON metrics_events(anon_id);"
                )

        if self.db_path != ":memory:" and os.name == "posix":
            db_file = Path(self.db_path)
            if db_file.exists():
                try:
                    os.chmod(db_file, 0o600)
                except OSError:
                    pass

    def get_journal_mode(self) -> str:
        """Retorna o modo de journal ativo no SQLite (ex.: 'wal')."""
        with closing(self._connect()) as conn:
            row = conn.execute("PRAGMA journal_mode;").fetchone()
            return str(row[0]).lower() if row else "unknown"

    def check_health(self) -> tuple[bool, str]:
        """Executa consulta rápida de integridade no SQLite e retorna (saudavel, journal_mode)."""
        try:
            with closing(self._connect()) as conn:
                conn.execute("SELECT 1;").fetchone()
                row = conn.execute("PRAGMA journal_mode;").fetchone()
                mode = str(row[0]).lower() if row else "unknown"
                return True, mode
        except sqlite3.Error:
            return False, "error"

    def list_tasks(
        self,
        module: Optional[str] = None,
        status: Optional[str] = None,
        limit: int = 100,
        offset: int = 0,
    ) -> list[dict[str, Any]]:
        """Lista tasks públicas com filtros opcionais e paginação segura."""
        clauses: list[str] = []
        params: list[Any] = []
        if module:
            clauses.append("module = ?")
            params.append(module.strip().lower())
        if status:
            clauses.append("status = ?")
            params.append(status.strip().lower())

        where_sql = f"WHERE {' AND '.join(clauses)}" if clauses else ""
        cols_sql = ", ".join(PUBLIC_COLUMNS)
        sql = f"SELECT {cols_sql} FROM tasks {where_sql} ORDER BY created_at DESC LIMIT ? OFFSET ?;"
        params.extend([int(limit), int(offset)])

        with closing(self._connect()) as conn:
            rows = conn.execute(sql, params).fetchall()
            return [to_public_task(r) for r in rows]

    def get_task_raw(self, task_id: str) -> Optional[dict[str, Any]]:
        """Retorna o registro completo (incluindo owner_id) para checagem interna."""
        with closing(self._connect()) as conn:
            row = conn.execute("SELECT * FROM tasks WHERE id = ?;", (task_id,)).fetchone()
            return dict(row) if row else None

    def count_open_tasks(self) -> int:
        """Conta quantas tasks ainda não foram concluídas (status != 'done')."""
        with closing(self._connect()) as conn:
            row = conn.execute("SELECT COUNT(*) FROM tasks WHERE status != 'done';").fetchone()
            return int(row[0]) if row else 0

    def count_approved_open_tasks(self) -> int:
        """Conta tasks aprovadas/em andamento ou já sincronizadas que continuam abertas."""
        with closing(self._connect()) as conn:
            row = conn.execute(
                """
                SELECT COUNT(*) FROM tasks
                WHERE status = 'in_progress'
                   OR (github_issue_number IS NOT NULL AND status != 'done');
                """
            ).fetchone()
            return int(row[0]) if row else 0

    def create_task(
        self,
        title: str,
        module: str,
        description: str,
        priority: str,
        owner_id: str,
    ) -> dict[str, Any]:
        """Insere uma nova task e retorna sua representação pública."""
        task_id = str(uuid.uuid4())
        now = _utc_now_iso()
        with closing(self._connect()) as conn:
            with conn:
                conn.execute(
                    """
                    INSERT INTO tasks (
                        id, title, module, description, priority, status,
                        owner_id, github_issue_number, github_issue_url,
                        created_at, updated_at
                    ) VALUES (?, ?, ?, ?, ?, 'pending', ?, NULL, NULL, ?, ?);
                    """,
                    (task_id, title, module, description, priority, owner_id, now, now),
                )
            row = conn.execute(
                f"SELECT {', '.join(PUBLIC_COLUMNS)} FROM tasks WHERE id = ?;",
                (task_id,),
            ).fetchone()
            return to_public_task(row)

    def update_task(self, task_id: str, fields: dict[str, Any]) -> Optional[dict[str, Any]]:
        """Atualiza campos permitidos de uma task e retorna o registro público."""
        updates = {k: v for k, v in fields.items() if k in UPDATABLE_FIELDS}
        if not updates:
            raw = self.get_task_raw(task_id)
            return to_public_task(raw) if raw else None

        updates["updated_at"] = _utc_now_iso()
        assignments = ", ".join(f"{col} = ?" for col in updates)
        params = list(updates.values()) + [task_id]

        with closing(self._connect()) as conn:
            with conn:
                cursor = conn.execute(
                    f"UPDATE tasks SET {assignments} WHERE id = ?;",
                    params,
                )
                if cursor.rowcount == 0:
                    return None
            row = conn.execute(
                f"SELECT {', '.join(PUBLIC_COLUMNS)} FROM tasks WHERE id = ?;",
                (task_id,),
            ).fetchone()
            return to_public_task(row) if row else None

    def set_github_issue(self, task_id: str, issue_number: int, issue_url: str) -> None:
        """Grava o número e a URL da Issue criada no GitHub."""
        now = _utc_now_iso()
        with closing(self._connect()) as conn:
            with conn:
                conn.execute(
                    """
                    UPDATE tasks
                    SET github_issue_number = ?, github_issue_url = ?, updated_at = ?
                    WHERE id = ?;
                    """,
                    (issue_number, issue_url, now, task_id),
                )

    def delete_task(self, task_id: str) -> bool:
        """Remove uma task pelo ID. Retorna True se alguma linha foi apagada."""
        with closing(self._connect()) as conn:
            with conn:
                cursor = conn.execute("DELETE FROM tasks WHERE id = ?;", (task_id,))
                return cursor.rowcount > 0

    @staticmethod
    def _prune_metrics_locked(
        conn: sqlite3.Connection,
        retention_days: int,
        max_rows: int,
    ) -> int:
        """Remove registros de métricas antigos e limita o total de linhas no banco."""
        deleted = 0
        if retention_days > 0:
            cur_age = conn.execute(
                "DELETE FROM metrics_events WHERE created_at < datetime('now', ?);",
                (f"-{int(retention_days)} days",),
            )
            deleted += max(0, cur_age.rowcount)

        if max_rows > 0:
            cur_cap = conn.execute(
                """
                DELETE FROM metrics_events
                WHERE id <= (
                    SELECT id FROM metrics_events
                    ORDER BY id DESC
                    LIMIT 1 OFFSET ?
                );
                """,
                (int(max_rows),),
            )
            deleted += max(0, cur_cap.rowcount)
        return deleted

    def prune_metrics_events(
        self,
        retention_days: int = 180,
        max_rows: int = 100_000,
    ) -> int:
        """Executa limpeza por retenção temporal e limite máximo de linhas."""
        with closing(self._connect()) as conn:
            with conn:
                return self._prune_metrics_locked(conn, retention_days, max_rows)

    def record_metric_event(
        self,
        event_type: str,
        anon_id: str,
        meta_json: str,
        *,
        retention_days: int = 180,
        max_rows: int = 100_000,
    ) -> int:
        """Registra um evento anônimo de métrica e aplica retenção em transação única."""
        with closing(self._connect()) as conn:
            with conn:
                cursor = conn.execute(
                    """
                    INSERT INTO metrics_events (event_type, anon_id, meta_json)
                    VALUES (?, ?, ?);
                    """,
                    (event_type, anon_id, meta_json),
                )
                event_id = int(cursor.lastrowid or 0)
                self._prune_metrics_locked(conn, retention_days, max_rows)
                return event_id

    def get_metrics_summary(self, days: Optional[int] = None) -> dict[str, Any]:
        """Retorna resumo agregado das métricas usando consultas SQLite parametrizadas."""
        base_clauses: list[str] = []
        base_params: list[Any] = []
        if days is not None:
            base_clauses.append("created_at >= datetime('now', ?)")
            base_params.append(f"-{int(days)} days")

        def _where_clause(*extra_clauses: str) -> tuple[str, list[Any]]:
            clauses = [*base_clauses, *extra_clauses]
            sql = f"WHERE {' AND '.join(clauses)}" if clauses else ""
            return sql, list(base_params)

        events_by_type = {ev: 0 for ev in ALLOWED_METRIC_EVENTS}
        lessons_completed: dict[str, int] = {}
        tab_views: dict[str, int] = {}
        pg_success = 0
        pg_error = 0
        errors_by_type: dict[str, int] = {}
        cert_total = 0
        cert_by_track: dict[str, int] = {}
        cert_by_language: dict[str, int] = {}

        with closing(self._connect()) as conn:
            where_all, params_all = _where_clause()
            totals_row = conn.execute(
                f"""
                SELECT COUNT(*) AS total_events, COUNT(DISTINCT anon_id) AS unique_users
                FROM metrics_events
                {where_all};
                """,
                params_all,
            ).fetchone()
            total_events = int(totals_row["total_events"]) if totals_row else 0
            unique_users = int(totals_row["unique_users"]) if totals_row else 0

            type_rows = conn.execute(
                f"""
                SELECT event_type, COUNT(*) AS cnt
                FROM metrics_events
                {where_all}
                GROUP BY event_type;
                """,
                params_all,
            ).fetchall()
            for row in type_rows:
                ev = str(row["event_type"])
                events_by_type[ev] = int(row["cnt"])

            where_lesson, params_lesson = _where_clause("event_type = ?")
            lesson_rows = conn.execute(
                f"""
                SELECT json_extract(meta_json, '$.lesson_id') AS lesson_id, COUNT(*) AS cnt
                FROM metrics_events
                {where_lesson}
                GROUP BY lesson_id
                ORDER BY cnt DESC, lesson_id ASC;
                """,
                [*params_lesson, "lesson_completed"],
            ).fetchall()
            for row in lesson_rows:
                lesson_id = row["lesson_id"]
                if lesson_id:
                    lessons_completed[str(lesson_id)] = int(row["cnt"])

            where_tab, params_tab = _where_clause("event_type = ?")
            tab_rows = conn.execute(
                f"""
                SELECT json_extract(meta_json, '$.tab') AS tab_name, COUNT(*) AS cnt
                FROM metrics_events
                {where_tab}
                GROUP BY tab_name
                ORDER BY cnt DESC, tab_name ASC;
                """,
                [*params_tab, "tab_view"],
            ).fetchall()
            for row in tab_rows:
                tab_name = row["tab_name"]
                if tab_name:
                    tab_views[str(tab_name)] = int(row["cnt"])

            where_pg, params_pg = _where_clause("event_type = ?")
            pg_rows = conn.execute(
                f"""
                SELECT
                    json_extract(meta_json, '$.success') AS success_flag,
                    json_extract(meta_json, '$.error_type') AS error_type,
                    COUNT(*) AS cnt
                FROM metrics_events
                {where_pg}
                GROUP BY success_flag, error_type;
                """,
                [*params_pg, "playground_run"],
            ).fetchall()
            for row in pg_rows:
                cnt = int(row["cnt"])
                is_ok = row["success_flag"] in (1, True, "true")
                if is_ok:
                    pg_success += cnt
                else:
                    pg_error += cnt
                    err_type = row["error_type"]
                    if err_type:
                        key = str(err_type)
                        errors_by_type[key] = errors_by_type.get(key, 0) + cnt

            where_cert, params_cert = _where_clause("event_type = ?")
            cert_rows = conn.execute(
                f"""
                SELECT
                    json_extract(meta_json, '$.track') AS track_name,
                    json_extract(meta_json, '$.lang') AS lang_name,
                    COUNT(*) AS cnt
                FROM metrics_events
                {where_cert}
                GROUP BY track_name, lang_name;
                """,
                [*params_cert, "certificate_issued"],
            ).fetchall()
            for row in cert_rows:
                cnt = int(row["cnt"])
                cert_total += cnt
                if row["track_name"]:
                    tr = str(row["track_name"])
                    cert_by_track[tr] = cert_by_track.get(tr, 0) + cnt
                if row["lang_name"]:
                    lg = str(row["lang_name"])
                    cert_by_language[lg] = cert_by_language.get(lg, 0) + cnt

        return {
            "total_events": total_events,
            "unique_users": unique_users,
            "events_by_type": events_by_type,
            "lessons_completed": lessons_completed,
            "tab_views": tab_views,
            "playground_runs": {
                "total": pg_success + pg_error,
                "success": pg_success,
                "error": pg_error,
                "errors_by_type": errors_by_type,
            },
            "certificates": {
                "total": cert_total,
                "by_track": cert_by_track,
                "by_language": cert_by_language,
            },
        }
