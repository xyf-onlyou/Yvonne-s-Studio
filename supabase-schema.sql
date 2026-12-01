-- ============================================================================
-- Yvonne's Studio · Supabase schema
-- 在 Supabase SQL Editor 中执行。
-- 四张表与信封网站物理隔离；RLS 保证只能读写 auth.uid() = user_id 的行。
-- ============================================================================

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- ws_todos
-- content 每行一个待办；另有一行 __kind = 'categories' 保存分类快照
-- ---------------------------------------------------------------------------
create table if not exists public.ws_todos (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  content jsonb not null default '{}'::jsonb,
  is_deleted boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists ws_todos_user_created_idx
  on public.ws_todos (user_id, created_at desc);
create index if not exists ws_todos_user_content_id_idx
  on public.ws_todos (user_id, ((content ->> 'id')));
create index if not exists ws_todos_user_deleted_idx
  on public.ws_todos (user_id, is_deleted);

-- ---------------------------------------------------------------------------
-- ws_moods
-- content 中包含 id/time/emoji/text/chat/authorId/__date
-- ---------------------------------------------------------------------------
create table if not exists public.ws_moods (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  content jsonb not null default '{}'::jsonb,
  is_deleted boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists ws_moods_user_created_idx
  on public.ws_moods (user_id, created_at desc);
create index if not exists ws_moods_user_content_id_idx
  on public.ws_moods (user_id, ((content ->> 'id')));
create index if not exists ws_moods_user_date_idx
  on public.ws_moods (user_id, ((content ->> '__date')));
create index if not exists ws_moods_user_deleted_idx
  on public.ws_moods (user_id, is_deleted);

-- ---------------------------------------------------------------------------
-- ws_notes
-- content 每行一张便签
-- ---------------------------------------------------------------------------
create table if not exists public.ws_notes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  content jsonb not null default '{}'::jsonb,
  is_deleted boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists ws_notes_user_created_idx
  on public.ws_notes (user_id, created_at desc);
create index if not exists ws_notes_user_content_id_idx
  on public.ws_notes (user_id, ((content ->> 'id')));
create index if not exists ws_notes_user_deleted_idx
  on public.ws_notes (user_id, is_deleted);

-- ---------------------------------------------------------------------------
-- ws_roles
-- 每个用户一条角色配置：data = { roles, lastActiveTime, lastTriggers }
-- ---------------------------------------------------------------------------
create table if not exists public.ws_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  data jsonb not null default '{}'::jsonb,
  is_deleted boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint ws_roles_one_per_user unique (user_id)
);

create index if not exists ws_roles_user_idx
  on public.ws_roles (user_id);
create index if not exists ws_roles_user_deleted_idx
  on public.ws_roles (user_id, is_deleted);

-- ---------------------------------------------------------------------------
-- RLS：开启行级安全
-- ---------------------------------------------------------------------------
alter table public.ws_todos enable row level security;
alter table public.ws_moods enable row level security;
alter table public.ws_notes enable row level security;
alter table public.ws_roles enable row level security;

drop policy if exists "ws_todos_own_all" on public.ws_todos;
drop policy if exists "ws_moods_own_all" on public.ws_moods;
drop policy if exists "ws_notes_own_all" on public.ws_notes;
drop policy if exists "ws_roles_own_all" on public.ws_roles;

create policy "ws_todos_own_all"
  on public.ws_todos
  for all
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "ws_moods_own_all"
  on public.ws_moods
  for all
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "ws_notes_own_all"
  on public.ws_notes
  for all
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "ws_roles_own_all"
  on public.ws_roles
  for all
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

grant usage on schema public to authenticated;
grant select, insert, update, delete on public.ws_todos to authenticated;
grant select, insert, update, delete on public.ws_moods to authenticated;
grant select, insert, update, delete on public.ws_notes to authenticated;
grant select, insert, update, delete on public.ws_roles to authenticated;

-- 软删除策略：登录用户只允许 SELECT / INSERT / UPDATE，禁止 DELETE。
revoke delete on public.ws_todos from authenticated;
revoke delete on public.ws_moods from authenticated;
revoke delete on public.ws_notes from authenticated;
revoke delete on public.ws_roles from authenticated;

revoke all on public.ws_todos from anon;
revoke all on public.ws_moods from anon;
revoke all on public.ws_notes from anon;
revoke all on public.ws_roles from anon;
