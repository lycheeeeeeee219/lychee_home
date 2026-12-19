# 阶段 4 后端配置：Supabase

> 2026-12-19 更新：小荔枝已完成前 5 步，并在本机 `.env.local` 加入了 `SUPABASE_SERVICE_ROLE_KEY`，也已在 SQL Editor 执行 `0002_stage4_service_role_grants.sql` 与 `0003_stage5_wall_postcards.sql`。阶段 4：真实 A、B 匿名用户 + 临时管理员权限验收 16/16、管理员浏览器端到端 9/9、信箱端到端 3/3、失败注入 5/5 通过，为**待验收**。阶段 5：权限验收 16/16、真实浏览器 A/B/管理员审核端到端 21/21、失败 / 刷新草稿 / 重试 5/5 通过，也是**待验收**。阶段 6：`0004_stage6_tree_capsules.sql` 已由小荔枝执行；真实权限验收 23/23（原子性槽位 / 并发 / 管理员隐藏删除 / 糖罐服务器解锁 / 管理员直查 0 行）、真实浏览器端到端 10/10，状态为**待验收**；阶段 7 尚未开始。以下步骤保留作复验与换项目时的指南。

## 1. 建项目和填两项公开变量

1. 在 <https://supabase.com/dashboard> 新建一个项目（免费层即可；免费项目长期不活跃可能暂停，见第 8 节）。
2. 打开 **Project Settings → API**：
   - 复制 **Project URL**；
   - 复制 **anon public** key。
3. 在项目根目录复制 `.env.example` 为 `.env.local`，填入：

```dotenv
VITE_SUPABASE_URL=https://你的项目.supabase.co
VITE_SUPABASE_ANON_KEY=你的-anon-public-key
```

4. 重启 `pnpm dev`（Vite 只启动时读取环境变量）。
5. **不要**把 `service_role` key、数据库密码或 SMTP 密钥放进任何 `VITE_*` 变量；这些会被打包到浏览器。`.env.local` 已被 `.gitignore` 忽略，不提交。

## 2. 打开登录和 URL 回调

在 Supabase Dashboard：

1. **Authentication → Providers / Sign In**：打开 **Allow anonymous sign-ins**。匿名朋友不需要邮箱或手机号；只有主人登录用邮箱魔法链接。
2. **Authentication → URL Configuration**：
   - **Site URL**：本地先填 `http://127.0.0.1:5173`；上线后改成真实站点地址。
   - **Redirect URLs** 至少加：

```text
http://127.0.0.1:5173/admin
http://localhost:5173/admin
https://你的线上域名/admin
```

主人登录页会用当前站点的 `/admin` 作为魔法链接回调。部署地址确定后再补线上那一条。

## 3. 执行版本化迁移

迁移文件在 `supabase/migrations/`，必须按文件名顺序全部执行：

1. `0001_stage4_inbox.sql` — 阶段 4：profiles、admin_users、letters、letter_replies、hugs、RLS 与主人 RPC。
2. `0002_stage4_service_role_grants.sql` — 阶段 4 修正：仅给 **server-only** 的 `service_role` 明确授予五张表的读写权限（供主人白名单维护与本地验收清理）；不扩大 `anon` / `authenticated` 的任何权限。第一次实际管理员验收因 42501 失败后新增；必须在已执行 0001 的项目里补执行。
3. `0003_stage5_wall_postcards.sql` — 阶段 5：`wall_posts`、`postcards` 两表、RLS、管理员审核 / 隐藏 / 删除 RPC、`client_token` 去重与长度 / 类型 / 插画白名单约束；已由小荔枝执行。
4. `0004_stage6_tree_capsules.sql` — 阶段 6：`tree_fruits`（29 个固定槽位、每人一颗、管理员隐藏 / 删除 RPC）、`time_capsules`（按 UTC 存储、服务器 now() 解锁、作者私密读取、管理员受控函数、分享到墙 RPC）；已由小荔枝执行。
5. 阶段 7～8 的后继迁移尚未开始（配置后继续编写，文件名续用 `0005_` 等）。不要凭空创建后继迁移。

两种方式任选其一：

### A. Supabase CLI（推荐）

```powershell
npx supabase@latest login
npx supabase@latest link --project-ref 你的-project-ref
npx supabase@latest db push
```

CLI 会记录已执行的迁移版本；不要手工改已应用的迁移。这里没有在本机运行过 CLI，因为本机没有全局 Supabase CLI、Docker 或项目登录凭据。

### B. SQL Editor 手工执行

在 Dashboard → SQL Editor 新建查询，**按文件名顺序**复制整个文件并运行。脚本用 `create table if not exists`、`create or replace function`、`drop policy if exists` 便于重跑，但第一次建立仍建议在空项目执行并保留完整输出。

## 4. 把主人加入白名单

管理员身份只看数据库里的 `admin_users`，不看前端邮箱、路由或可修改的元数据。

1. 填好 `.env.local` 并重启后，打开 `/admin/login`，填**主人自己的邮箱**发送登录链接，再从邮箱点开链接回到 `/admin`。
2. 第一次登录时还没有管理员记录，页面会显示“这个账号不在主人白名单里”，并把当前用户 UUID 列出来。
3. 在 SQL Editor 运行（把 UUID 换成页面显示的那一串）：

```sql
insert into public.admin_users (user_id)
values ('00000000-0000-0000-0000-000000000000')
on conflict (user_id) do nothing;
```

4. 刷新 `/admin` 应该看到后台总览。登录后使用的仍是普通 anon key + 本人邮箱会话，不需要管理员密钥。

不要用别人的邮箱或在前端把自己“写成管理员”；`admin_users` 对 `anon` / `authenticated` 没有任何读写权限，只能由受保护的 SQL 迁移维护。

## 5. 现在可以验证什么

配置好后：

- `/letters`：可以写 1～500 字的信、选心情标签，寄出后看自己的信与回信，并删除自己的信。
- `/letters/new`：第一次寄出时会自动创建随机匿名会话，不需要邮箱或手机号；失败保留输入，成功后跳到信件详情。
- `/admin/login` → `/admin` → `/admin/inbox`：主人可以看全部信、回信、标为看过、删除；看抱抱 / 小荔枝并标为处理 / 删除。
- `/quiet`：页面会自动换成“送一个抱抱 / 送一颗小荔枝”，一次点击一条，写入 `hugs`；数据库端设置了 2 秒冷却。没有配置后端时仍保留原来的本地“口袋”，并诚实说明没有发出。
- 书屋首页：当前只有已完成并验证的 `/letters` 会按 `isBackendConfigured` 变为“可以进去”；`configuredOpenRoomPaths` 只包含已验收的房间。还没实现的后端房间继续是“正在布置”，不会因为填了两个变量就全部点亮。阶段 3 的本地房间和所有已有测试不受影响。

如果页面提示“还没有配置”，请确认 `.env.local` 两个变量都已填、`pnpm dev` 已重启；`isBackendConfigured` 要求 URL 以 http(s) 开头且 anon key 至少有 20 个字符。

## 6. 真实权限验证（已通过；以下保留复验步骤）

配置好真实项目后，用 `scripts/verify-supabase-stage4.mjs` 在 **两个匿名会话 + 一个临时管理员会话**里直接调用接口验证，而不是只看按钮隐藏。脚本会自动读取 `.env.local` 里的两个公开 `VITE_` 值；为了创建并清理临时管理员测试用户，还需要本机的 **`SUPABASE_SERVICE_ROLE_KEY`**。本轮真实运行结果为 **16/16 通过**：覆盖 A/B 写信、相互隔离、不能 update、不能读白名单、不能调用管理员 RPC、`is_admin()` 白名单、管理员读信与受控回信、回信仅作者可见、抱抱处理与删除、管理员删信级联。也可以按下面的清单在两个浏览器里手测：

1. A、B 分别匿名登录并各写一封信；A 的 `/letters` 只能看到 A 自己的，直接查询 B 的 id 返回空。
2. A 调用 `update` 或改写 `status` / `handled_by` / `author_id` 失败（没有 update 授权与管理员策略）；签入 `admin_users` 的账号才能读到所有信并调用 `admin_*` RPC。
3. 管理员回复后，A 在 `/letters/:id` 看到回信；B 看不到 A 的回信。删除信后回信级联消失。
4. 普通账号调用 `admin_set_letter_status`、`admin_reply_to_letter`、`admin_mark_hug_handled` 都应当被数据库拒绝。
5. 在 `/quiet` 送出一份抱抱后，管理员 `/admin/inbox` 能看到；朋友本地口袋页在配置后不再出现。

**本机管理员验收所需变量（不要把值发到聊天里）：**

1. 在 Supabase Dashboard → Project Settings → API 复制 **service_role** key。
2. 只在本地 `.env.local` **追加**一行（没有 `VITE_` 前缀，不会打进前端代码；`.env.local` 已被 git 忽略。小荔枝已经完成这一步）：

```dotenv
SUPABASE_SERVICE_ROLE_KEY=粘贴本地值，不要写进任何 VITE_ 变量或 .env.example
```

3. 也可以不改文件，只在准备运行命令的 PowerShell 进程里设置 `$env:SUPABASE_SERVICE_ROLE_KEY='…'`，用完关闭终端。不要把值发到聊天、写进日志、截图或提交。
4. 在 Supabase SQL Editor 执行 `supabase/migrations/0002_stage4_service_role_grants.sql`（只需一次）。这一步修复 `service_role` 对 `admin_users` 等五张表的 42501 权限错误；它仍然只是服务端角色，不会给浏览器多出任何权限。
5. 运行 `pnpm verify:supabase:stage4`。脚本用 service_role 只在本地创建临时管理员、写入临时 `admin_users`，在 finally 中清理临时用户和测试数据；不会在前端加载它，也不打印密钥。验收后建议从 `.env.local` 删掉这一行。
6. 脚本已通过，真实输出已写入 [PROGRESS.md](./PROGRESS.md)；阶段 4 已标为“待验收”。验收后可把本地 `.env.local` 的 service key 行删掉；自动化产生的匿名测试用户已在阶段 5 清理，Auth 目前只剩主人邮箱账号。

### 6.1 阶段 5：公开留言与审核的真实验收

阶段 5 不依赖主人邮箱 magic link 发送新邮件，使用已有管理员会话或本地临时管理员即可验收；小荔枝告知邮箱暂时无法发送新链接时，阶段 5 照常继续。真实执行步骤：

1. 小荔枝已在 SQL Editor 执行 `0003_stage5_wall_postcards.sql`（只执行这一个新文件）。
2. `pnpm verify:supabase:stage5`：**16/16 通过**。用真实 A、B 匿名用户、未登录访客和临时管理员直接检查：默认待审核、伪造 approved 被触发器改回、未登录看不到、A/B 隔离、普通用户不能 update / delete / 调管理员 RPC、管理员通过 / 驳回 / 隐藏 / 删除，以及公开可见性变化。未执行 0003 时脚本会提示 PGRST205 并退出 2。
3. 管理员浏览器端到端 21/21：`/admin/wall` 逐条通过 / 驳回 / 隐藏 / 删除；390px 的 `/wall`、`/topics`、`/postcards` 与 1440px 审核页真实点测；失败注入 / 刷新草稿 / 重试 5/5。
4. 公开墙与审核的界面流程见 README 的“公开内容的发布流程”；真实结果与仍需人工确认事项见 PROGRESS 阶段 5。

## 7. 阶段边界与常见问题

- **未配置不应白屏**：所有后端点在没有 `.env.local` 时显示“正在布置 / 还在等后端配置”，不请求 Supabase，不显示假信或假回信。
- **没有迁移表**：界面会提示“后端的数据表还没有建好。请先执行 supabase/migrations 里的 SQL。”——请按第 3 节执行。
- **没有匿名登录**：写第一封信或送出抱抱时会提示确认已开启 Anonymous Sign-Ins。
- **管理员一直不是管理员**：你登录邮箱会话的用户 UUID 需要在 `admin_users` 里；重新查 Authentication → Users 的 UUID，而不是填邮箱。
- **RLS 关闭/改弱**：不要把表 RLS 关掉来“修问题”。策略都在迁移里；真实测试失败先看 SQL 是否全部执行。
- **没有 `service_role` 也能工作**：浏览器只使用 anon key；管理员操作通过本人会话 + RPC + RLS 完成。部署平台的环境变量也只需要这两个 `VITE_` 公开值。

## 8. 免费额度与风险

免费项目有数据库、Auth 用户数、Storage 与带宽额度；本小屋朋友量小，但不要把它当成无限免费或永久在线。Supabase 免费项目长期不活跃可能被暂停，超过免费额度可能收费或限制访问；正式上线前在 Dashboard 核对当期额度和计费设置，并至少每月做一次备份（备份方法会在阶段 8 的部署文档里给出，当前尚未交付）。不要为了测试而批量注册真实账号或上传版权不清的素材。


### 6.2 阶段 6：共同树与时空糖罐的真实验收

- 小荔枝已执行 `0004_stage6_tree_capsules.sql`。
- `pnpm verify:supabase:stage6`：**23/23 通过**（五个真实匿名会话并发挂果子、槽位互异、A/B 隔离、管理员隐藏 / 恢复 / 删除、过去时间被拒、锁定期间管理员直接 SELECT 0 行、受控函数仅返回已解锁给小荔枝的信、解锁后不可改正文、分享仍走审核）。
- 真实浏览器端到端 10/10：`/tree` A/B 挂上 / 修改 / 取下及真实计数，`/capsules/new` 封存、改信、等待解锁、分享审核；390px 控制台 0 错误。
- 通用浏览器验收：开发 / 生产各 180/180；`typecheck`、30 文件 144 项测试、138 模块构建通过。
- 结果和未人工验证项见 PROGRESS 阶段 6；全部需自定义内容在 `CUSTOMIZE_CHECKLIST.md`，留到最后统一提醒。

## 体验优化追加：游戏角与小屋榜（0006，需主人执行）

- 新增版本化迁移 `supabase/migrations/0006_games_leaderboard.sql`，放在已有迁移之后按顺序在 Supabase SQL Editor 执行；不要重跑或修改 0001～0005 的既有内容。
- 该迁移创建 `public.game_scores` 表（RLS 开启，anon / authenticated 无表读写权限）、榜单排序索引，以及以下受保护 RPC：`submit_game_score`、`list_game_leaderboard`、`withdraw_game_score`、`admin_list_game_scores`、`admin_set_game_score_hidden`、`admin_delete_game_score`。
- 前提：Supabase 项目的 anonymous sign-in 已按站内信箱等匿名功能开启（`VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY` 已配置）；主人管理员白名单使用既有 0002/0003 的 `is_admin()` 机制，无需新配置。
- 首次点击“上传最好成绩”时前端会建立 / 复用当前浏览器的 Supabase 匿名会话。清除站点数据或换设备后匿名身份会改变，不能再找回 / 撤回旧身份的小屋榜成绩；本机游戏记录仍可继续用。
- 执行迁移后建议先用两个匿名浏览器会话和管理员会话验证：上传、A 不能撤回 B、隐藏后公开榜不含该条、更差成绩不覆盖、并发 / 重复上传不多行。未执行迁移前不要宣称数据库权限或上传流程已验证。

### 追加（2026-12-20）：0007 接荔枝五档榜迁移

- 新的版本化迁移文件：`supabase/migrations/0007_catch_speed_leaderboards.sql`，请放在已执行的 `0006_games_leaderboard.sql` 之后、在 Supabase SQL Editor 执行。**不要改已执行的 0006，也不要重跑 0006。**
- 迁移把原有 `catch` + `standard` 的成绩无损改到 `speed3`（正好 / 原始 1.00×），新接荔枝上传/查看/撤回/管理员筛选使用 `speed1`～`speed5` 五个内部键；记忆榜（`standard`）和灯阵三档榜保持不变。
- 未执行 0007 前：接荔枝本机可正常玩、本机按档内保存；但公开榜新档位 RPC 会返回“未知的榜单”，上传 / 查看新五档榜不可用（旧 standard 仍是旧榜）。这不是配置错误，执行迁移后需按测试脚本重新验收。
- 执行后在本地运行 `node $pnpm verify:supabase:games` 复验五档/权限；再跑 `verify-games-browser` 验证记忆榜、管理员页面不回归。

