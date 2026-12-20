# 备份与恢复

> 备份是主人自己的定期操作。2026-12-20 已通过 service_role 的 REST 只读接口实际导出全部 11 张 public 业务表与 Auth 用户清单到本机被忽略的 `artifacts/backups/supabase-rest-2026-12-19T19-34-21/`（11 个表 JSON + auth-users.json + manifest.json），全量 SHA-256 校验一致。**这是 JSON 业务数据备份，不是可独立重建的完整数据库 dump**：不含 schema / RLS / 函数 / 密码哈希，不能替代下面的 pg_dump + 恢复演练。本机没有可直接使用的 `pg_dump` / Supabase CLI / 数据库密码，真实完整 dump 与恢复演练仍待小荔枝按本文在 Supabase 控制台/装了 PostgreSQL 客户端的电脑操作。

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
2. 在 SQL Editor 按顺序执行 `0001`～`0008` 迁移（如果它是全新空项目）。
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


## 6. 2026-12-20 已执行的 REST 只读数据备份

- 命令：`pnpm backup:supabase:rest`（等价 `node scripts/backup-supabase-rest.mjs`）。读取本机 `.env.local` 的 `VITE_SUPABASE_URL` 与 `SUPABASE_SERVICE_ROLE_KEY`，只做 GET / Auth admin listUsers，不写数据库；不打印任何表内容或邮箱。
- 实际导出目录：`artifacts/backups/supabase-rest-2026-12-19T19-34-21/`（被 `.gitignore` 的 `artifacts/` 忽略，含私信和糖罐正文时属敏感文件，不提交、不分享）。
- 结果：11 张 public 业务表全部导出：profiles 0、admin_users 1、letters 0、letter_replies 0、hugs 0、wall_posts 0、postcards 0、tree_fruits 0、time_capsules 0、site_content_settings 0、game_scores 0；Auth 用户清单 1 个。每张表做了 JSON 解析、行数、主键唯一性与 SHA-256 校验，manifest 全部一致。
- **边界：** REST 导出不是完整数据库备份；没有表结构、RLS / 函数、Storage、Auth 密码哈希 / 登录配置，不能直接替代 `pg_dump`。真实恢复演练（在独立临时 Supabase 项目恢复后走匿名登录 / 写信 / 审核 / 糖罐 / 权力边界）未执行。请仍按第 1～4 节在 Dashboard / PostgreSQL 客户端完成完整 dump 与恢复演练；本备份可作为业务数据的手工 JSON 参考。
