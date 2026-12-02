# Política de Segurança — Tecnologia para Todos

## Relato de Vulnerabilidades

Se você identificar uma vulnerabilidade de segurança nesta plataforma ou na API `tpt-tasks-api`:

1. **Não abra uma Issue pública** nem divulgue detalhes de exploração antes da correção.
2. Utilize o recurso **Private Vulnerability Reporting** (aba *Security → Advisories* deste repositório no GitHub) ou entre em contato diretamente com o mantenedor pelo perfil `@lucascomercialk-arch`.
3. Inclua passos para reprodução, impacto estimado e, se possível, sugestão de mitigação.

---

## Escopo e Modelo de Ameaça

A arquitetura é dividida em dois componentes principais:

- **Front-end estático (Cloudflare):** executa integralmente no navegador do estudante, incluindo execução de Python via Pyodide/WebAssembly em Web Worker e pré-visualização HTML/CSS em `iframe` isolado (`sandbox=""`).
- **Autenticação e progresso opcional na nuvem (Supabase Auth + Postgres com RLS):** utilizado apenas quando o aluno opta por entrar com Google ou e-mail; políticas de Row Level Security garantem que cada usuário acesse exclusivamente a própria linha de progresso (`auth.uid() = user_id`), mantendo o uso anônimo local via `localStorage`.
- **Backend leve (`tpt-tasks-api/` — FastAPI + SQLite WAL):** hospedado atrás do **Tailscale Funnel** (`:8443`), recebendo requisições em `127.0.0.1:3050` apenas para coleta de sugestões/bugs e telemetria anônima agregada.

Principais controles em vigor:

- Prevenção de XSS no front-end via renderização segura com `textContent` nos módulos críticos (validada por checagem estática automatizada no CI) e `sandbox=""` na prévia HTML/CSS.
- Validação estrita de entradas com Pydantic (`extra="forbid"`), consultas SQL parametrizadas, rate limits por IP/cliente/anônimo e bloqueio de força bruta administrativa.
- Comparação em tempo constante para chaves administrativas (`secrets.compare_digest`) e mascaramento automático de tokens/segredos nos logs estruturados JSON.
- Cabeçalhos de segurança HTTP e execução de serviços sem privilégios de `root`.

---

## Política de Telemetria Anônima (`POST /api/metrics`)

Para entender quais trilhas e recursos mais ajudam os estudantes sem coletar dados pessoais:

- **Eventos permitidos (allowlist fechada):** `tab_view`, `lesson_completed`, `playground_run`, `certificate_issued`.
- **Identificador pseudônimo (`anon_id`):** gerado aleatoriamente no navegador (`usr_...`) e desvinculado de nome, e-mail, IP público na resposta ou conta externa.
- **Conteúdo nunca enviado:** código-fonte digitado no Playground, nomes preenchidos no certificado local e textos pessoais não são transmitidos para a métrica.
- **Retenção:** os registros agregados em SQLite são podados automaticamente após **180 dias** (ou ao atingir o teto configurado de linhas).
