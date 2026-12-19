# 备份与恢复

> 备份是主人自己的定期操作。本机没有可直接使用的 `pg_dump` / Supabase CLI / 数据库密码，**本轮没有替小荔枝实际导出生产备份**；下面给出可直接照做的两种方法与恢复步骤。执行前确认你使用的是当前要备份的 Supabase 项目。

## 1. 最简单：Supabase 控制台备份 / 表导出

1. Supabase Dashboard → **Database → Backups**：查看当前套餐是否有每日备份 / PITR，按界面创建或下载；免费套餐可能没有完整备份能力，见页面提示。
2. 需要手工导出时：**Table Editor → 选择表 → Export to CSV**（或 SQL Editor 导出查询结果）。至少分别导出：`profiles`、`admin_users`、`letters`、`letter_replies`、`hugs`、`wall_posts`、`postcards`、`tree_fruits`、`time_capsules`、`site_content_settings`。
3. CSV 不包含 Auth 用户与 RLS / 函数，**不能单独当作完整恢复包**；完整备份请用下一节的数据库全量备份。

## 2. 完整逻辑备份（需要 PostgreSQL 客户端工具）

在已经安装 `pg_dump` 的电脑（或用 Supabase CLI `supabase db dump`）对项目 Direct connection string / Session pooler 连接串运行。不要用只有 `anon` / `service_role` 的 REST API key 代替数据库密码。

```powershell
# 从 Supabase Project Settings → Database 复制连接串；密码放本机环境变量，不要写进仓库。
$env:PGPASSWORD = '你的数据库密码（不要提交）'
pg_dump --dbname "postgresql://postgres:<PROJECT_REF>@aws-0-<REGION>.pooler.supabase.com:5432/postgres?sslmode=require" `
  --format=custom --file ".\backups\xiaolizhi-$(Get-Date -Format yyyyMMdd-HHmmss).dump"
```

若你的项目是直连主机，把 `--dbname` 换成控制台显示的 Direct connection string，端口可能是 5432 / 6543，按控制台实际为准。`--format=custom` 用 `pg_restore` 恢复；也可以 `--format=plain --file backup.sql` 得到可读 SQL。

Supabase CLI 方式（已安装并登录时）：

```powershell
supabase db dump --db-url "<你的完整数据库连接串>" -f .\backups\schema-and-data.sql
```

## 3. 恢复

1. 先在 Supabase 新建一个**临时 / 测试项目**，不要直接覆盖线上数据库。
2. 在 SQL Editor 按顺序执行 `0001`～`0005` 迁移（如果它是全新空项目）。
3. 自定义 dump：

   ```powershell
   $env:PGPASSWORD = '测试项目的数据库密码'
   pg_restore --dbname "postgresql://postgres:<TEST_REF>@...:5432/postgres?sslmode=require" `
     --clean --if-exists .\backups\xiaolizhi-YYYYMMDD-HHMMSS.dump
   ```

   plain SQL：`psql "$env:TEST_DB_URL" -f .\backups\xxx.sql`。
4. Auth 用户 / 登录方式由 Supabase 的 Auth 备份机制管理；仅导出 `public` 表不会恢复 Auth 账号和 owners 映射。若迁移到新 Supabase 项目，需同步 Auth 设置（Anonymous Sign-Ins、URL Configuration、管理员邮箱登录、邮件服务）并在新项目重新建立 `admin_users` 白名单；数据里的 `auth.users.id` 必须是新项目存在的用户。
5. 恢复后逐项验证：匿名登录 / 写信 / 回信，公开墙只显示 approved，树槽位唯一，糖罐锁定 / 解锁与管理员受控函数，然后才切换前端环境变量。

## 4. 建议频率与注意

- 每次执行新迁移、上线部署或改 RLS / 管理员函数**之前**先备份；平时至少每月一次并偶尔做一次恢复演练。
- 备份文件包含私信与糖罐正文，视为敏感文件：只存本机加密盘 / 私有位置，不提交、不发群、不放进前端项目。
- 免费 Supabase 项目长期不活跃可能被暂停，免费额度也可能调整。请在 Dashboard 核对当期备份能力与计费设置；不要假设免费会自动永久保留。
- 不要把 `service_role` key、数据库密码或备份写进 Git；`artifacts/`、`.env.local`、`dist/` 已被 `.gitignore` 忽略（请自行确认 `.gitignore` 仍生效）。
- 备份能防误删，但不能防共享密码泄露；账号使用 MFA 和最小权限。

## 5. 本地当前已验证的恢复缓冲

- 本机 `artifacts/qa/` 中保留了各阶段浏览器验收日志、截图、Lighthouse JSON（不是数据库备份，仅验收证据）。
- `supabase/migrations/0001`～`0005` 是完整数据库结构 / 权限的版本化重建来源；**它们不包含用户数据**，所以仍需上面的数据备份。
