-- 0008：明信片插画从 4 张扩展到 12 张。
-- 只扩展 postcards.illustration_key 的 CHECK；不改其他字段、RLS、审核状态、举报/删除/管理员权限或用户数据。
-- 不要修改已经执行过的 0003_stage5_wall_postcards.sql；在 0007 之后执行本文件。
begin;

alter table public.postcards
  drop constraint if exists postcards_illustration_check;

alter table public.postcards
  add constraint postcards_illustration_check check (
    illustration_key in (
      'orchard_morning',
      'lychee_tea',
      'rain_window',
      'night_lantern',
      'firefly_forest',
      'seaside_letter',
      'hill_train',
      'corner_flower_shop',
      'ginkgo_autumn',
      'rooftop_sunset',
      'snowy_window',
      'starlit_camp'
    )
  );

commit;
