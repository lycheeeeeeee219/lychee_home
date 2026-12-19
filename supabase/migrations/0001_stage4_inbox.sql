-- 阶段 4：后端基础、小荔枝信箱与主人后台
-- 在 Supabase SQL Editor 或 CLI 中按文件名顺序执行。不要在前端或仓库中放 service_role key。
create extension if not exists pgcrypto;

-- 公共更新数据 / 权限函数 ----------
create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.admin_users a where a.user_id = auth.uid()
  );
$$;

revoke all on function public.is_admin() from public;
grant execute on function public.is_admin() to authenticated;

-- profiles：只允许本人读写，不存邮箱、手机号等不必要信息。
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  nickname text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint profiles_nickname_length
    check (nickname is null or char_length(btrim(nickname)) between 1 and 20)
);

alter table public.profiles enable row level security;
revoke all on table public.profiles from anon, authenticated;
grant select, insert, update on table public.profiles to authenticated;

drop policy if exists "profiles_select_own" on public.profiles;
create policy "profiles_select_own" on public.profiles
  for select to authenticated
  using (id = auth.uid());
drop policy if exists "profiles_insert_own" on public.profiles;
create policy "profiles_insert_own" on public.profiles
  for insert to authenticated
  with check (id = auth.uid());
drop policy if exists "profiles_update_own" on public.profiles;
create policy "profiles_update_own" on public.profiles
  for update to authenticated
  using (id = auth.uid())
  with check (id = auth.uid());

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

revoke all on function public.set_updated_at() from public;
drop trigger if exists profiles_set_updated_at on public.profiles;
create trigger profiles_set_updated_at
  before update on public.profiles
  for each row execute function public.set_updated_at();

-- admin_users：只由迁移维护者用受保护的 SQL 写入；客户端没有读写策略。
create table if not exists public.admin_users (
  user_id uuid primary key references auth.users(id) on delete cascade,
  created_at timestamptz not null default now()
);

alter table public.admin_users enable row level security;
revoke all on table public.admin_users from anon, authenticated;

-- letters：作者只能读、写、删自己的；管理员可读全部和删除。状态修改只走受控 RPC。
create table if not exists public.letters (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  nickname_snapshot text not null default '一位朋友',
  body text not null,
  mood_tag text not null,
  status text not null default 'new',
  handled_at timestamptz,
  handled_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  constraint letters_nickname_length
    check (char_length(btrim(nickname_snapshot)) between 1 and 20),
  constraint letters_body_length
    check (char_length(btrim(body)) between 1 and 500),
  constraint letters_mood_tag
    check (mood_tag in ('energy', 'happy', 'calm', 'tired', 'quiet')),
  constraint letters_status
    check (status in ('new', 'handled'))
);

create index if not exists letters_author_created_idx
  on public.letters (author_id, created_at desc);
create index if not exists letters_created_idx
  on public.letters (created_at desc);

alter table public.letters enable row level security;
revoke all on table public.letters from anon, authenticated;
grant select, insert, delete on table public.letters to authenticated;

drop policy if exists "letters_select_own_or_admin" on public.letters;
create policy "letters_select_own_or_admin" on public.letters
  for select to authenticated
  using (author_id = auth.uid() or public.is_admin());
drop policy if exists "letters_insert_own_new" on public.letters;
create policy "letters_insert_own_new" on public.letters
  for insert to authenticated
  with check (
    author_id = auth.uid()
    and status = 'new'
    and handled_at is null
    and handled_by is null
  );
drop policy if exists "letters_delete_own_or_admin" on public.letters;
create policy "letters_delete_own_or_admin" on public.letters
  for delete to authenticated
  using (author_id = auth.uid() or public.is_admin());

create or replace function public.prepare_letter_insert()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  previous_at timestamptz;
begin
  if auth.uid() is null then
    raise exception '需要匿名会话才能寄信。';
  end if;
  if public.is_admin() then
    raise exception '主人身份不能用来写普通朋友的信。';
  end if;

  new.author_id := auth.uid();
  new.status := 'new';
  new.handled_at := null;
  new.handled_by := null;
  new.created_at := now();

  select max(l.created_at) into previous_at
    from public.letters l where l.author_id = new.author_id;
  if previous_at is not null and new.created_at - previous_at < interval '3 seconds' then
    raise exception '稍等一会儿再寄出下一封。';
  end if;
  return new;
end;
$$;

revoke all on function public.prepare_letter_insert() from public;
drop trigger if exists letters_prepare_insert on public.letters;
create trigger letters_prepare_insert
  before insert on public.letters
  for each row execute function public.prepare_letter_insert();

-- 回信：朋友只读自己信件下的回信；管理员也只能通过函数写入。
create table if not exists public.letter_replies (
  id uuid primary key default gen_random_uuid(),
  letter_id uuid not null references public.letters(id) on delete cascade,
  admin_id uuid references auth.users(id) on delete set null,
  body text not null,
  created_at timestamptz not null default now(),
  constraint letter_replies_body_length
    check (char_length(btrim(body)) between 1 and 1000)
);

create index if not exists letter_replies_letter_created_idx
  on public.letter_replies (letter_id, created_at);

alter table public.letter_replies enable row level security;
revoke all on table public.letter_replies from anon, authenticated;
grant select on table public.letter_replies to authenticated;

drop policy if exists "letter_replies_select_related" on public.letter_replies;
create policy "letter_replies_select_related" on public.letter_replies
  for select to authenticated
  using (
    exists (
      select 1
      from public.letters l
      where l.id = letter_id
        and (l.author_id = auth.uid() or public.is_admin())
    )
  );

-- hugs：一次点击一条，不附带自由文字；朋友只见自己的，管理员可看全部并处理。
create table if not exists public.hugs (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  kind text not null,
  created_at timestamptz not null default now(),
  handled_by uuid references auth.users(id) on delete set null,
  handled_at timestamptz,
  constraint hugs_kind check (kind in ('hug', 'lychee'))
);

create index if not exists hugs_author_created_idx
  on public.hugs (author_id, created_at desc);
create index if not exists hugs_created_idx
  on public.hugs (created_at desc);

alter table public.hugs enable row level security;
revoke all on table public.hugs from anon, authenticated;
grant select, insert, delete on table public.hugs to authenticated;

drop policy if exists "hugs_select_own_or_admin" on public.hugs;
create policy "hugs_select_own_or_admin" on public.hugs
  for select to authenticated
  using (author_id = auth.uid() or public.is_admin());
drop policy if exists "hugs_insert_own_new" on public.hugs;
create policy "hugs_insert_own_new" on public.hugs
  for insert to authenticated
  with check (
    author_id = auth.uid()
    and handled_at is null
    and handled_by is null
  );
drop policy if exists "hugs_delete_admin" on public.hugs;
create policy "hugs_delete_admin" on public.hugs
  for delete to authenticated
  using (public.is_admin());

create or replace function public.prepare_hug_insert()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  previous_at timestamptz;
begin
  if auth.uid() is null then
    raise exception '需要匿名会话才能送出小心意。';
  end if;
  new.author_id := auth.uid();
  new.handled_by := null;
  new.handled_at := null;
  new.created_at := now();

  select max(h.created_at) into previous_at
    from public.hugs h where h.author_id = new.author_id;
  if previous_at is not null and new.created_at - previous_at < interval '2 seconds' then
    raise exception '稍等一会儿再送下一份小心意。';
  end if;
  return new;
end;
$$;

revoke all on function public.prepare_hug_insert() from public;
drop trigger if exists hugs_prepare_insert on public.hugs;
create trigger hugs_prepare_insert
  before insert on public.hugs
  for each row execute function public.prepare_hug_insert();

-- 主人专用 RPC：每个函数内部都重新检查 is_admin()，不以前端显示隐藏作权限。
create or replace function public.admin_set_letter_status(
  p_letter_id uuid,
  p_status text
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception '只有主人可以标记信件状态。' using errcode = '42501';
  end if;
  if p_status not in ('new', 'handled') then
    raise exception '信件的状态不正确。';
  end if;
  update public.letters
    set status = p_status,
        handled_at = case when p_status = 'handled' then now() else null end,
        handled_by = case when p_status = 'handled' then auth.uid() else null end
    where id = p_letter_id;
  if not found then
    raise exception '没有找到这封信。';
  end if;
end;
$$;

create or replace function public.admin_reply_to_letter(
  p_letter_id uuid,
  p_body text
)
returns uuid
language plpgsql
security definer
set search_path = ''
as $$
declare
  reply_id uuid;
begin
  if not public.is_admin() then
    raise exception '只有主人可以回信。' using errcode = '42501';
  end if;
  if char_length(btrim(coalesce(p_body, ''))) not between 1 and 1000 then
    raise exception '回信需要 1～1000 个字。';
  end if;
  if not exists (select 1 from public.letters l where l.id = p_letter_id) then
    raise exception '没有找到这封信。';
  end if;
  insert into public.letter_replies (letter_id, admin_id, body)
    values (p_letter_id, auth.uid(), btrim(p_body))
    returning id into reply_id;
  update public.letters
    set status = 'handled', handled_at = now(), handled_by = auth.uid()
    where id = p_letter_id;
  return reply_id;
end;
$$;

create or replace function public.admin_mark_hug_handled(p_hug_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  if not public.is_admin() then
    raise exception '只有主人可以处理小心意。' using errcode = '42501';
  end if;
  update public.hugs
    set handled_by = auth.uid(), handled_at = coalesce(handled_at, now())
    where id = p_hug_id;
  if not found then
    raise exception '没有找到这份小心意。';
  end if;
end;
$$;

revoke all on function public.admin_set_letter_status(uuid, text) from public;
revoke all on function public.admin_reply_to_letter(uuid, text) from public;
revoke all on function public.admin_mark_hug_handled(uuid) from public;
grant execute on function public.admin_set_letter_status(uuid, text) to authenticated;
grant execute on function public.admin_reply_to_letter(uuid, text) to authenticated;
grant execute on function public.admin_mark_hug_handled(uuid) to authenticated;

-- 真实权限验证（配置后运行）：node scripts/verify-supabase-stage4.mjs
