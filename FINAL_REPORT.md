# 小荔枝的夏日小屋｜最终交接

> 日期：2026-12-20
> 线上地址：<https://lycheehomeforlove.vercel.app/>（Vercel 状态 success，但部分网络 DNS 污染/阻断）；**可访问备用入口：<https://lycheeeeeeee219.github.io/>**（GitHub Pages，2026-12-20 构建完成，首页本机实测 200）。阶段 8 收尾：`/about` 小屋说明与隐私页面已完成、本地预检 26/26、完整浏览器回归 172/172；提交 `bb9a8c0` 已推送到 `main`，Vercel 两个项目部署状态均为 success。本机域名被 DNS 污染，无法直连做最新线上页面 smoke；已通过 service_role REST 只读导出 11 张业务表 + Auth 用户清单并 SHA-256 校验（不是完整 pg_dump，完整 dump 与恢复演练仍待确认）。

## 各阶段状态

| 阶段 | 状态 |
| --- | --- |
| 0～3 | 已完成本地验收 |
| 4 信箱与主人后台 | 待小荔枝验收；本人邮箱 magic link 重登录因发信暂时不可用而延后复测 |
| 5 今日话题 / 留言墙 / 明信片 / 审核 | 待小荔枝验收 |
| 6 共同荔枝树 / 时空糖罐 / 对应后台 | 待小荔枝验收 |
| 7 声音角落 / 彩蛋 / 纪念卡 / 内容维护 / 性能 | 待小荔枝验收 |
| 8 上线、备份、交接 | **待验收（本地预检通过；已推送部署且 Vercel success；REST 数据备份完成；线上 smoke / 完整 dump 恢复演练待确认）** |

数据库迁移 `0001`～`0007` 已由小荔枝在本机 Supabase 项目执行；0007 五档榜已真实验收。测试记录全部清理，`admin_users` 只剩主人本人 1 行，Auth 只剩主人邮箱账号。**阶段 8 是最后一阶段。**

## 本地启动与验证

```powershell
cd C:\Users\11277\Desktop\实践小项目\xiaolizhi-summer-house
pnpm install
pnpm dev
```

本地：<http://127.0.0.1:5173/>（本机目前配置了 `.env.local`，不提交）。生产预览：`pnpm build && pnpm preview`（4173）。需管理员验收时本地可在 `.env.local` 暂时保留 `SUPABASE_SERVICE_ROLE_KEY`，只给 `pnpm verify:supabase:stage4/5/6` 用，验收后建议删除。

最终验证：`pnpm typecheck` 通过；**33 文件 150 项测试**通过；**145 模块**生产构建；最终生产预览 Edge 回归 **178/178**；移动端 Lighthouse **性能 99 / 无障碍 100 / 最佳实践 100 / SEO 100**（LCP 1.9 s、TBT 40 ms、CLS 0）；上线前预检 **14/14**（文档齐全、dist 无 service_role、无 sourcemap、有 robots、有 SPA rewrite 与 LCP 预加载）。最终主 JS 397.04 kB（gzip 124.20 kB）。

权限实测：阶段 4 `verify:supabase:stage4` 16/16、阶段 5 `verify:supabase:stage5` 16/16、阶段 6 `verify:supabase:stage6` 23/23。阶段 7 管理员内容维护真实 RPC / 页面覆盖、声音点击播放 / 静音记忆、七连点荔枝雨、`lizhi` 隐藏纸条、纪念卡 PNG 下载与复制文字、secret / sourcemap 扫描均通过。阶段 8 没有改动任何 RLS。

## 上线要做的事

按 [DEPLOY.md](./DEPLOY.md) 从零操作：建 / 用 Supabase 项目 → 开启 Anonymous Sign-Ins、填线上 Site / Redirect URL → 按顺序执行 `0001`～`0005` → 主人邮箱登录一次并把 UUID 加入 `admin_users` → 把仓库推上 Git、Vercel 导入，设置两个公开变量 `VITE_SUPABASE_URL`、`VITE_SUPABASE_ANON_KEY`，Build `pnpm build`、Output `dist`、Node 22+ → 部署后验收。`vercel.json` 已配置 SPA rewrite，保证深链接刷新。不要把 `SUPABASE_SERVICE_ROLE_KEY` 填进任何 Vercel / `VITE_` 变量。

线上验收至少要走一遍：首页 → 轻推木门 → 当前保留的房间入口（三个角落 + 游戏角 + 8 个后端房间，旧 `/chat` `/quiz` 应为 404）；`/mood` 记心情；`/games/catch` 选五档接一局；`/letters/new` 匿名写信 → `/letters` 看到 → 主人 `/admin/inbox` 回信 → 作者看到回信；`/admin/wall` 审核一条、`/admin/tree` 隐藏 / 恢复一颗、`/admin/capsules` 无偷看入口；刷新 `/admin`、`/letters/:id`、`/capsules` 深链接不 404；浏览器控制台无错误。通过后把真实线上地址补进本文与 README / PROGRESS。

## 后台入口与以后最常做的 5 个操作

**后台入口：`/admin/login` → `/admin`。** 只有数据库 `admin_users` 白名单里的主人邮箱能进；朋友无需登录或邮箱。

1. **看信、回信、看抱抱**：`/admin/inbox`。回信后朋友在 `/letters/:id` 看到；可标为已看过或删除。
2. **审核留言 / 今日话题回答 / 明信片**：`/admin/wall`。待审核排最前；通过后才公开；驳回仅作者可见；隐藏取下已公开内容；删除不可恢复。
3. **管理共同荔枝树**：`/admin/tree`。隐藏 / 恢复 / 删除愿望；隐藏后作者仍能看到自己的果子。
4. **读已解锁的小荔枝糖罐**：`/admin/capsules`。只显示受控函数返回的已解锁给小荔枝的信；没有未解锁或给未来自己糖罐的入口。
5. **改盲盒 / 声音文字**：`/admin/content`。可改盲盒 9 条的显示文字与声音四个字段；不改类型 / 图片 / id，不新增条目。具体换法见 [CONTENT.md](./CONTENT.md)。

## 仍需你验证 / 操作

- 真实 Vercel 部署、线上域名 / 回调、线上匿名登录与 magic link、线上深链接刷新与线上全流程：未执行。
- 生产数据备份与恢复演练：未执行（本机无 `pg_dump` / 数据库密码）。请先读 [BACKUP.md](./BACKUP.md) 并至少每月备份；免费额度与项目长期不活跃可能暂停，不应假设免费永久。
- 阶段 7 的非阻塞项：统一“返回顶部”与逐页加载骨架未补齐；声音切换标签页自动暂停未单独实测；新页面没有逐页 axe 或真机 / 读屏人工检查；Lighthouse 仍有少量性能建议。
- 阶段 4 的本人邮箱 magic link 重登录仍待发信恢复后复测；阶段 7 管理员 `/admin/content` 的本人邮箱会话保存未单独人工确认（临时白名单管理员 RPC 已真实验证）。
- 所有待自定义内容**尚未替换**，按约定留到最后提醒；总清单与全部可改文件见 [CUSTOMIZE_CHECKLIST.md](./CUSTOMIZE_CHECKLIST.md)。没有替换占位，也没有改动之前的权限保护。

## 文档地图

- [README.md](./README.md)：本地启动、命令、功能、目录、QA。
- [SETUP.md](./SETUP.md)：Supabase 配置、`0001`～`0005` 迁移与各阶段真实权限验收。
- [DEPLOY.md](./DEPLOY.md)、[CONTENT.md](./CONTENT.md)、[PRIVACY.md](./PRIVACY.md)、[BACKUP.md](./BACKUP.md)。
- [PROGRESS.md](./PROGRESS.md)：各阶段实际结果、未验证项与 blocker 记录。
- [CUSTOMIZE_CHECKLIST.md](./CUSTOMIZE_CHECKLIST.md)：你以后要替换的文案 / 素材 / 配置总清单。

## 最后：待你自定义的提醒

小荔枝，现在所有阶段都已完成到“线上部署前”的边界；我没有改你的示例内容。下一步可以等接入线上后，按 [CUSTOMIZE_CHECKLIST.md](./CUSTOMIZE_CHECKLIST.md) 从最想先换的内容开始：心情 / 聊天 / 测验 / 盲盒 / 话题 / 明信片 / 树 / 糖罐 / 声音与纪念卡文案，以及书屋和明信片插画的最终授权。需要的话再叫我逐项陪你替换。
