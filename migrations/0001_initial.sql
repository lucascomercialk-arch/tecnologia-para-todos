-- Schema inicial do banco D1 (tpt-tasks-db) para tasks, métricas anônimas e rate limiting

CREATE TABLE IF NOT EXISTS tasks (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL CHECK (length(title) BETWEEN 5 AND 120),
  module TEXT NOT NULL CHECK (module IN ('python', 'html', 'melhorias', 'geral', 'bug', 'glossario', 'playground')),
  description TEXT NOT NULL DEFAULT '' CHECK (length(description) <= 1000),
  priority TEXT NOT NULL DEFAULT 'normal' CHECK (priority IN ('baixa', 'normal', 'alta')),
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'in_progress', 'done')),
  owner_id TEXT NOT NULL,
  github_issue_number INTEGER,
  github_issue_url TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_tasks_module ON tasks(module);
CREATE INDEX IF NOT EXISTS idx_tasks_status ON tasks(status);
CREATE INDEX IF NOT EXISTS idx_tasks_created_at ON tasks(created_at DESC);

CREATE TABLE IF NOT EXISTS metrics_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  event_type TEXT NOT NULL CHECK (event_type IN ('tab_view', 'lesson_completed', 'playground_run', 'certificate_issued')),
  anon_id TEXT NOT NULL CHECK (length(anon_id) BETWEEN 12 AND 20),
  meta_json TEXT NOT NULL DEFAULT '{}' CHECK (length(CAST(meta_json AS BLOB)) <= 512),
  created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%d %H:%M:%S', 'now'))
);

CREATE INDEX IF NOT EXISTS idx_metrics_created_at ON metrics_events(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_metrics_event_type ON metrics_events(event_type);
CREATE INDEX IF NOT EXISTS idx_metrics_anon_id ON metrics_events(anon_id);

CREATE TABLE IF NOT EXISTS rate_limits (
  key TEXT PRIMARY KEY,
  count INTEGER NOT NULL,
  reset_at INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_rate_limits_reset_at ON rate_limits(reset_at);
