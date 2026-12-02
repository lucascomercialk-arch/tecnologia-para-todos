<div align="center">

# 💻 Tecnologia para Todos

### Aprenda programação do zero, sem complicação e direto no navegador

[![Plataforma Online](https://img.shields.io/badge/Plataforma-Online%20(Cloudflare)-F38020?style=for-the-badge&logo=cloudflare&logoColor=white)](https://tecnologia-para-todos.lucascomercialk.workers.dev/#inicio)
[![CI](https://img.shields.io/github/actions/workflow/status/lucascomercialk-arch/tecnologia-para-todos/ci.yml?branch=main&style=for-the-badge&label=CI)](https://github.com/lucascomercialk-arch/tecnologia-para-todos/actions/workflows/ci.yml)
[![Security & CodeQL](https://img.shields.io/github/actions/workflow/status/lucascomercialk-arch/tecnologia-para-todos/security.yml?branch=main&style=for-the-badge&label=Security%20%2F%20CodeQL)](https://github.com/lucascomercialk-arch/tecnologia-para-todos/actions/workflows/security.yml)
[![Idiomas](https://img.shields.io/badge/Idiomas-PT%20%7C%20ES%20%7C%20EN-131B3A?style=for-the-badge)](#funcionalidades-principais)
[![Pyodide WASM](https://img.shields.io/badge/Python-Pyodide%20WebAssembly-3776AB?style=for-the-badge&logo=python&logoColor=white)](#playground-dual-no-navegador)
[![LGPD](https://img.shields.io/badge/Privacidade-LGPD-0D9488?style=for-the-badge)](docs/PRIVACIDADE_LGPD.md)

[Acessar Plataforma](https://tecnologia-para-todos.lucascomercialk.workers.dev/#inicio) · [Trilhas de Aprendizagem](#-trilhas-de-aprendizagem) · [Arquitetura](#-arquitetura--estrutura-do-projeto) · [Testes](#-desenvolvimento-local--testes) · [Termos & LGPD](#-segurança-privacidade-e-documentação)

</div>

---

Uma plataforma educacional **gratuita, aberta e privacy-first**, criada para tornar o ensino de lógica de programação, Python e desenvolvimento web acessível para iniciantes — sem precisar instalar editores pesados, configurar ambientes locais ou lidar com barreiras técnicas e linguísticas.

---

## 💡 História e Motivação

Este é um **projeto educacional independente e sem fins lucrativos** desenvolvido por **Lucas Rafael Kammer**, nascido de uma vivência real em sala de aula.

Durante minha atuação como voluntário no projeto comunitário **"Tecnologia para Todos"** (Jaraguá do Sul — SC), ministrando aulas de **Python básico** para pessoas migrantes na cidade, identifiquei duas barreiras recorrentes para quem está dando os primeiros passos:

1. **Barreira de idioma e jargão técnico:** excesso de termos em inglês sem tradução conceitual clara para o dia a dia.
2. **Barreira de ambiente:** dificuldade em instalar interpretadores, editores (VS Code) e terminal antes mesmo de compreender o que é uma variável, uma condição ou um laço.

A plataforma nasceu para eliminar esse atrito: um ambiente visual, acolhedor, multilíngue (**Português, Español e English**) e interativo, onde qualquer estudante pode revisar os conteúdos das aulas, clicar em termos técnicos para ver explicações instantâneas, executar código real no navegador e emitir um certificado de participação.

---

## 🧭 Trilhas de Aprendizagem

| Trilha | Nível / Foco | Conteúdo | Carga Horária | Status |
| :--- | :--- | :--- | :---: | :---: |
| 🧩 **Lógica de Programação** | Nível 0 · Sem código | 5 aulas interativas (algoritmos, ordem lógica, condições, repetições e resolução de problemas com quizzes) | 4h | ✅ Ativa |
| 🐍 **Python** | Trilha Principal | 3 módulos práticos (`print()`, `input()`, variáveis, listas, laços `for`/`while` e bibliotecas básicas) + mini-desafios | 6h | ✅ Ativa |
| 🌐 **HTML & CSS** | Sua Primeira Página | 8 aulas progressivas (estrutura semântica, texto, imagens, seletores, Box Model, Flexbox e vitrine responsiva) | 8h | ✅ Ativa |
| ⚡ **JavaScript** | Interatividade Web | Manipulação de DOM, eventos de clique e lógica dinâmica | 8h | 🔜 Em breve |
| 🌿 **Git & GitHub** | Versionamento | Controle de versões e publicação gratuita de projetos online | 4h | 🔜 Em breve |

---

## ✨ Funcionalidades Principais

### 📘 Hub de Trilhas & Cards Didáticos
- Navegação organizada entre visão geral do **Hub de Trilhas** e modo focado de aula.
- Cards curtos com exemplos destacados por sintaxe (`js/highlight.js`), dicas práticas, marcação de conclusão, quizzes e mini-desafios interativos com sistema de dicas progressivas.
- Botão rápido nos exemplos para enviar o código diretamente ao **Playground** com um clique.

### 📖 Glossário Completo + Popover Inline Interativo
- **46 termos técnicos** traduzidos para linguagem simples (`data/glossary.js` + `data/i18n/glossary-i18n.js`), com busca com *debounce* e filtros por **trilha** (`Lógica`, `Python`, `HTML/CSS`, `Geral`) e **categoria**.
- **Glossário Inline (`js/inline-glossary.js`):** termos técnicos destacados dentro dos próprios cards de aula abrem um popover acessível com definição, exemplo e atalho direto para o glossário completo (suporta teclado e `ESC`).

### ⚡ Playground Dual no Navegador
* **🐍 Modo Python (Monaco Editor + Pyodide Web Worker):**
  * Editor completo estilo VS Code (**Monaco Editor**) com numeração de linhas, destaque de sintaxe e botão para download do código `.py`.
  * Execução real de Python 100% client-side via **Pyodide (WebAssembly)** isolado em **Web Worker** (`js/pyodide-worker.js`).
  * Suporte interativo a **`input()`** diretamente no console da página, permitindo criar calculadoras, listas de compras e jogos.
  * Tradutor amigável de erros Python (`translateError()`) em **PT, ES e EN**, explicando `SyntaxError`, `NameError`, `IndexError`, `ZeroDivisionError` e `ModuleNotFoundError` em linguagem acessível.
  * Autosave local e barra rápida de símbolos para dispositivos móveis.
* **🌐 Modo HTML & CSS (Prévia Segura):**
  * Editor com pré-visualização instantânea dentro de um `iframe` isolado com atributo `sandbox=""`, impedindo execução indevida de scripts externos.

### 🎓 Progresso, Nuvem Opcional e Certificados
* **100% funcional sem conta:** progresso salvo automaticamente em `localStorage` (`js/progress.js`) com auto-reparo de JSON.
* **Login opcional na nuvem (`js/auth.js` + Supabase):** entrada opcional via **Google OAuth** ou **Magic Link por e-mail**, sincronizando progresso entre dispositivos em `public.user_progress` com **Row Level Security (RLS)** (`auth.uid() = user_id`).
* **Certificado em PNG (`js/certificate.js`):** ao concluir uma trilha, o aluno pode emitir gratuitamente um certificado em alta resolução (`1600×1131`), renderizado 100% localmente no `<canvas>` em **PT, ES ou EN** — sem enviar o nome para nenhum servidor.

### 🌍 Multilíngue (PT / ES / EN) & Modo Claro/Escuro
* Tradução completa de toda a interface, trilhas, aulas, glossário, mensagens de erro Python, certificados e documentos legais (`js/i18n.js` + `data/i18n/`).
* Detecção automática do idioma do navegador (`navigator.language`) e troca instantânea no cabeçalho com persistência (`tpt_lang`).
* Alternância acessível entre **Modo Claro e Modo Escuro** (`js/theme.js` + `js/init-prefs.js` anti-FOUC), respeitando `prefers-color-scheme` e persistindo em `tpt_theme`.

### 💡 Melhorias & Bugs + Telemetria Privacy-First
* **Melhorias & Bugs (`js/issues.js` + `js/tasks-api.js`):** formulário para estudantes enviarem sugestões ou relatarem bugs, com **fila offline** (`localStorage`), cache local, exportação em Markdown e integração com a API opcional **`tpt-tasks-api/`** (FastAPI + SQLite WAL + sincronização automática com **GitHub Issues**).
* **Telemetria Anônima (`js/telemetry.js`):** envio *fire-and-forget* via `navigator.sendBeacon` de uma *allowlist* fechada de 4 eventos (`tab_view`, `lesson_completed`, `playground_run`, `certificate_issued`) vinculados apenas a `anon_id` pseudônimo (`usr_...`). **Nunca** coleta código-fonte, nome ou e-mail; os registros são podados automaticamente após **180 dias**.

### 🛡️ Termos de Uso & Privacidade (LGPD) Integrados
* Modal legal acessível diretamente pelo rodapé e pela tela de login (`js/legal.js`), disponível em **PT, ES e EN**.
* Documentação jurídica completa no repositório: [`docs/TERMOS_DE_USO.md`](docs/TERMOS_DE_USO.md) e [`docs/PRIVACIDADE_LGPD.md`](docs/PRIVACIDADE_LGPD.md).

---

## 🏗️ Arquitetura & Estrutura do Projeto

```text
tecnologia-para-todos/
├── index.html                  # SPA estática acessível com abas, modais (certificado, login, legal) e playground
├── _headers                    # Cabeçalhos HTTP de segurança para Cloudflare (CSP, HSTS, X-Frame/Permissions)
├── wrangler.jsonc              # Configuração de deploy no Cloudflare Workers / Assets
├── package.json                # Scripts de build CSS, checagem de sintaxe, testes i18n, Vitest e Playwright
├── playwright.config.js        # Configuração de testes E2E cross-browser e mobile
├── vitest.config.mjs           # Configuração de testes unitários
├── tailwind.config.cjs         # Configuração do Tailwind CSS
│
├── css/
│   ├── tailwind.input.css      # Entrada do Tailwind CSS
│   ├── tailwind.css            # CSS utilitário compilado e minificado
│   └── styles.css              # Design tokens, componentes, modais e modo escuro completo
│
├── data/
│   ├── tracks.js               # Catálogo de trilhas (Lógica, Python, HTML/CSS, futuras) e aulas extras
│   ├── lessons.js              # Conteúdo estruturado da trilha Python
│   ├── glossary.js             # Base de 46 termos do glossário
│   └── i18n/                   # Dicionários completos em PT, ES e EN (ui, lessons, tracks, glossary)
│
├── js/
│   ├── init-prefs.js           # Aplicação imediata de idioma/tema antes da renderização (anti-FOUC)
│   ├── i18n.js                 # Motor de internacionalização (textContent/atributos, zero innerHTML)
│   ├── theme.js                # Controle de tema claro/escuro
│   ├── highlight.js            # Realce de sintaxe seguro
│   ├── glossary-filter.js      # Lógica de filtros e roteamento por hash do glossário
│   ├── inline-glossary.js      # Popover interativo de termos dentro das aulas
│   ├── supabase-config.js      # URL e publishable key públicas do Supabase
│   ├── auth.js                 # Login opcional (Google OAuth + Magic Link) com SDK via SRI SHA-384
│   ├── progress.js             # Persistência offline + sincronização com Supabase Postgres (RLS)
│   ├── telemetry.js            # Métricas anônimas fire-and-forget com allowlist estrita
│   ├── pyodide-worker.js       # Execução isolada de Python via WebAssembly + suporte a input()
│   ├── playground.js           # Orquestração do Monaco Editor, Pyodide, prévia HTML/CSS e tradutor de erros
│   ├── certificate.js          # Geração de certificado PNG em <canvas> 100% client-side
│   ├── tasks-api.js            # Cliente HTTP da API de tasks com fila offline
│   ├── issues.js               # Aba Melhorias & Bugs (CRUD local/remoto e exportação Markdown)
│   ├── legal.js                # Modal de Termos de Uso & Privacidade (LGPD) em PT/ES/EN
│   └── app.js                  # Controlador principal da aplicação
│
├── supabase/
│   └── migrations/
│       └── 001_progress.sql    # Tabela public.user_progress com RLS (auth.uid() = user_id) e health check
│
├── tpt-tasks-api/              # Backend opcional em Python (FastAPI + SQLite WAL + GitHub Issues + /api/metrics)
│   ├── main.py                 # Endpoints da API, rate limiting, moderação e segurança
│   ├── database.py             # Camada SQLite WAL, migrações e poda de métricas (180 dias)
│   ├── schemas.py              # Validação estrita com Pydantic (extra="forbid")
│   ├── github_sync.py          # Sincronização automática de tasks com GitHub Issues
│   ├── logging_utils.py        # Logs JSON estruturados com mascaramento de segredos
│   └── tests/                  # Suíte pytest da API e testes de segurança
│
├── tests/
│   ├── i18n.test.cjs           # Regressão de paridade PT/ES/EN, placeholders, chaves órfãs e segurança DOM
│   ├── unit/                   # Suíte Vitest (auth, certificate, glossary, legal, playground, progress, tasks-api, telemetry)
│   └── e2e/                    # Testes End-to-End com Playwright (Chromium, Firefox, WebKit e mobile)
│
├── docs/
│   ├── TERMOS_DE_USO.md        # Termos de Uso da plataforma (LGPD & Marco Civil)
│   ├── PRIVACIDADE_LGPD.md     # Política de Privacidade e Proteção de Dados (Lei nº 13.709/2018)
│   ├── I18N.md                 # Guia de manutenção multilíngue
│   └── SUPABASE_AUTH_SETUP.md  # Guia de infraestrutura Cloudflare + Supabase Auth
│
└── .github/workflows/
    ├── ci.yml                  # CI: check:syntax, i18n, Vitest, pytest e Playwright E2E
    ├── security.yml            # Auditoria npm/pip-audit + análise estática CodeQL (JS e Python)
    └── supabase-keepalive.yml  # Keep-alive opcional para o projeto Supabase
```

---

## 🛠️ Stack Tecnológica

| Camada | Tecnologias |
| :--- | :--- |
| **Front-end** | HTML5, Tailwind CSS 3, JavaScript Vanilla modular (zero `innerHTML` nos fluxos críticos) |
| **Editor & Runtime Python** | [Monaco Editor](https://microsoft.github.io/monaco-editor/) + [Pyodide (WebAssembly)](https://pyodide.org/) em Web Worker |
| **Hospedagem & Segurança Web** | Cloudflare Workers / Pages com CSP, HSTS, `frame-ancestors 'none'` e `sandbox=""` |
| **Auth & Cloud Sync (opcional)** | Supabase Auth (Google OAuth / Magic Link) + Postgres com Row Level Security (`001_progress.sql`) |
| **Backend Opcional (Tasks & Métricas)** | Python 3.12, FastAPI, Uvicorn, Pydantic v2, SQLite (`WAL`) e integração com GitHub Issues |
| **Qualidade, Testes & Segurança** | Node test runner (`i18n`), Vitest, Playwright (Desktop & Mobile), Pytest, `npm audit`, `pip-audit` e CodeQL |

---

## 🧪 Desenvolvimento Local & Testes

### Pré-requisitos
- **Node.js 20+**
- **Python 3.12+** (opcional, apenas se quiser rodar os testes ou o servidor local de `tpt-tasks-api/`)

### Instalação e execução do Front-end

```bash
npm ci
npm run build:css
```

Para testar localmente, sirva a raiz do repositório com qualquer servidor estático (ou use o servidor de testes em `tests/e2e/static-server.cjs`) e acesse via `http://localhost:4173`.

### Suíte de Verificação e Testes

```bash
# 1. Verificação de sintaxe de todos os módulos JS
npm run check:syntax

# 2. Regressão de internacionalização (paridade PT/ES/EN) + testes unitários (Vitest)
npm test

# 3. Testes End-to-End com Playwright
npx playwright install chromium firefox webkit
npm run test:e2e

# 4. Tudo em sequência
npm run test:all
```

### Testes do Backend (`tpt-tasks-api/`)

```bash
python -m pip install -r tpt-tasks-api/requirements-dev.txt
pytest --rootdir=tpt-tasks-api -v tpt-tasks-api/tests
```

Consulte [`tpt-tasks-api/README.md`](tpt-tasks-api/README.md) para instruções completas de configuração de `.env`, `systemd`/PM2 e deploy com Tailscale Funnel.

---

## 🔒 Segurança, Privacidade e Documentação

| Documento | Descrição |
| :--- | :--- |
| [📜 **Termos de Uso**](docs/TERMOS_DE_USO.md) | Regras de uso gratuito, isenções de responsabilidade, natureza comunitária dos certificados, playground e uso por menores |
| [🛡️ **Privacidade & LGPD**](docs/PRIVACIDADE_LGPD.md) | Mapeamento transparente de dados locais (`localStorage`), nuvem opcional, telemetria anônima, operadores e canal do titular |
| [🔐 **Política de Segurança (`SECURITY.md`)**](SECURITY.md) | Modelo de ameaça, controles anti-XSS/RLS/API, política de telemetria e canal privado de reporte de vulnerabilidades |
| [🌍 **Guia de Internacionalização (`docs/I18N.md`)**](docs/I18N.md) | Convenções para adicionar novos conteúdos, aulas e termos em PT, ES e EN |
| [☁️ **Setup Cloudflare & Supabase**](docs/SUPABASE_AUTH_SETUP.md) | Passo a passo de deploy estático, cabeçalhos, RLS e Google OAuth |
| [🤝 **Guia de Contribuição (`CONTRIBUTING.md`)**](CONTRIBUTING.md) | Padrões de código, fluxo de PRs e suítes de testes obrigatórias |

> **Canal do Titular (LGPD) e Contato:** `lucascomercialk@gmail.com`

---

## 🗺️ Roadmap

- [x] Identidade visual acolhedora, acessível e modo escuro completo (`tpt_theme`)
- [x] Hub de Trilhas com **Lógica de Programação** (5 aulas), **Python** (3 aulas) e **HTML & CSS** (8 aulas)
- [x] Playground Python (Monaco Editor + Pyodide Web Worker com `input()` interativo) e prévia HTML/CSS isolada (`sandbox=""`)
- [x] Glossário completo (46 termos) com filtros inteligentes e popover inline nas aulas
- [x] Suporte multilíngue completo (**PT / ES / EN**) com tradutor amigável de erros Python
- [x] Progresso offline + sincronização opcional na nuvem (Supabase Auth + Postgres RLS)
- [x] Emissão de certificados em PNG 100% client-side (PT / ES / EN)
- [x] Aba Melhorias & Bugs com fila offline e backend `tpt-tasks-api` integrado ao GitHub Issues
- [x] Suíte completa de CI/CD, testes unitários (Vitest), E2E (Playwright) e segurança (CodeQL)
- [x] Termos de Uso e Política de Privacidade (LGPD) integrados na plataforma e no repositório
- [ ] Lançamento da trilha de **JavaScript**
- [ ] Lançamento da trilha de **Git & GitHub**
- [ ] Expansão da trilha de **Python** (Funções e Dicionários)

---

## 👨‍💻 Autor

Desenvolvido com propósito por **Lucas Rafael Kammer**  
Builder & Software Engineering Student · Jaraguá do Sul, SC — Brasil  
📧 Contato: `lucascomercialk@gmail.com` · 🐙 GitHub: [@lucascomercialk-arch](https://github.com/lucascomercialk-arch)

---

<div align="center">

*Projeto aberto para fins educacionais. Acesse [tecnologia-para-todos.lucascomercialk.workers.dev](https://tecnologia-para-todos.lucascomercialk.workers.dev/#inicio), explore e compartilhe com quem está dando os primeiros passos na programação.*

</div>
