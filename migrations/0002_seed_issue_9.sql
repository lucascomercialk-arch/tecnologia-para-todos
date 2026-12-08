-- Seed inicial idempotente da Issue #9 aberta no GitHub
INSERT OR IGNORE INTO tasks (
  id,
  title,
  module,
  description,
  priority,
  status,
  owner_id,
  github_issue_number,
  github_issue_url,
  created_at,
  updated_at
) VALUES (
  'e8470f49-946b-4945-b016-c00fcfce1e8e',
  'Adicionar conteudos de C++',
  'geral',
  'Adicionar conteúdos de C++ e possiveis exercicios de robotica também.',
  'baixa',
  'in_progress',
  'seed-github-issue-9',
  9,
  'https://github.com/lucascomercialk-arch/tecnologia-para-todos/issues/9',
  '2026-11-21T16:39:25.212164Z',
  '2026-11-21T16:39:25.212164Z'
);
