-- 阶段 7：管理员可维护盲盒和声音角落的显示内容。
-- 设置表只公开读取；写入只能经白名单管理员 RPC，不给匿名 / 普通用户直接写权限。
create table public.site_content_settings (
  key text primary key,
  value jsonb not null,
  updated_by uuid references auth.users(id) on delete set null,
  updated_at timestamptz not null default now(),
  constraint site_content_settings_key_check check (key in ('box_items', 'sound_hub'))
);

alter table public.site_content_settings enable row level security;
revoke all on table public.site_content_settings from anon, authenticated;
grant select on table public.site_content_settings to anon, authenticated;

create policy "site_content_settings_select_all"
on public.site_content_settings for select to anon, authenticated
using (true);

create or replace function public.admin_save_site_content(p_key text, p_value jsonb)
returns void
language plpgsql
security definer
set search_path = public
as $$
begin
  if not public.is_admin() then
    raise exception '只有主人可以维护内容' using errcode = '42501';
  end if;
  if p_key not in ('box_items', 'sound_hub') then
    raise exception '未知的内容设置项' using errcode = '22023';
  end if;
  if p_value is null or jsonb_typeof(p_value) not in ('array', 'object') or octet_length(p_value::text) > 30000 then
    raise exception '内容格式不正确或太长' using errcode = '22023';
  end if;
  insert into public.site_content_settings (key, value, updated_by, updated_at)
  values (p_key, p_value, auth.uid(), now())
  on conflict (key) do update
  set value = excluded.value, updated_by = auth.uid(), updated_at = now();
end;
$$;

revoke all on function public.admin_save_site_content(text, jsonb) from public;
grant execute on function public.admin_save_site_content(text, jsonb) to authenticated;
grant select, insert, update, delete on table public.site_content_settings to service_role;
