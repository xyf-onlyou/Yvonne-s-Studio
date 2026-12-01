-- ============================================================================
-- Yvonne's Studio · soft delete migration
-- 在已有 ws_ 四表上执行。之后前端删除一律 UPDATE is_deleted = true。
-- ============================================================================

alter table public.ws_todos
  add column if not exists is_deleted boolean not null default false;
alter table public.ws_moods
  add column if not exists is_deleted boolean not null default false;
alter table public.ws_notes
  add column if not exists is_deleted boolean not null default false;
alter table public.ws_roles
  add column if not exists is_deleted boolean not null default false;

-- 修复老数据：null 一律改为 false，避免 .eq('is_deleted', false) 漏掉旧记录。
update public.ws_todos set is_deleted = false where is_deleted is null;
update public.ws_moods set is_deleted = false where is_deleted is null;
update public.ws_notes set is_deleted = false where is_deleted is null;
update public.ws_roles set is_deleted = false where is_deleted is null;

create index if not exists ws_todos_user_deleted_idx
  on public.ws_todos (user_id, is_deleted);
create index if not exists ws_moods_user_deleted_idx
  on public.ws_moods (user_id, is_deleted);
create index if not exists ws_notes_user_deleted_idx
  on public.ws_notes (user_id, is_deleted);
create index if not exists ws_roles_user_deleted_idx
  on public.ws_roles (user_id, is_deleted);

-- 强制软删除：前端登录用户不再拥有 DELETE 权限；
-- 同时补上 SELECT / INSERT / UPDATE，避免 "permission denied for table"。
grant usage on schema public to authenticated;
grant select, insert, update on public.ws_todos to authenticated;
grant select, insert, update on public.ws_moods to authenticated;
grant select, insert, update on public.ws_notes to authenticated;
grant select, insert, update on public.ws_roles to authenticated;

revoke delete on public.ws_todos from authenticated;
revoke delete on public.ws_moods from authenticated;
revoke delete on public.ws_notes from authenticated;
revoke delete on public.ws_roles from authenticated;

-- 前端查询条件：.eq('user_id', uid).eq('is_deleted', false)

