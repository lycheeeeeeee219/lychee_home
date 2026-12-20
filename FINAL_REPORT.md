# 小荔枝的夏日小屋｜最终交接

> 日期：2026-12-20（上线前只读体检后的收口同步）
> **当前可访问线上主入口：<https://lycheeeeeeee219.github.io/>**（GitHub Pages，HTTP 200；最新首页 `assets/index-Bm3z_GKu.js`）。旧 Vercel 地址 <https://lycheehomeforlove.vercel.app/> 在部分网络被 DNS 污染，仅作备选，不发给朋友。源码在本轮收口提交中同步到主仓库 `main`；最新提交以 `git log -1` / `PROGRESS.md` 的收口记录为准。

## 各阶段真实状态

| 阶段 | 状态 |
| --- | --- |
| 0～3 | 已完成 |
| 4 信箱与主人后台 | 已完成（小荔枝 2026-12-20 确认验收；本人邮箱 magic-link 在 GitHub Pages 新域名上仍需补一次实测） |
| 5 今日话题 / 留言墙 / 明信片 / 审核 | 已完成（12 张明信片插画已接入，0008 新 key 真实验收 10/10） |
| 6 共同荔枝树 / 时空糖罐 / 后台 | 已完成（树新插画与逐颗挂果已接入） |
| 7 声音角落 / 彩蛋 / 纪念卡 / 内容维护 / 性能 | 已完成（多轮体验优化已累计；声音/彩蛋/纪念卡/后台保留） |
| 8 上线、备份、交接 | **待验收**：GitHub Pages 最新构建已上线；完整数据库备份/恢复演练、真机/Safari/Firefox/读屏器与 GitHub Pages 管理员回调仍待确认 |

迁移 `0001`～`0008` 均已由小荔枝在 Supabase 项目执行；`0007` 五档榜真实验收 34/34，`0008` 明信片 12 张真实验收 10/10，测试记录已清理。`admin_users` 只剩主人本人 1 行。**阶段 8 是最后一阶段；未完成前不能把阶段 8 写成已完成。**

## 本地启动与验证

```powershell
cd C:\Users\11277\Desktop\实践小项目\xiaolizhi-summer-house
pnpm install
pnpm dev
```

本地：<http://127.0.0.1:5173/>（`.env.local` 不提交）。生产预览：`pnpm build && pnpm preview`（4173）。`SUPABASE_SERVICE_ROLE_KEY` 只用于本地验收脚本的临时管理员/清理，不进入前端/日志/仓库。

最近一次只读安全验证：`pnpm typecheck` 通过；**32 个文件 158 项测试通过**；**153 模块**生产构建；总浏览器回归 **179/179**；阶段 8 本地预检 **26/26**；明信片 12 张专项 **24/24**；树视觉 **38/38**；玩法专项 **45/45**。当前构建 HTML 73.10KB（gzip 15.78KB，含内联入口 CSS 和加载占位），主 JS 374.26KB（gzip 117.68KB）。`artifacts/qa/` 保留真实 Supabase 验收日志：0007 五档 34/34、0008 明信片 10/10、记忆榜 33/33、飞快档 12/12、灯阵 10/10；这些是此前真实执行结果，不是只读审计重跑。

## 线上与已知边界

- **GitHub Pages 是当前主入口**，根路径 200；`/about`、`/games/*` 等深链接通过 `404.html` SPA 回退（HTTP 状态 404 但页面能渲染，会产生一次 document 404 控制台信息），对外分享请发根地址。GitHub Pages/Fastly 在部分网络很慢（实测 HTML TTFB 9～12.5s、主 JS 下载 23s+）；已上线入口 CSS 内联、欢迎加载占位、内景图片压缩等优化，但无法消除慢传输。若朋友仍明显卡顿，需自定义域名或更快托管。
- 已上线 12 角落书屋、新共同荔枝树、12 张明信片、12 条盲盒（含三张实拍照片）、三个游戏完成后的结算内上传主按钮/单一确认弹窗、`/about` 隐私说明；旧 `/chat` `/quiz` 已下线，不应有入口。
- **备份仍是部分导出**：`artifacts/backups/supabase-rest-2026-12-19T19-34-21/` 是 11 张 public 业务表 + Auth 用户清单的 REST JSON 备份，不是 schema/RLS/函数/Storage/Auth 配置的完整 dump，也未做恢复演练。请先读 [BACKUP.md](./BACKUP.md)，在 Supabase Dashboard 或 `pg_dump` 做完整备份并在独立临时项目恢复验证；结果写入 PROGRESS 后再把阶段 8 标已完成。
- 仍需人工确认：真实手机/微信内置浏览器/Safari/Firefox/读屏器；GitHub Pages 新域名的本人邮箱 magic-link 回调（Supabase Authentication → URL Configuration 加 `https://lycheeeeeeee219.github.io` 与 `/admin`）；最新构建 Lighthouse；参考稿授权/公开范围。
- 示例内容仍可保留：`moods.ts`、`greetings.ts`、`mascot.ts`、`topics.ts`、盲盒旧条目与歌单文字、语音占位等是待替换示例；是否上线前替换由小荔枝决定，清单见 [CUSTOMIZE_CHECKLIST.md](./CUSTOMIZE_CHECKLIST.md)。

## 后台入口与操作

**后台入口：`/admin/login` → `/admin`**（只有 `admin_users` 白名单里的主人能进）。

1. `/admin/inbox`：看信、回信、抱抱处理、删除。朋友在 `/letters/:id` 看到回信。
2. `/admin/wall`：审核/驳回/隐藏/删除留言、话题回答、明信片。
3. `/admin/tree`：隐藏/恢复/删除愿望果实；隐藏后作者仍能看到自己的果子。
4. `/admin/capsules`：只读已解锁给小荔枝的糖罐。
5. `/admin/content`：修改盲盒显示文字与声音四个字段（不改类型/图片/id，不新增条目）。
6. `/admin/games`：隐藏/恢复/删除不当成绩（排名规则、匿名身份、RPC 权限未改）。

## 仍需小荔枝操作 / 决定

1. 在 Supabase → Authentication → URL Configuration 添加 GitHub Pages 根地址与 `/admin` 回调，真实验证一次本人邮箱 magic-link。
2. 做完整数据库备份与独立临时项目恢复演练；未完成前阶段 8 不标完成。
3. 决定是否给站点配置自定义域名/更快托管（需要你的域名或托管账号）。
4. 决定示例内容是否上线前替换、参考稿是否保留公开。
5. 真机/跨浏览器/读屏器体验由你或朋友复测后，把结果告诉我记录。

## 收口提交记录（2026-12-20）

- 主仓库源码/测试/迁移/正式素材提交 `08c3a25` 已推送到 `lychee_home` main（`283811a → 08c3a25`）；文档收口提交在其后，最新 HEAD 以 `git log -1` 为准。此前 43 项未同步改动已提交，排除 `.env.local`、`artifacts/` 与 `待替换素材/` 原始照片。
- GitHub Pages 构建仓库 main 更新为 `97abe01a880fc4d33ca86166fae626fcb61902a7`，Pages API `built`；线上首页引用 `assets/index-Bm3z_GKu.js`，含内联 CSS/加载占位。
- 仍未完成且不能冒充完成：完整数据库备份与独立临时项目恢复演练、GitHub Pages 域名的管理员 magic-link 回调/本人邮箱登录实测、真实手机/微信/Safari/Firefox/读屏器、最新构建 Lighthouse、域名/更快托管选择和示例内容授权确认。阶段 8 仍为待验收。

> 详细逐步操作（Supabase Auth 回调、完整备份/恢复、真机矩阵、需你决定的事项）见 [USER_ACTIONS.md](./USER_ACTIONS.md)；当前素材/内容替换清单见 [CUSTOMIZE_CHECKLIST.md](./CUSTOMIZE_CHECKLIST.md)。阶段 8 仍待验收。

