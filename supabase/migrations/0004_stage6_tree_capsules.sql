-- 阶段 6：共同荔枝树与时空糖罐。
-- 果子位置由数据库按 1..29 的固定槽位分配；糖罐以数据库 now() 判断解锁，
-- 管理员没有 time_capsules 的直接 SELECT 权限，只能调用已解锁且收件人为小荔枝的函数。

-- 解锁后的长信可以分享到公开留言墙（仍走待审核）；墙的普通提交仍由客户端限制 240 字。
alter table public.wall_posts drop constraint if exists wall_posts_body_len;
alter table public.wall_posts
  add constraint wall_posts_body_len check (char_length(body) between 1 and 800);

create table public.tree_fruits (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null unique references auth.users(id) on delete cascade,
  nickname_snapshot text not null,
  wish text not null,
  slot integer not null unique,
  is_visible boolean not null default true,
  hidden_by uuid references auth.users(id) on delete set null,
  hidden_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint tree_fruits_nickname_len check (char_length(nickname_snapshot) between 1 and 20),
  constraint tree_fruits_wish_len check (char_length(wish) between 1 and 120),
  constraint tree_fruits_slot_check check (slot between 1 and 29),
  constraint tree_fruits_hidden_consistency check (
    (is_visible and hidden_by is null and hidden_at is null)
    or (not is_visible and hidden_at is not null)
  )
);

create index tree_fruits_visible_idx on public.tree_fruits (is_visible, slot);

alter table public.tree_fruits enable row level security;
revoke all on table public.tree_fruits from anon, authenticated;
grant select on table public.tree_fruits to anon, authenticated;
grant insert, update (nickname_snapshot, wish), delete on table public.tree_fruits to authenticated;

create policy "tree_fruits_select_visible_or_own"
on public.tree_fruits for select to anon, authenticated
using (is_visible or author_id = auth.uid());

create policy "tree_fruits_select_admin"
on public.tree_fruits for select to authenticated
using (public.is_admin());

create policy "tree_fruits_insert_own_visible"
on public.tree_fruits for insert to authenticated
with check (author_id = auth.uid() and is_visible and hidden_by is null and hidden_at is null);

create policy "tree_fruits_update_own"
on public.tree_fruits for update to authenticated
using (author_id = auth.uid())
with check (author_id = auth.uid());

create policy "tree_fruits_delete_own"
on public.tree_fruits for delete to authenticated
using (author_id = auth.uid());

create or replace function public.prepare_tree_fruit_insert()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_slot integer;
begin
  if auth.uid() is null then
    raise exception '需要先有匿名会话才能挂小荔枝' using errcode = '42501';
  end if;
  new.author_id := auth.uid();
  new.nickname_snapshot := coalesce(nullif(btrim(new.nickname_snapshot), ''), '一位朋友');
  new.wish := btrim(new.wish);
  new.is_visible := true;
  new.hidden_by := null;
  new.hidden_at := null;
  new.created_at := now();
  new.updated_at := now();
  -- 并发插入也串行分槽，slot 的唯一约束是最后一道保险；槽位只与 slot 数字绑定，不随刷新变化。
  perform pg_advisory_xact_lock(613472);
  select s into v_slot
  from generate_series(1, 29) s
  where not exists (select 1 from public.tree_fruits existing where existing.slot = s)
  order by s
  limit 1;
  if v_slot is null then
    raise exception '树上的位置暂时挂满了，等小荔枝修剪或取下后再试。' using errcode = 'P0001';
  end if;
  new.slot := v_slot;
  return new;
end;
$$;

create trigger tree_fruits_prepare_insert
before insert on public.tree_fruits
for each row execute function public.prepare_tree_fruit_insert();

revoke all on function public.prepare_tree_fruit_insert() from public;

create or replace function public.prepare_tree_fruit_update()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  new.nickname_snapshot := coalesce(nullif(btrim(new.nickname_snapshot), ''), '一位朋友');
  new.wish := btrim(new.wish);
  new.updated_at := now();
  return new;
end;
$$;

create trigger tree_fruits_prepare_update
before update on public.tree_fruits
for each row execute function public.prepare_tree_fruit_update();

revoke all on function public.prepare_tree_fruit_update() from public;

create or replace function public.admin_set_tree_fruit_visibility(p_fruit_id uuid, p_visible boolean)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception '只有主人可以管理树上的果子' using errcode = '42501';
  end if;
  update public.tree_fruits
  set
    is_visible = p_visible,
    hidden_by = case when p_visible then null else auth.uid() end,
    hidden_at = case when p_visible then null else now() end
  where id = p_fruit_id;
  if not found then
    raise exception '找不到这颗果子' using errcode = 'P0002';
  end if;
end;
$$;

create or replace function public.admin_delete_tree_fruit(p_fruit_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception '只有主人可以删除果子' using errcode = '42501';
  end if;
  delete from public.tree_fruits where id = p_fruit_id;
  if not found then
    raise exception '找不到这颗果子' using errcode = 'P0002';
  end if;
end;
$$;

revoke all on function public.admin_set_tree_fruit_visibility(uuid, boolean) from public;
revoke all on function public.admin_delete_tree_fruit(uuid) from public;
grant execute on function public.admin_set_tree_fruit_visibility(uuid, boolean) to authenticated;
grant execute on function public.admin_delete_tree_fruit(uuid) to authenticated;

create table public.time_capsules (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references auth.users(id) on delete cascade,
  recipient text not null,
  body text not null,
  unlock_at timestamptz not null,
  shared_post_id uuid references public.wall_posts(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint time_capsules_recipient_check check (recipient in ('self', 'lychee')),
  constraint time_capsules_body_len check (char_length(body) between 1 and 800)
);

create index time_capsules_author_idx on public.time_capsules (author_id, unlock_at desc);
create index time_capsules_unlock_idx on public.time_capsules (recipient, unlock_at);

alter table public.time_capsules enable row level security;
revoke all on table public.time_capsules from anon, authenticated;
grant select, insert, delete on table public.time_capsules to authenticated;
grant update (recipient, body, unlock_at) on table public.time_capsules to authenticated;

create policy "time_capsules_select_own"
on public.time_capsules for select to authenticated
using (author_id = auth.uid());

create policy "time_capsules_insert_own"
on public.time_capsules for insert to authenticated
with check (author_id = auth.uid() and shared_post_id is null);

create policy "time_capsules_update_own_before_unlock"
on public.time_capsules for update to authenticated
using (author_id = auth.uid() and unlock_at > now())
with check (author_id = auth.uid());

create policy "time_capsules_delete_own"
on public.time_capsules for delete to authenticated
using (author_id = auth.uid());

create or replace function public.prepare_time_capsule_insert()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception '需要先有匿名会话才能封存糖罐' using errcode = '42501';
  end if;
  new.author_id := auth.uid();
  new.body := btrim(new.body);
  new.shared_post_id := null;
  new.created_at := now();
  new.updated_at := now();
  if new.unlock_at is null or new.unlock_at <= now() then
    raise exception '解锁时间必须晚于现在的服务器时间（Asia/Shanghai）' using errcode = '22023';
  end if;
  return new;
end;
$$;

create trigger time_capsules_prepare_insert
before insert on public.time_capsules
for each row execute function public.prepare_time_capsule_insert();

revoke all on function public.prepare_time_capsule_insert() from public;

create or replace function public.prepare_time_capsule_update()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if new.unlock_at is distinct from old.unlock_at
     or new.body is distinct from old.body
     or new.recipient is distinct from old.recipient then
    if new.unlock_at is null or new.unlock_at <= now() then
      raise exception '解锁时间必须晚于现在的服务器时间（Asia/Shanghai）' using errcode = '22023';
    end if;
    new.body := btrim(new.body);
  end if;
  new.updated_at := now();
  return new;
end;
$$;

create trigger time_capsules_prepare_update
before update on public.time_capsules
for each row execute function public.prepare_time_capsule_update();

revoke all on function public.prepare_time_capsule_update() from public;

create or replace function public.get_server_time()
returns timestamptz
language sql
stable
set search_path = public
as $$
  select now()
$$;

revoke all on function public.get_server_time() from public;
grant execute on function public.get_server_time() to authenticated;

create or replace function public.admin_list_unlocked_time_capsules()
returns table (
  id uuid,
  author_id uuid,
  recipient text,
  body text,
  unlock_at timestamptz,
  created_at timestamptz,
  shared_post_id uuid
)
language plpgsql
security definer
set search_path = public
stable
as $$
begin
  if not public.is_admin() then
    raise exception '只有主人可以读取已解锁糖罐' using errcode = '42501';
  end if;
  return query
  select c.id, c.author_id, c.recipient, c.body, c.unlock_at, c.created_at, c.shared_post_id
  from public.time_capsules c
  where c.unlock_at <= now() and c.recipient = 'lychee'
  order by c.unlock_at desc;
end;
$$;

revoke all on function public.admin_list_unlocked_time_capsules() from public;
grant execute on function public.admin_list_unlocked_time_capsules() to authenticated;

create or replace function public.share_time_capsule(p_capsule_id uuid, p_nickname text)
returns uuid
language plpgsql
security definer
set search_path = public
as $$
declare
  capsule public.time_capsules;
  clean_nickname text;
  new_post_id uuid;
begin
  select * into capsule
  from public.time_capsules
  where id = p_capsule_id and author_id = auth.uid();
  if not found then
    raise exception '找不到这封属于你的信' using errcode = 'P0002';
  end if;
  if capsule.unlock_at > now() then
    raise exception '还没到解锁时间，不能分享' using errcode = '22023';
  end if;
  if capsule.shared_post_id is not null then
    raise exception '这封信已经送去审核过了' using errcode = 'P0001';
  end if;
  clean_nickname := coalesce(nullif(btrim(p_nickname), ''), '一位朋友');
  if char_length(clean_nickname) > 20 then
    raise exception '称呼最多 20 字' using errcode = '22001';
  end if;
  insert into public.wall_posts (
    author_id, nickname_snapshot, kind, topic_slug, body, status, client_token
  ) values (
    auth.uid(), clean_nickname, 'happy', null, capsule.body, 'pending', gen_random_uuid()
  ) returning id into new_post_id;
  update public.time_capsules
  set shared_post_id = new_post_id
  where id = capsule.id;
  return new_post_id;
end;
$$;

revoke all on function public.share_time_capsule(uuid, text) from public;
grant execute on function public.share_time_capsule(uuid, text) to authenticated;

-- 仅 server-only 的 service_role 用来做本地验收准备 / 清理。
grant select, insert, update, delete on table public.tree_fruits, public.time_capsules to service_role;
