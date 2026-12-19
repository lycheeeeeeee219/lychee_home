-- 阶段 4 修正：Supabase 的 service_role 只用于服务端 / 迁移与本地验收脚本，
-- 永远不会进入浏览器。某些项目不会自动把新建表的权限授予 service_role，
-- 因此在这里显式授权，避免主人临时管理员白名单维护与本地验收清理被 42501 拒绝。
--
-- 这是 server-only 的角色；不要给 anon 或 authenticated 增加任何权限。
grant usage on schema public to service_role;
grant select, insert, update, delete on table
  public.profiles,
  public.admin_users,
  public.letters,
  public.letter_replies,
  public.hugs
to service_role;
