-- Progresso do aluno (1 linha por usuário)
create table if not exists public.user_progress (
  user_id    uuid primary key references auth.users(id) on delete cascade,
  data       jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.user_progress enable row level security;

drop policy if exists "progress_select_own" on public.user_progress;
create policy "progress_select_own" on public.user_progress
  for select to authenticated using ((select auth.uid()) = user_id);

drop policy if exists "progress_insert_own" on public.user_progress;
create policy "progress_insert_own" on public.user_progress
  for insert to authenticated with check ((select auth.uid()) = user_id);

drop policy if exists "progress_update_own" on public.user_progress;
create policy "progress_update_own" on public.user_progress
  for update to authenticated
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

-- Health check sem dados de usuário (usado pela Action opcional de keep-alive)
create table if not exists public.health (
  id int primary key,
  ok boolean not null default true
);

insert into public.health (id) values (1) on conflict (id) do nothing;

alter table public.health enable row level security;

drop policy if exists "health_read" on public.health;
create policy "health_read" on public.health
  for select to anon, authenticated using (true);
