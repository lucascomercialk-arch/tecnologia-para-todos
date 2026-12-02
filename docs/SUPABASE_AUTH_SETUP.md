# Configuração de Hospedagem (Cloudflare) e Autenticação (Supabase)

Este guia descreve como recriar a infraestrutura de hospedagem estática e login opcional do **Tecnologia para Todos** sem armazenar chaves secretas no repositório.

> ⚠️ **Regra de segurança:** nunca commite `service_role` / secret keys, senhas do banco ou `Client Secret` do Google. Apenas a **Project URL** e a **publishable / anon key** vão em `js/supabase-config.js`.

---

## 1. Cloudflare (Hospedagem Estática)

1. Conecte o repositório `lucascomercialk-arch/tecnologia-para-todos` no painel da Cloudflare (**Workers & Pages**).
2. Branch de produção: `main`.
3. Diretório de saída: `/` (o arquivo `css/tailwind.css` já é versionado; o comando de build pode ficar vazio ou usar `npm run build:css`).
4. O arquivo [`_headers`](../_headers) na raiz aplica CSP (incluindo `frame-ancestors 'none'`), HSTS, `X-Content-Type-Options: nosniff`, `Referrer-Policy` e `Permissions-Policy`.
5. URL de produção atual: `https://tecnologia-para-todos.lucascomercialk.workers.dev`.

---

## 2. Supabase (Auth + Postgres com RLS)

1. Crie um projeto no Supabase (região recomendada: **South America (São Paulo)**).
2. No **SQL Editor**, execute [`supabase/migrations/001_progress.sql`](../supabase/migrations/001_progress.sql):
   - Cria `public.user_progress` com chave primária `user_id` vinculada a `auth.users(id)` (`on delete cascade`).
   - Habilita Row Level Security (RLS) com políticas `select`, `insert` e `update` restritas a `(select auth.uid()) = user_id`.
   - Cria `public.health` somente leitura (`id = 1`) sem dados de usuários para o keep-alive opcional.
3. Em **Project Settings → API Keys**, copie a **Project URL** e a **publishable / anon key** para `js/supabase-config.js`.

---

## 3. URLs de Redirecionamento (Supabase)

Em **Authentication → URL Configuration**:

- **Site URL:** `https://tecnologia-para-todos.lucascomercialk.workers.dev`
- **Redirect URLs:**
  - `https://tecnologia-para-todos.lucascomercialk.workers.dev/**`
  - `http://127.0.0.1:4173/**` (servidor local de testes E2E)
  - `http://localhost:4173/**`

---

## 4. Login com Google (OAuth)

1. No [Google Cloud Console](https://console.cloud.google.com), crie um projeto e configure **Google Auth Platform / Tela de consentimento OAuth** como **External** e publique o app (**In production**).
2. Em **Clients / Credenciais**, crie um cliente **Web application**:
   - **Authorized JavaScript origins:** `https://tecnologia-para-todos.lucascomercialk.workers.dev`
   - **Authorized redirect URIs:** `https://pucorzqakjuupnesihxb.supabase.co/auth/v1/callback`
3. No painel do Supabase, vá em **Authentication → Sign In / Providers → Google**, ative o provedor e informe o **Client ID** e o **Client Secret**.

---

## 5. Keep-alive opcional (GitHub Actions)

Para evitar a pausa automática por 7 dias de inatividade no plano gratuito do Supabase, o workflow [`.github/workflows/supabase-keepalive.yml`](../.github/workflows/supabase-keepalive.yml) consulta `/rest/v1/health?select=ok&limit=1` a cada 3 dias se os secrets do repositório estiverem configurados:

- `SUPABASE_URL`
- `SUPABASE_ANON_KEY` (publishable / anon key)
