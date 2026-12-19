-- 阶段 5：今日话题 / 夸夸留言墙 / 明信片墙。
-- 所有新内容都先进入 pending，只有白名单管理员能通过受控 RPC 审核、隐藏或删除。
-- 普通访客只能直接读已通过内容；作者只能额外读到自己的记录。

create table public.wall_posts (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references auth.users(id) on delete cascade,
  nickname_snapshot text not null,
  kind text not null,
  topic_slug text,
  body text not null,
  status text not null default 'pending',
  reviewed_by uuid references auth.users(id) on delete set null,
  reviewed_at timestamptz,
  client_token uuid not null,
  created_at timestamptz not null default now(),
  constraint wall_posts_kind_check check (kind in ('praise', 'happy', 'vent', 'topic')),
  constraint wall_posts_status_check check (status in ('pending', 'approved', 'rejected', 'hidden')),
  constraint wall_posts_nickname_len check (char_length(nickname_snapshot) between 1 and 20),
  constraint wall_posts_body_len check (char_length(body) between 1 and 240),
  constraint wall_posts_topic_link check (
    (kind = 'topic' and topic_slug is not null and char_length(topic_slug) between 1 and 60)
    or (kind <> 'topic' and topic_slug is null)
  ),
  constraint wall_posts_author_token_key unique (author_id, client_token)
);

create index wall_posts_public_idx on public.wall_posts (status, created_at desc);
create index wall_posts_kind_public_idx on public.wall_posts (kind, status, created_at desc);
create index wall_posts_author_idx on public.wall_posts (author_id, created_at desc);

alter table public.wall_posts enable row level security;
revoke all on table public.wall_posts from anon, authenticated;
grant select on table public.wall_posts to anon, authenticated;
grant insert on table public.wall_posts to authenticated;

create policy "wall_posts_select_public_or_own"
on public.wall_posts for select to anon, authenticated
using (status = 'approved' or author_id = auth.uid());

create policy "wall_posts_select_admin"
on public.wall_posts for select to authenticated
using (public.is_admin());

create policy "wall_posts_insert_own_pending"
on public.wall_posts for insert to authenticated
with check (
  author_id = auth.uid()
  and status = 'pending'
  and reviewed_by is null
  and reviewed_at is null
);

create or replace function public.prepare_wall_post_insert()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  new.author_id := auth.uid();
  new.nickname_snapshot := coalesce(nullif(btrim(new.nickname_snapshot), ''), '一位朋友');
  new.body := btrim(new.body);
  if new.kind <> 'topic' then
    new.topic_slug := null;
  end if;
  -- 无论客户端传来什么，新内容只能在待审核状态，审核字段永远不能自填。
  new.status := 'pending';
  new.reviewed_by := null;
  new.reviewed_at := null;
  new.created_at := now();
  return new;
end;
$$;

create trigger wall_posts_prepare_insert
before insert on public.wall_posts
for each row execute function public.prepare_wall_post_insert();

revoke all on function public.prepare_wall_post_insert() from public;

create table public.postcards (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null references auth.users(id) on delete cascade,
  nickname_snapshot text not null,
  city text not null,
  message text not null,
  illustration_key text not null,
  status text not null default 'pending',
  reviewed_by uuid references auth.users(id) on delete set null,
  reviewed_at timestamptz,
  client_token uuid not null,
  created_at timestamptz not null default now(),
  constraint postcards_status_check check (status in ('pending', 'approved', 'rejected', 'hidden')),
  constraint postcards_nickname_len check (char_length(nickname_snapshot) between 1 and 20),
  constraint postcards_city_len check (char_length(city) between 1 and 30),
  constraint postcards_message_len check (char_length(message) between 1 and 120),
  constraint postcards_illustration_check check (
    illustration_key in ('orchard_morning', 'lychee_tea', 'rain_window', 'night_lantern')
  ),
  constraint postcards_author_token_key unique (author_id, client_token)
);

create index postcards_public_idx on public.postcards (status, created_at desc);
create index postcards_illustration_public_idx on public.postcards (illustration_key, status, created_at desc);
create index postcards_author_idx on public.postcards (author_id, created_at desc);

alter table public.postcards enable row level security;
revoke all on table public.postcards from anon, authenticated;
grant select on table public.postcards to anon, authenticated;
grant insert on table public.postcards to authenticated;

create policy "postcards_select_public_or_own"
on public.postcards for select to anon, authenticated
using (status = 'approved' or author_id = auth.uid());

create policy "postcards_select_admin"
on public.postcards for select to authenticated
using (public.is_admin());

create policy "postcards_insert_own_pending"
on public.postcards for insert to authenticated
with check (
  author_id = auth.uid()
  and status = 'pending'
  and reviewed_by is null
  and reviewed_at is null
);

create or replace function public.prepare_postcard_insert()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  new.author_id := auth.uid();
  new.nickname_snapshot := coalesce(nullif(btrim(new.nickname_snapshot), ''), '一位朋友');
  new.city := btrim(new.city);
  new.message := btrim(new.message);
  new.status := 'pending';
  new.reviewed_by := null;
  new.reviewed_at := null;
  new.created_at := now();
  return new;
end;
$$;

create trigger postcards_prepare_insert
before insert on public.postcards
for each row execute function public.prepare_postcard_insert();

revoke all on function public.prepare_postcard_insert() from public;

-- 审核、隐藏、删除都只能通过白名单管理员 RPC；普通账号没有 update / delete 表权限。
create or replace function public.admin_set_wall_post_status(p_post_id uuid, p_status text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception '只有主人可以审核留言' using errcode = '42501';
  end if;
  if p_status not in ('approved', 'rejected', 'hidden') then
    raise exception '无效的审核状态' using errcode = '22023';
  end if;
  update public.wall_posts
  set status = p_status, reviewed_by = auth.uid(), reviewed_at = now()
  where id = p_post_id;
  if not found then
    raise exception '找不到这条留言' using errcode = 'P0002';
  end if;
end;
$$;

create or replace function public.admin_delete_wall_post(p_post_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception '只有主人可以删除留言' using errcode = '42501';
  end if;
  delete from public.wall_posts where id = p_post_id;
  if not found then
    raise exception '找不到这条留言' using errcode = 'P0002';
  end if;
end;
$$;

create or replace function public.admin_set_postcard_status(p_postcard_id uuid, p_status text)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception '只有主人可以审核明信片' using errcode = '42501';
  end if;
  if p_status not in ('approved', 'rejected', 'hidden') then
    raise exception '无效的审核状态' using errcode = '22023';
  end if;
  update public.postcards
  set status = p_status, reviewed_by = auth.uid(), reviewed_at = now()
  where id = p_postcard_id;
  if not found then
    raise exception '找不到这张明信片' using errcode = 'P0002';
  end if;
end;
$$;

create or replace function public.admin_delete_postcard(p_postcard_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception '只有主人可以删除明信片' using errcode = '42501';
  end if;
  delete from public.postcards where id = p_postcard_id;
  if not found then
    raise exception '找不到这张明信片' using errcode = 'P0002';
  end if;
end;
$$;

revoke all on function public.admin_set_wall_post_status(uuid, text) from public;
revoke all on function public.admin_delete_wall_post(uuid) from public;
revoke all on function public.admin_set_postcard_status(uuid, text) from public;
revoke all on function public.admin_delete_postcard(uuid) from public;
grant execute on function public.admin_set_wall_post_status(uuid, text) to authenticated;
grant execute on function public.admin_delete_wall_post(uuid) to authenticated;
grant execute on function public.admin_set_postcard_status(uuid, text) to authenticated;
grant execute on function public.admin_delete_postcard(uuid) to authenticated;

-- 仅 server-only 的 service_role 可用于本地真实验收准备 / 清理与主人维护；
-- 不扩大 anon / authenticated 的权限。
grant select, insert, update, delete on table public.wall_posts, public.postcards to service_role;
