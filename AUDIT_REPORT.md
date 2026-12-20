# 小荔枝的夏日小屋｜上线前只读体检

> 日期：2026-12-20  
> 本轮是只读审计：未改业务代码、配置、数据库、部署、git 或 PROGRESS 阶段状态，未开始新功能，未 commit/push/部署，未向真实数据库写入数据。除本报告外，没有新增/修改交付文件；本地测试命令只生成了被忽略的构建/QA 产物。  
> 本轮安全执行的验证：`pnpm typecheck` 通过；`pnpm test` **32 个文件 158 项通过**；`pnpm build` **153 模块通过**；`verify-browser.mjs` **179/179**；`verify-stage8.mjs` **26/26**；`verify-postcards12.mjs` **24/24**；`verify-tree-visual.mjs` **38/38**；`verify-games-flows.mjs` **45/45**。这些浏览器脚本都不向真实数据库写入数据。

## 一页结论

**本地功能基线是可交付的，但还不能诚实地把阶段 8 标成“上线完成”。** 当前本地构建、交互和浏览器回归均通过；线上最新可用入口是 GitHub Pages（不是已不可用的 Vercel 域名），且已是最新性能优化构建。但有两个 P0 运营问题必须先处理：**最新的源码/测试/迁移没有提交到主仓库 main，线上构建只存在于 GitHub Pages 的 dist 仓库**；以及**只有 REST JSON 业务数据导出，没有完整数据库备份，也没有恢复演练**。文档中的阶段状态、迁移状态、测试数字和“主地址/备用地址”大面积落后于实际；最后，朋友仍反馈线上慢，根因是 GitHub Pages/Fastly 在部分网络极慢，应用层只能部分缓解。

**最优先 3 件事：** ① 把当前 43 个未同步项按清单提交/推送到主仓库 main，再用该提交重建发布；② 做一次完整 `pg_dump`/Dashboard 备份并在独立临时项目恢复演练；③ 决定线上长期入口（自定义域名或更快托管），并同步文档/验收状态。

## 真实状态表

| 状态 | 事实（以代码、迁移、实际命令与可验证响应为准） |
| --- | --- |
| **已验证可交付（本地、当前）** | typecheck 通过；32 测试文件 158 项通过；153 模块构建通过；主 JS 374.26KB（gzip 117.68KB）；HTML 73.10KB（gzip 15.78KB，含内联入口 CSS 与加载占位）。179/179 总浏览器回归、26/26 阶段 8 本地预检、24/24 明信片 12 张专项、38/38 树视觉专项、45/45 玩法专项全部通过。 |
| **已验证可交付（此前真实后端/浏览器证据，本轮未重跑）** | `0007` 五档接荔枝真实数据库 **34/34**；`0008` 明信片新 key 真实提交→审核→公开墙→筛选 **10/10**；记忆榜真实端到端 **33/33**；飞快档 60 秒真实上传/撤回 **12/12**；灯阵 3×3 真实上传 **10/10**；旧 4 张明信片权限回归 **16/16**。本轮只读，未重新写库验证这些项。 |
| **线上最新（可验证）** | **<https://lycheeeeeeee219.github.io/>** 首页 HTTP 200；GitHub Pages API `built`；首页引用 `assets/index-Bm3z_GKu.js`；HTML 含 `xlz-boot__dot` 加载占位与内联样式，无独立入口 CSS。GitHub Pages 构建仓库 main 为 `d8bb86ab3f6f00ad60b4f9aab30b0605776ebac3`；`GamesShared-DIpnsiu3.js` 已含“上传我的最好成绩 / 把这份成绩放上小屋榜”，三张盲盒照片与八张明信片 WebP 均 HTTP 200。 |
| **线上访问的现实情况** | Vercel 地址 `lycheehomeforlove.vercel.app` 在本机/部分网络仍被 DNS 污染到错误 IP，不能作为朋友入口。GitHub Pages 可访问但本机到 Fastly 很慢：此前实测 HTML TTFB 9.4～12.5s、主 JS 117KB gzip 下载 23s+、入口 CSS 14.8KB gzip 12.5s；性能修复后一次首屏 HTML 实测 TTFB 2.7s / total 6.24s，但网络波动很大，不能把这当成朋友端保证。 |
| **待你验收** | `PROGRESS.md` 的阶段总览仍把阶段 4～7 标为“待验收”，阶段 8 标为“待验收”；多轮体验优化和最近 12 张明信片/盲盒照片/结算上传/性能修复也只写在追加记录里。小荔枝已口头说“通过，开始阶段8”并验收了一些单项，但阶段状态没有逐项改为正式验收结论，需本人确认后再由助手更新，不能替你把验收写成已完成。 |
| **真未完成** | 主仓库 main 的源码同步（见 P0-1）；完整数据库备份与恢复演练（见 P0-2）；最新代码在真实手机 / 微信内置浏览器 / Safari / Firefox / 读屏器的人工验证；GitHub Pages 域名上的真实管理员 magic-link 回调复测；最新构建的 Lighthouse/真机性能复测。 |
| **需我操作或决定** | 批准/授权把未提交源码整理进主仓库 main（只提交应提交项，排除 `.env.local`、`artifacts/`、`待替换素材/` 原始照片）；在 Supabase Dashboard / PostgreSQL 客户端做完整备份并从独立临时项目恢复；决定是否给站点配一个可正常访问的自定义域名或更快托管；在 Supabase Authentication → URL Configuration 加入 `https://lycheeeeeeee219.github.io` 与 `/admin` 回调并用本人邮箱实测；决定示例内容是否可以先上线（见 P2-1）；确认阶段 4～8 的验收状态和哪些旧 Vercel 文档可以下线。 |

## P0｜上线前必须解决

### P0-1｜主源码仓库与线上发布完全不同步
- **位置 / 证据：** `git rev-parse HEAD` 与 `origin/main` 都是 **`283811a`**；`git status --short` 有 **43 项**（29 个已修改 + 14 个未跟踪）。未提交的实际功能包括 `src/features/games/GamesShared.tsx`、三个游戏页、`src/features/postcards/*`、`src/features/box/*`、`src/content/box.ts`、`src/content/postcards.ts`、`src/features/about/*`（相对旧 main）、`supabase/migrations/0008_postcard_illustrations.sql`、新增测试与验收脚本、`public/images/box/`、`public/images/postcards/`、性能优化 `vite.config.ts` / `index.html`、优化后的内景 WebP 等。GitHub Pages 线上却是从最新构建发布的 Pages 仓库 `d8bb86ab`，其首页是 `index-Bm3z_GKu.js`。
- **影响：** 任何人从主仓库 `lychee_home` 重新 clone / 部署，拿到的都是旧版本；下一次从 main 推送或重建会丢掉最近 12 张明信片、三张盲盒照片、结算上传按钮、性能优化和 0008 源码；线上版本不可追溯、无法从源码复现。
- **修复建议：** 先人工审核 `git diff` 与新增文件；只提交业务源码、文档、测试、脚本、正式 `public/images`、`design/references` 来源说明及 `0008` 迁移，**明确排除** `.env.local`、`artifacts/`、`待替换素材/` 原始照片；commit 后 push `main`，再以该 commit 重新构建并发布到 GitHub Pages，最后记录 commit 与两个仓库的对应关系。
- **优先级 / 工作量 / 负责人：** **P0**；约 0.5～1 小时；小荔枝确认“可以提交”，助手执行（本轮按要求没有 commit/push）。

### P0-2｜生产备份是 REST JSON 数据导出，不是完整备份；恢复演练未做
- **位置 / 证据：** `artifacts/backups/supabase-rest-2026-12-19T19-34-21/manifest.json` 记录了 11 张 public 业务表和 Auth 用户清单的 REST 导出（当时 `admin_users` 1 行、Auth 1 个用户，其余表 0 行），逐文件 SHA-256 校验一致；但 `manifest.completeDatabaseDump = false`。没有 schema、RLS、函数、索引、Storage、Auth 密码哈希和登录配置；没有 `pg_dump` 产物，没有恢复演练日志。`BACKUP.md` 和 PROGRESS 的追加段也承认这个边界。
- **影响：** 业务数据虽可手工参考恢复，但无法独立重建一个权限正确、可登录、可运行的小屋；误删/迁移错误时恢复能力不足。阶段 8 的“备份和交接”因此不能算完成。
- **修复建议：** 按 `BACKUP.md` 在 Supabase Dashboard 做一次完整备份，或用装有 `pg_dump` 的电脑对生产数据库做 `--format=custom` dump；把 dump 存在私密、非 Git 的位置；在**独立临时 Supabase 项目**按 0001～0008 重建后恢复/导入，走匿名登录、写信、审核、树、糖罐、权限边界检查，记录日期、文件大小、校验和与恢复结果。不要把数据库密码或 dump 发到聊天/仓库。
- **优先级 / 工作量 / 负责人：** **P0**；约 1～2 小时；小荔枝完成/授权 Dashboard 或数据库客户端操作，助手可提供恢复检查清单。

## P1｜近期值得做

### P1-1｜文档状态、数字、迁移与线上入口大面积相互矛盾
- **位置 / 证据：**
  - `README.md:3` 仍写阶段 4～6、7 为“待小荔枝验收”，并称 GitHub Pages 是“备用入口”；旧 Vercel 目前不可在本网络使用。
  - `FINAL_REPORT.md:4,11-17` 仍用 `bb9a8c0` / `172/172` / 0001～0007，阶段 4～7 待验收；没写最新 GitHub Pages 构建 `d8bb86ab`、最新 158 项测试/179 回归与 0008。
  - `PROGRESS.md:20-24` 阶段总览仍是阶段 4～7 待验收、阶段 8 的旧 172/144/152 与 Vercel success 记录；最新段落已追加但未汇总进总览。
  - `CUSTOMIZE_CHECKLIST.md:10-15,106,142` 仍写旧 Vercel 主入口、141 项测试/150 模块、0007 待执行、树仍“原创 SVG/CSS”等；实际 0007/0008 均已执行并经真实验收，树已换新插画。
  - `SETUP.md:3` 与 `DEPLOY.md:3` 的“阶段 7 尚未开始 / Vercel 主地址 / 本机无可用工具”状态已过期；`DEPLOY.md` 迁移清单也没有把 0008 放在最新步骤里（文件末尾虽有 0007 追加说明，未统一）。
- **影响：** 小荔枝或未来的维护者按文档操作会走错入口、漏执行/误以为未执行迁移、把旧测试数当作当前结论；也掩盖阶段 8 仍有两项 P0 的事实。
- **修复建议：** 做一份单一事实表（阶段 0～8 验收状态、线上主入口、最新发布 commit、当前测试/构建数字、迁移 0001～0008 执行状态）；旧记录保留为历史带日期，开头加“最新状态见…”；把 Vercel 仅作为“本网络不可用/备选托管”的说明。
- **优先级 / 工作量 / 负责人：** **P1**；30～60 分钟；助手（需小荔枝先确认阶段验收状态）。

### P1-2｜线上首屏仍受 GitHub Pages/Fastly 慢速网络限制
- **位置 / 证据：** 本轮实测线上 HTML TTFB 9.4～12.5s，主 JS（374KB raw / 117KB gzip）23s+，旧入口 CSS 单独请求 12.5s；jsDelivr、raw.githubusercontent 同网络被重置/超时。已上线性能改动：入口 CSS 内联进 HTML、加载占位、内景图桌面 494→302KB / 手机 264→155KB（1200/405 档也减半）；线上已是 `index-Bm3z_GKu.js` 新构建。但主 JS 仍 374KB raw、117.68KB gzip，GitHub Pages 的慢首字节不是应用代码能消除的；朋友仍反映卡/慢。
- **影响：** 首次打开可能等待几十秒；朋友会认为站点坏了/卡死；图片懒加载也受网络影响。
- **修复建议：** 长期最有效是绑定你的自定义域名到 GitHub Pages 或换更快、国内可访问的托管/CDN（需要你的域名或托管账号）；短期保留当前优化，让朋友只分享根地址并首次加载后依赖缓存。另可在上线后测真机/不同运营商，确认不是本机单一网络问题。
- **优先级 / 工作量 / 负责人：** **P1**；App 侧优化已完成，托管迁移约 1 小时～半天；小荔枝决定域名/账号，助手执行迁移与验收。

### P1-3｜真实设备、跨浏览器和读屏器仍未验证
- **位置 / 证据：** 本轮所有浏览器检查都是 Edge 无头模式模拟 390/1440（以及既有 320/1024 等）视口；没有真实 iPhone/Android、微信内置浏览器、Safari、Firefox 或读屏器人工验证。最近新增的 12 张图片懒加载、上传 Dialog 移动端底部弹层、游戏触摸操作、PNG 下载/复制文字、WebAudio 声音等都属于设备敏感路径。
- **影响：** 桌面 Edge 自动通过不等于朋友在微信/Safari 里能完成同样流程；可能出现视口、键盘、触摸、下载或读屏名称问题。
- **修复建议：** 上线前做一张最小真机矩阵：微信内置浏览器 + iOS Safari/Android Chrome + 桌面 Firefox；测首页→书屋 12 热点→明信片选图→游戏完成→上传弹窗→查看榜→`/about`；再至少用 VoiceOver/TalkBack 或 NVDA 过一遍关键按钮和 Dialog 焦点。
- **优先级 / 工作量 / 负责人：** **P1**；约 1～2 小时人工（小荔枝或朋友真机，助手出清单/修发现的问题）。

### P1-4｜GitHub Pages 新域名上的管理员 magic-link / 回调未真实复测
- **位置 / 证据：** 管理登录依赖 Supabase Authentication → URL Configuration；此前记录（`PROGRESS.md` 阶段 4/7 段落）明确提到主人邮箱 magic link 曾因发信暂时不可用而延期复测。当前可用站是 `https://lycheeeeeeee219.github.io/`，需把 Site URL / Redirect URLs 加该域名及 `https://lycheeeeeeee219.github.io/admin`，并在该域名使用本人邮箱完成一次真实登录；本次只读审计没有登录邮件、没有改 Auth 设置，也没有确认 Supabase 面板当前值。
- **影响：** 朋友侧浏览/匿名功能可用，但主人可能无法在 GitHub Pages 上登录后台，导致审核、回复、隐藏、内容维护不能用。
- **修复建议：** 小荔枝在 Supabase Auth URL Configuration 添加上述两个 URL；用真实邮箱登录新域名 `/admin/login`，确认邮件链接回调到 `https://lycheeeeeeee219.github.io/admin` 且白名单生效；把结果记入 PROGRESS。
- **优先级 / 工作量 / 负责人：** **P1**；约 15～30 分钟；小荔枝操作 Supabase 面板并实测，助手配合查日志。

### P1-5｜阶段验收状态未正式落账
- **位置 / 证据：** 你已在对话中多次说“通过”“开始阶段8”，但 `PROGRESS.md:14-24` 的阶段总览仍把阶段 4～7 标待验收，阶段 8 仍待验收；最近体验优化仅追加在长文末尾。
- **影响：** 谁是已验收、谁是待办在文档中不可一眼读出；容易在下一步重复返工或把不完整项当完成。
- **修复建议：** 你确认哪些阶段已完成，助手再集中更新阶段总览与 `FINAL_REPORT.md`；阶段 8 在 P0-2 完成前应保持未完成，不要仅因 Pages success 改已完成。
- **优先级 / 工作量 / 负责人：** **P1**；你确认约 5 分钟，助手改文档约 15 分钟。

## P2｜可暂缓

### P2-1｜仍保留可选的示例/待替换内容，上线前需你决定是否接受
- **位置 / 证据：** `CUSTOMIZE_CHECKLIST.md` 有 30+ 个未勾选自定义项；`src/content/moods.ts`、`greetings.ts`、`mascot.ts`、`topics.ts`（`TOPIC_ANSWER_MARKER = '示例话题 · 待小荔枝替换'`）、`box.ts` 旧条目与 `小荔枝的示例歌单`、语音占位、`public/images/box-window-light.svg` 等仍是示例/占位。三张新实拍照片、12 张明信片插画与图标已替换；树、内景、书屋内景已是新素材。
- **影响：** 若上线后展示给朋友，会出现“示例”“待替换”或不属于你们的文案；不是功能故障，但影响成品感。多数为可选，不必全部替换才能上线。
- **修复建议：** 你按 `CUSTOMIZE_CHECKLIST.md` 决定必须替换的心智文案/语音素材；如接受示例，就在清单标记“可上线”；助手不擅自编造真实经历/语音/歌曲版权。
- **优先级 / 工作量 / 负责人：** **P2（可选）**；视内容约 30 分钟～数小时；小荔枝提供文案/素材与决定。

### P2-2｜GitHub Pages 深链接用 404.html 回退，HTTP 状态仍是 404
- **位置 / 证据：** `/about`、`/games/catch`、`/tree` 等直接访问时页面能由 React 渲染，但 GitHub Pages 返回 HTTP 404（用 `404.html` 回退）并在控制台留下一次 document 404；根地址 `<https://lycheeeeeeee219.github.io/>` 正常 200。Vercel SPA rewrite 在本网络不可用。
- **影响：** 分享根地址没问题；若朋友/搜索引擎/监控直接访问子路径，可能被误判为坏链、影响 SEO/统计；控制台不干净。
- **修复建议：** 对外统一分享根地址与站内导航；若要干净的深链接 200，用支持 SPA rewrite 的自定义域名/托管/CDN 或在根 HTML 里做引导；短期内可接受，非上线阻断。
- **优先级 / 工作量 / 负责人：** **P2**；若迁移托管随 P1-2 一并处理，约 30 分钟；助手。

### P2-3｜最新构建的性能与无障碍证据没有重新 Lighthouse 测量
- **位置 / 证据：** `artifacts/qa/stage7-lighthouse-home-mobile-final.json` 是阶段 7 旧构建的 99/100/100/100；本轮只做了 curl/Playwright Resource Timing 与 179 项功能回归，没有对当前 `index-Bm3z_GKu.js` 构建重跑 Lighthouse，也没有真实移动网络/设备上的 LCP/INP/CLS 现场数据。性能修复后本机一次首屏从 32.8s 降到另一种网络测量下 6.2s，但网络波动大，不能当作稳定收益。
- **影响：** 无法给朋友端性能做量化 SLA；后续如果继续调包/CSS，缺少基线。
- **修复建议：** 在最终托管域名上重跑移动 Lighthouse（至少性能/无障碍/最佳实践/SEO），记录 LCP/CLS/INP；如继续卡，优先解决托管/CDN 而非继续微调 JS。
- **优先级 / 工作量 / 负责人：** **P2**；约 30 分钟；助手（网络可用时）。

### P2-4｜参考稿/原始照片的版权与提交边界需你确认
- **位置 / 证据：** 正式站内 `public/images` 的树、内景、接荔枝图标/卡通单果、三张盒中照片、12 张明信片均已导出为清爽素材；但 `design/references/` 保留的 AI 生成原稿包含「即梦AI」水印/拍摄水印的参考图（已随主仓库某次提交进入公开仓库，但不在 `dist`），`待替换素材/` 内原始照片仍未跟踪。另 `CUSTOMIZE_CHECKLIST.md:126,131-133` 要你确认角色/书屋参考稿与最终素材授权。
- **影响：** 线上页面不一定显示水印，但公开源码仓库可下载参考原图；如果未确认 AI/照片授权，存在版权或来源争议；`git add -A` 可能误把 `待替换素材/` 原图提交。
- **修复建议：** 确认原稿/照片授权与是否保留参考稿在公开 repo；若不想公开，移到私有资产或加 `.gitignore`；提交源码时逐个指定文件，避免 `git add -A` 带入 `待替换素材/` 和 `.env.local`。
- **优先级 / 工作量 / 负责人：** **P2**；约 15～30 分钟；小荔枝决定授权与公开范围，助手整理。

## 安全 / 隐私补充结论

- **当前离线验证范围内未发现前端/已验证历史中的服务端密钥：** 本轮扫描了当前跟踪文件；`.env.local` 未被 Git 跟踪；对全部 11 个历史提交扫描 JWT 形态字符串，无命中（只统计命中路径，没有输出任何值）。没有运行 GitHub secret scanning 或检查外部托管日志，不能作全平台绝对保证。
- **服务端保护未在本轮重跑：** 本轮没有写数据库；`0007` 真实数据库 34/34、`0008` 真实验收 10/10、旧阶段 5 真实验收 16/16、此前 RLS/RPC/匿名/管理员/糖罐锁定/审核隐藏撤回证据仍在 `artifacts/qa/*`。这些是历史真实运行结果，不是本次只读审计重新验证的结论。
- **已检查未发现阻断项：** 当前代码/浏览器回归未发现旧 `/chat` `/quiz` 页面、旧导航、重复书屋入口、假成功按钮或死链；12 个书屋入口、12 张明信片、12 条盲盒、五档榜、结算内唯一上传表单、`/about`、树视觉、减少动效都在 179/179 与专项脚本内通过。

## 未来 3 轮最值得做的顺序

1. **第 1 轮（先解决 P0 + 文档基线）：** 小荔枝确认并授权 → 助手把应提交的源码/测试/迁移/正式素材提交推送到 `lychee_home` main，排除 `.env.local`/`artifacts/`/`待替换素材/`；从该 commit 重建并重新发布 GitHub Pages；同时统一阶段状态矩阵、迁移 0001～0008、最新测试/构建/commit。若用户能先做完整备份，再动 main 更稳。
2. **第 2 轮（生产备份 + 真实管理员/真机）：** 完成完整 DB dump、独立临时项目恢复演练；在 GitHub Pages 域名补 Supabase Auth 回调并用本人邮箱真实验证管理员登录；用真实手机/微信/Safari/Firefox/读屏器走一轮关键流程。
3. **第 3 轮（上线体验与收口）：** 根据朋友网络实测决定是否换自定义域名/更快托管；重跑 Lighthouse 与最终回归；处理可选占位内容和参考稿授权；最后才由小荔枝把阶段 8 验收状态改为“已完成”。

## 小荔枝最短操作步骤

1. 先决定是否同意把当前工作区的 43 项变更整理提交到主仓库 main；如同意，回复“可以提交第 P0-1 项”（助手会先列具体文件、排除 `.env.local`、`artifacts/`、`待替换素材/` 原始照片，再提交推送并重建发布）。
2. 按 `BACKUP.md` 在 Supabase Dashboard / 有 `pg_dump` 的电脑做一次完整数据库备份；另建临时项目恢复并验证，不放 Git/聊天。完成后把结果告诉我即可（不需要发密码）。
3. 打开 Supabase → Authentication → URL Configuration，在 Site URL / Redirect URLs 加入 `https://lycheeeeeeee219.github.io` 与 `https://lycheeeeeeee219.github.io/admin`；用本人邮箱在线上 `/admin/login` 试一次真实登录。
4. 决定线上长期访问方案：接受 GitHub Pages 的慢/波动，或给助手一个可用的自定义域名 / 托管账号来迁移；同时确认阶段 4～8 的验收状态和哪些示例内容可以先上线。

## 本轮未验证 / 未覆盖

- 没有向真实 Supabase 写入或重跑 `verify-supabase-*`、`verify-games-browser`、`verify-games-catch-e2e`、`verify-games-lanterns-e2e`、`verify-postcards12-e2e`；只引用本轮之前已执行并留档的结果。
- 没有做真实手机 / 微信内置浏览器 / Safari / Firefox / 读屏器人工测试；没有真实移动网络 RUM；没有最新构建的 Lighthouse 重跑。
- 没有验证 GitHub Pages 上的完整管理员 magic-link 邮件回调；没有改 Supabase Auth URL 配置。
- 没有做 `pg_dump` 完整备份或恢复演练；没有验证免费额度实时状态/账单。
- 没有检查 GitHub 仓库的 secrets 扫描、外部托管/Vercel 当前控制台状态；Vercel 域名在本机仍不可用，未把 GitHub Pages success 冒充 Vercel 线上可用。
- 没有改任何业务代码、配置、数据库、部署或 PROGRESS 阶段状态，也没有 commit/push/部署；本报告是唯一写入产物。
