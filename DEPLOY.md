# 上线部署（Vercel + Supabase）

> 本文是从零上线步骤与交接。当前实际可用的线上主入口是 GitHub Pages：<https://lycheeeeeeee219.github.io/>（根地址 200；最新首页 `assets/index-Bm3z_GKu.js`）。旧的 Vercel 地址 <https://lycheehomeforlove.vercel.app/> 在部分网络被 DNS 污染，仅作备选；最新主仓库源码提交见 `PROGRESS.md` 的 2026-12-20 收口记录。完整数据库备份/恢复演练、真机与 GitHub Pages 域名的管理员 magic-link 回调仍需在小荔枝账号/可访问网络确认。

## 1. 准备

- Supabase 项目（已有本项目时可直接用）；Vercel 账号；一个可放入 Git 的仓库（GitHub 等）。
- 本项目根目录：`xiaolizhi-summer-house/`。Node.js ≥ 22.12；包管理器 pnpm 10.28.1（`packageManager` 已锁定）。
- 不要把 `.env.local`、`SUPABASE_SERVICE_ROLE_KEY`、数据库密码、邮箱登录链接提交或粘贴到任何前端变量。

## 2. Supabase 从零配置

1. 在 <https://supabase.com/dashboard> 新建项目，等待状态就绪。
2. **Project Settings → API** 复制 Project URL 与 anon public key；只用于浏览器。
3. **Authentication → Sign In / Providers** 打开 **Anonymous Sign-Ins**（朋友写第一封信、第一条留言、挂第一颗果子、写第一只糖罐时自动创建匿名身份，不需要邮箱）。
4. **Authentication → URL Configuration**：
   - Site URL 填线上地址，例如 `https://你的域名`；
   - Redirect URLs 至少包含：
     - `http://127.0.0.1:5173/admin`（本地复验）
     - `https://你的域名/admin`（线上主人登录）
   - 实际线上域名以 Vercel 提供的为准；自定义域名上线后再补它的 `/admin`。
5. **SQL Editor** 按文件名顺序执行（只执行一次，已执行过的不要重跑）：
   1. `supabase/migrations/0001_stage4_inbox.sql`
   2. `supabase/migrations/0002_stage4_service_role_grants.sql`
   3. `supabase/migrations/0003_stage5_wall_postcards.sql`
   4. `supabase/migrations/0004_stage6_tree_capsules.sql`
   5. `supabase/migrations/0005_stage7_admin_content.sql`
   6. `supabase/migrations/0006_games_leaderboard.sql`
   7. `supabase/migrations/0007_catch_speed_leaderboards.sql`

   全部都应显示成功。若执行到某步报错，先停止后面的步骤并看完整错误，不要跳过 RLS 或安全函数。
6. 用主人邮箱在线上 `/admin/login` 登录一次（需要 Supabase 能发送 magic link）；把页面显示的账号 UUID 加入白名单。可在 SQL Editor 运行：

   ```sql
   insert into public.admin_users (user_id) values ('你的主人账号UUID');
   ```

   然后访问 `/admin` 或 `/admin/wall` 确认白名单生效。临时白名单管理员只用于本地验收脚本，不应留在生产。

## 3. 用 Vercel 部署

1. 在 GitHub（或其他 Git 平台）新建仓库，把 `xiaolizhi-summer-house/` 推上去；`.env.local`、`artifacts/`、`dist/` 已被忽略。**先确认仓库里没有 `.env.local` 或任何 service_role key。**
2. 在 <https://vercel.com/new> 导入仓库。项目根目录若是仓库下的子目录，Root Directory 选 `xiaolizhi-summer-house`。
3. 框架预设选 **Vite**（或 Other），确认：
   - Install Command：`pnpm install --frozen-lockfile`
   - Build Command：`pnpm build`
   - Output Directory：`dist`
   - Node.js 版本 22.x 或更新（Vercel 项目设置里选）。
   - 仓库已含 `vercel.json`：把所有路径 rewrite 到 `/index.html`，这样 `/admin`、`/letters/:id`、`/capsules/:id` 深链接刷新不会 404。
4. **Environment Variables**（Production，建议 Preview 也填同一组；不要加 service_role）：

   | Name | Value |
   | --- | --- |
   | `VITE_SUPABASE_URL` | 你的 Project URL |
   | `VITE_SUPABASE_ANON_KEY` | 你的 anon public key |

   保存后在 Deployments 里触发 Redeploy，环境变量只在新的构建里生效。
5. 部署成功后先打开 Vercel 给的 `https://xxx.vercel.app`；回到 Supabase Authentication 把 Site URL / Redirect URLs 加上这个域名与 `/admin`，再等几十秒生效。
6. 首次线上验收：
   - 首页 → 轻推木门 → 室内三个保留角落、游戏角与 8 个后端房间；旧 `/chat`、`/quiz` 应显示 404；
   - 在 `/mood` 记一次心情、在 `/games/catch` 选档接一局；
   - 在 `/letters/new` 匿名写一封测试信；在 `/letters` 看到它；
   - 用主人邮箱登录 `/admin/login` → `/admin/inbox` 回复；朋友端重新打开 `/letters/:id` 能看到回信；
   - `/admin/wall` 审核一条留言、`/admin/tree` 隐藏再恢复一颗果子、`/admin/capsules` 空状态（不应出现未解锁或给未来自己的信）；
   - 直接刷新 `/admin`、`/letters/<id>`、`/capsules` 等深链接应当是页面而不是 Vercel 404；
   - 浏览器控制台没有红色错误。最后删除线上测试信 / 留言 / 果子 / 糖罐。

## 4. 可选：自定义域名

Vercel 项目 → Settings → Domains 添加域名，按界面提示去 DNS 服务商添加 A / CNAME 记录；等待证书签发。之后回 Supabase Authentication → URL Configuration 把 Site URL 改为自定义域名，并把 `https://自定义域名/admin` 加入 Redirect URLs。Vercel 的环境变量不需要因域名改变，但改了环境变量或代码后要重新部署。

## 5. 更新、回滚与常见问题

- 只改文字：重新部署后浏览器拿新代码。管理员能在 `/admin/content` 即时改盲盒 / 声音文字（刷新看见），不用重新构建。
- 线上内容字体 / 图片从本项目 `public/` 出，不依赖第三方字体或外链音频。
- Vercel 回滚到上一个成功部署：Deployments → 选择旧版本 → Promote / Rollback。**数据库迁移不会随部署回滚**；改动迁移前先备份。
- 线上登录没收到 magic link：确认 Authentication 的 Email 提供方可用、Site/Redirect URL 已保存、垃圾邮件；可用 `/admin/login` 的同一邮箱重试。
- 匿名提交失败：确认 Anonymous Sign-Ins 开启、线上环境变量已在新构建中、迁移都执行成功。
- 如果登录后一直显示不在白名单：确认 `admin_users` 里是登录后的 `auth.users.id`（不是邮箱字符串），白名单修改后刷新页面。
- **不要把 Supabase service_role key 填进任何 `VITE_` 变量或 Vercel 前端环境变量**；它只留在本机 `.env.local` 供权限验收脚本使用，验收后建议删除。

## 6. 备份与限制

上线前 / 每次迁移前先读 [BACKUP.md](./BACKUP.md) 做备份；免费额度、不活跃项目可能暂停等提示也写在 BACKUP.md 和 PRIVACY.md。不要把免费服务当成永久保证。

## 体验优化追加：游戏角与小屋榜上线前

- 上线前请在 Supabase SQL Editor 执行 `supabase/migrations/0006_games_leaderboard.sql`（位于 0001～0005 之后），并确认 Supabase Auth 的 anonymous sign-in 开启（站内匿名功能本来就依赖它）。
- 游戏角本地部分不需要新环境变量；小屋榜复用现有 `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY`。不要把 `SUPABASE_SERVICE_ROLE_KEY` 放进前端环境变量。

### 追加（2026-12-20）：0007 接荔枝五档榜迁移

- 新的版本化迁移文件：`supabase/migrations/0007_catch_speed_leaderboards.sql`，请放在已执行的 `0006_games_leaderboard.sql` 之后、在 Supabase SQL Editor 执行。**不要改已执行的 0006，也不要重跑 0006。**
- 迁移把原有 `catch` + `standard` 的成绩无损改到 `speed3`（正好 / 原始 1.00×），新接荔枝上传/查看/撤回/管理员筛选使用 `speed1`～`speed5` 五个内部键；记忆榜（`standard`）和灯阵三档榜保持不变。
- 未执行 0007 前：接荔枝本机可正常玩、本机按档内保存；但公开榜新档位 RPC 会返回“未知的榜单”，上传 / 查看新五档榜不可用（旧 standard 仍是旧榜）。这不是配置错误，执行迁移后需按测试脚本重新验收。
- 执行后在本地运行 `node $pnpm verify:supabase:games` 复验五档/权限；再跑 `verify-games-browser` 验证记忆榜、管理员页面不回归。

### 追加（2026-12-20）：0008 明信片 12 张插画迁移

- `supabase/migrations/0008_postcard_illustrations.sql` 已由小荔枝执行并真实提交→审核→公开墙→筛选验收（10/10）；不要重跑旧迁移。
- 新项目或重建环境按 `0001` → `0002` → `0003` → `0004` → `0005` → `0006` → `0007` → `0008` 顺序执行；迁移后请按 `PROGRESS.md` / `artifacts/qa/postcards12-e2e.log` 复验并清理临时数据。

