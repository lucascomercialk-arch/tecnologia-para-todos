# Política de Segurança — Tecnologia para Todos

## Relato de Vulnerabilidades

Se você identificar uma vulnerabilidade de segurança nesta plataforma ou na sua API (`/api/*`):

1. **Não abra uma Issue pública** nem divulgue detalhes de exploração antes da correção.
2. Utilize o recurso **Private Vulnerability Reporting** (aba *Security → Advisories* deste repositório no GitHub) ou entre em contato diretamente com o mantenedor pelo perfil `@lucascomercialk-arch`.
3. Inclua passos para reprodução, impacto estimado e, se possível, sugestão de mitigação.

---

## Escopo e Modelo de Ameaça

A arquitetura é dividida em dois componentes principais:

- **Front-end estático e API serverless (Cloudflare Workers + D1):** o front-end executa no navegador do estudante, incluindo execução de Python via Pyodide/WebAssembly em Web Worker e pré-visualização HTML/CSS em `iframe` isolado (`sandbox=""`); as rotas `/api/*` rodam no mesmo Worker com banco SQLite gerenciado (Cloudflare D1) apenas para coleta de sugestões/bugs e telemetria anônima agregada.
- **Autenticação e progresso opcional na nuvem (Supabase Auth + Postgres com RLS):** utilizado apenas quando o aluno opta por entrar com Google ou e-mail; políticas de Row Level Security garantem que cada usuário acesse exclusivamente a própria linha de progresso (`auth.uid() = user_id`), mantendo o uso anônimo local via `localStorage`.

Principais controles em vigor:

- Prevenção de XSS no front-end via renderização segura com `textContent` nos módulos críticos (validada por checagem estática automatizada no CI) e `sandbox=""` na prévia HTML/CSS.
- Validação estrita de entradas no Worker (rejeição de campos desconhecidos, caracteres de controle e limites de tamanho), consultas SQL parametrizadas no D1, rate limits persistentes por IP/cliente/anônimo e bloqueio de força bruta administrativa.
- Comparação em tempo constante para chaves administrativas via SHA-256 + XOR (`constantTimeEqual`) e armazenamento de credenciais exclusivamente em *Workers Secrets* (`ADMIN_KEY`, `GITHUB_TOKEN`).
- Cabeçalhos de segurança HTTP estritos (`_headers` e middleware do Worker) e exclusão de código servidor/migrações dos assets públicos via `.assetsignore`.

---

## Política de Telemetria Anônima (`POST /api/metrics`)

Para entender quais trilhas e recursos mais ajudam os estudantes sem coletar dados pessoais:

- **Eventos permitidos (allowlist fechada):** `tab_view`, `lesson_completed`, `playground_run`, `certificate_issued`.
- **Identificador pseudônimo (`anon_id`):** gerado aleatoriamente no navegador (`usr_...`) e desvinculado de nome, e-mail, IP público na resposta ou conta externa.
- **Conteúdo nunca enviado:** código-fonte digitado no Playground, nomes preenchidos no certificado local e textos pessoais não são transmitidos para a métrica.
- **Retenção:** os registros agregados em SQLite são podados automaticamente após **180 dias** (ou ao atingir o teto configurado de linhas).
