# 小荔枝的夏日小屋

给朋友来坐一会儿的互动小站。阶段 4、5 的真实后端已验证；阶段 6 的共同荔枝树、时空糖罐和对应后台也已完成真实 A/B 匿名用户、并发与管理员权限验收。当前阶段 4～6 状态为**待小荔枝验收**。阶段 7 的声音角落、彩蛋、纪念卡、管理员盲盒 / 声音文字维护、移动端 Lighthouse 与最终生产回归已完成，状态为**待小荔枝验收**；阶段 8 尚未开始。配置、迁移与验证步骤见 [SETUP.md](./SETUP.md) 和 [PROGRESS.md](./PROGRESS.md)。

## 现在可以做什么

- **森林里的荔枝书屋（首页首屏）**：初夏傍晚的绘本水彩森林里，荔枝树围住两层木书屋，门内亮着暖光。桌面显示 16:9 横图，手机改用单独的 9:16 竖图。点“轻推木门”或用键盘触发后，会先看到门缝暖光扩散、镜头轻推，再落到室内剖面；室内可以“回到林间”。
- **书屋内五个角落**：心情签到、安静模式、轻聊天、默契测验、随机盲盒分别落在窗边软垫、藤椅、地毯矮茶几、书桌和藤编小推车上。桌面用百分比锚点叠在同一 16:9 舞台上，悬停或聚焦会亮起暖光并展开纸签；手机和小平板改用场景主视觉 + 房间导览清单，不依赖 hover。阶段 3 完成后五个入口都如实标为“可以进去”。
- **其余 8 个去处也都在**：桌面上“还有 8 间正在布置”的纸签列出它们，手机上直接列在房间导览里；全部保留原路由，不新增假入口。配置 Supabase 后，`/letters`、`/topics`、`/wall`、`/postcards`、`/tree`、`/capsules` 已是真实页面并开放；`/sounds`、`/card` 仍明确标注“正在布置”。未配置时这些房间继续显示诚实的待配置说明。
- **门廊上的便签（书屋下方的原有首页内容）**：继续按设备本地时间显示「早安 / 午安 / 傍晚好 / 晚安」和对应问候。可以留一个 1～20 字的称呼或先跳过；称呼只存在当前浏览器，刷新后仍记得，之后可以修改或清空。
- **小荔枝**是依据原创参考稿重绘的 SVG 角色，有呼吸、眨眼、点击回弹和 6 句轮流固定回应；可以点击，也可以用 Tab 聚焦后按 Enter 或空格。它在书屋下方的门廊便签区。
- **心情签到**在 `/mood`：元气、开心、平静、有点累、想静静五种心情各有自己的小插画、小荔枝表情和固定回应。同一天只记一条，可以改选；下方显示最近七天的真实记录。
- **安静模式**在 `/quiet`：可以跟着圆慢慢呼吸（可暂停 / 重新打开，系统开启减少动效时默认静止）。配置 Supabase 后按钮是“送一个抱抱 / 送一颗小荔枝”，一次真实写入 `hugs` 并进入主人收件箱；未配置时才保留本地口袋并诚实说明没有发出。
- **轻聊天**在 `/chat`：三张按本地日期轮换的今日话题卡，每题 2～4 个初始选项，部分分支再追问一轮。页首明确写明是本地预设回复：不联网、不是真人、不是通用 AI；换页不记得，也不会把示例文案说成小荔枝的真实想法。
- **默契测验**在 `/quiz`：`src/content/quiz.ts` 里 6 道示例题（每题 4 个选项、0～2 分贴近度），一次一题、可回上一题；完成后有得分、4 档称号、温和解析和“小荔枝的悄悄话”示例卡。最高分和已解锁称号存在本机，可复制纯文字结果，不调用系统分享。
- **随机盲盒**在 `/box`：`src/content/box.ts` 里 9 条示例（文字 / 冷笑话 / 歌曲推荐 / 照片 / 语音占位）。一轮内不重复、避开上一份、可重置一轮并显示真实收集数；缺照片或语音时显示“还在准备”，不放空播放器、不自动播放音频。
- **小荔枝信箱与主人后台（阶段 4，待验收）**：`/letters`、`/letters/new`、`/letters/:id`、`/admin/login`、`/admin`、`/admin/inbox` 已接入真实 Supabase；`0001_stage4_inbox.sql` 与 `0002_stage4_service_role_grants.sql` 包含表、RLS、冷却 / 元数据触发器与管理员 RPC。A/B 匿名用户、信件与抱抱真实持久化、管理员查看 / 回信 / 删除、`/quiet` 真实送抱抱已通过真实后端与浏览器验收。没有配置时统一显示“正在布置 / 这间屋子还在等后端配置”，没有假表单、假信或假回信。
- **今日话题**在 `/topics`：`src/content/topics.ts` 里有 7 个可编辑的示例话题，按日期稳定轮换，每题 2～4 个预设回答，也可以写一小段自己的话；提交后进入留言墙待审核队列，不直接公开。页面标有“示例话题 · 待小荔枝替换”。
- **夸夸 / 话题留言墙**在 `/wall`：可以选“夸夸小荔枝”“分享开心事”“轻轻吐槽”，今日话题回答也进入同一条留言墙。公开区只显示审核通过的内容，支持按类型筛选和“再拿一些留言”；自己的待审核、已通过、未通过、已隐藏记录只在“我的留言”显示。
- **明信片墙**在 `/postcards`：手动填写城市、昵称和短问候，从四张内置原创 SVG 插画（晨光果园、荔枝汽水、窗边小雨、晚安灯影）里选一张；不定位、不上传图片。提交后同样待审核，可按插画筛选，只公开已通过内容。
- **公开内容审核**在 `/admin/wall`：主人对所有留言、今日话题回答和明信片逐条“通过 / 驳回 / 隐藏 / 删除”，待审核的排在最前面，删除有确认弹窗。普通用户不能自审，也没有 update / delete 表权限。
- **共同荔枝树**在 `/tree`：每个朋友可以挂一颗属于自己的小荔枝，写称呼和一句最多 120 字的愿望；可修改或取下。果子来自真实数据库数量，位置固定在 1～29 的一个槽位，刷新 / 修改 / 删除不会让其他果子挪位；成长阶段由数量决定。树是原创 SVG/CSS，低动效时关闭光晕和萤火虫动画。
- **时空糖罐**在 `/capsules`、`/capsules/new`、`/capsules/:id`：写给未来的自己或小荔枝，按北京时间填写未来解锁时刻，数据库按 UTC 保存并用服务器 `now()` 判断是否解锁；只有作者能读自己的信，管理员只能经受过控函数读“已解锁且写给小荔枝”的信。解锁前作者可修改 / 删除，解锁后正文与时间不可改；解锁后作者可决定是否分享到留言墙，仍走审核。不承诺邮件提醒。
- **阶段 6 后台**在 `/admin/tree`、`/admin/capsules`：主人可以隐藏 / 恢复 / 删除树上的愿望；糖罐页面只列出受控函数返回的已解锁小荔枝糖罐，没有“偷看”普通查询入口。
- **声音角落（阶段 7 部分）**在 `/sounds`：浏览器本机 Web Audio 合成的轻柔雨声，只有点“听一会儿雨声”才响；支持暂停、音量、静音偏好记忆（刷新不自动响）。主人声音 / 歌曲位诚实留空，暂无可用音频素材。
- **隐藏彩蛋（阶段 7 部分）**：连续点小荔枝七下会下“荔枝雨”；不在输入框时依次敲 `lizhi` 会显示一张隐藏纸条。低动效下不播放飘落动画，彩蛋不妨碍主流程。
- **来访纪念卡（阶段 7 部分）**在 `/card`：只使用本机称呼、当天心情和日期，不含任何假排名；可下载 PNG 或复制文字（未做真实下载 / 复制逐项点测）。
- **小屋的光线**：19:00～次日 04:59 自动切到夏夜果园，其余时间显示奶油荔枝汽水般的白天。页头的光线按钮可手动选“白天 / 夏夜”，也可重新设为“跟着时间”；手动选择保存在本机并优先于自动规则。不会自动播放声音。
- **13 个去处**：当前配置 Supabase 时已有 11 个开放（5 个本地房间 + `/letters`、`/topics`、`/wall`、`/postcards`、`/tree`、`/capsules`），`/sounds`、`/card` 仍为“正在布置”；未配置时只有 5 个本地房间开放，其余 8 个仍标“正在布置/待配置”。不会因为填了两个变量就提前点亮尚未实现或未验收的房间。

本机已接入真实 Supabase 数据库与匿名登录；阶段 4、5 的信件、抱抱、留言、话题回答、明信片与主人审核均已真实验证。仍未做声音角落、共同果树、时空糖罐和纪念卡；这些入口保持“正在布置”。`src/content/moods.ts` 与 `src/content/lightChat.ts` 仍是阶段 2 示例，尚未替换。

## 本地预览

环境：Node.js ≥ 22.12（本机验收使用 Node 26.13.1）。项目锁定 pnpm 10.28.1。

```powershell
cd C:\Users\11277\Desktop\实践小项目\xiaolizhi-summer-house
pnpm install
pnpm dev
```

打开终端里显示的地址，默认是 <http://127.0.0.1:5173/>。

如果本机还没有全局 `pnpm`，可以在项目目录改用：

```powershell
npx pnpm@10.28.1 install
npx pnpm@10.28.1 dev
```

## 常用命令

| 命令 | 作用 |
| --- | --- |
| `pnpm dev` | 启动本地开发预览 |
| `pnpm build` | 先做 TypeScript 构建检查，再生成 `dist/` 生产文件 |
| `pnpm preview` | 本地预览 `dist/`（需先执行 `pnpm build`） |
| `pnpm typecheck` | 只运行 TypeScript 类型检查 |
| `pnpm test` | 运行全部 Vitest 测试，不进入监听模式 |
| `pnpm test:watch` | 监听文件变化并重跑测试 |
| `pnpm verify:browser` | 用真实 Edge 检查书屋、页面交互、双主题、离线、减少动效、图片降级、控制台和无障碍；需先启动 `pnpm dev`（或把 `BASE_URL` 指向 `pnpm preview` 的 4173） |
| `pnpm verify:supabase:stage4` | 阶段 4 真实 A/B 匿名用户 + 临时管理员的 RLS/RPC 权限验收；自动读取 `.env.local` 的两个公开值，另需本机非 `VITE_` 的 `SUPABASE_SERVICE_ROLE_KEY`；最后运行结果 **16/16 通过** |
| `pnpm verify:supabase:stage5` | 阶段 5 真实 A/B 匿名用户、未登录访客、临时管理员的提交 / 审核 / 隐藏 / 删除权限验收；最后运行结果 **16/16 通过**；还需在 SQL Editor 执行过 `0003_stage5_wall_postcards.sql` |
| `pnpm verify:supabase:stage6` | 阶段 6 并发挂果子、A/B 隔离、管理员隐藏 / 删除、糖罐服务器时间解锁与管理员受控读取验收；最后运行结果 **23/23 通过**；需先执行 `0004_stage6_tree_capsules.sql` |

### 浏览器验收脚本

`pnpm verify:browser` 使用 `playwright-core` 驱动本机浏览器，不会下载浏览器。默认路径是：

`C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe`

如果浏览器在别处，先设置 `BROWSER_PATH`；如果预览地址不是 5173 端口，设置 `BASE_URL`：

```powershell
$env:BASE_URL = 'http://127.0.0.1:5173'
# 可选：$env:BROWSER_PATH = 'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe'
pnpm verify:browser
```

脚本当前 178 项，覆盖 390×844 手机 9:16、1440×900 桌面 16:9、320px 窄屏，书屋外景 / 暖光开门 / 室内五角落与手机房间导览、13 个原路由和真实状态、阶段 3 的测验 / 盲盒、自动 / 手动光线、五个本地房间的回归、断网时本地功能、损坏存储、减少动效、键盘焦点、慢网与图片失败、控制台错误和 `axe-core` WCAG 2.2 AA 自动扫描；配置模式下还检查 `/letters`、`/topics`、`/wall`、`/postcards`、`/tree`、`/capsules`、`/capsules/new`、未登录 `/admin`、`/admin/wall` 的真实页面和诚实待办状态。未配置 Supabase 时，从书屋进入 `/letters` 会看到诚实的待配置页而不是假表单。截图与机器可读结果写到 `artifacts/qa/`，该目录不进入版本库；自动扫描不能替代真机、读屏和其他浏览器的人工检查。

验收生产预览时，先 `pnpm build` 和 `pnpm preview`，再这样运行：

```powershell
$env:BASE_URL = 'http://127.0.0.1:4173'
pnpm verify:browser
```

## 目录

```text
xiaolizhi-summer-house/
├─ index.html
├─ src/
│  ├─ app/                 # App 与路由表
│  ├─ components/
│  │  ├─ layout/           # 页头、页脚、AppShell、ThemeMenu
│  │  ├─ mascot/           # 原创 SVG 小荔枝与动效
│  │  ├─ mood/MoodMark.tsx # 五种心情的原创小插画
│  │  ├─ theme/            # 光线上下文与 theme-color
│  │  └─ ui/               # Button、Card、Dialog、Toast
│  ├─ content/             # 问候、小荔枝回应、心情、预设聊天、占位房间、每日话题与明信片插画白名单
│  ├─ features/
│  │  ├─ bookhouse/        # 森林书屋外景、开门过渡、室内五角落与手机房间导览
│  │  ├─ home/             # 首页：书屋、门廊便签、小屋规矩
│  │  ├─ mood/             # 心情签到
│  │  ├─ quiet/            # 安静模式与呼吸动效
│  │  ├─ chat/             # 本地预设轻聊天
│  │  ├─ quiz/             # 默契测验页面
│  │  ├─ box/              # 随机盲盒页面
│  │  ├─ letters/          # 小荔枝信箱（按需加载，待配置真实后端）
│  │  ├─ wall/             # 今日话题、公开留言墙、自己的留言状态（按需加载）
│  │  ├─ postcards/        # 明信片墙与四张内置原创 SVG 插画（按需加载）
│  │  └─ admin/            # 主人登录、后台总览、收件箱（按需加载）
│  ├─ lib/                 # 日期、本地存储、心情、主题、聊天轮换、测验 / 盲盒与 hooks；Supabase client / session
│  ├─ pages/               # 占位页、404
│  ├─ styles/              # 设计令牌与 Tailwind 入口
│  └─ test/                # 测试环境设置
├─ scripts/
│  ├─ verify-browser.mjs
│  ├─ verify-supabase-stage4.mjs # 阶段 4 权限验收（已通过）
│  └─ verify-supabase-stage5.mjs # 阶段 5 权限验收（已通过）
├─ supabase/migrations/     # 0001_stage4_inbox、0002_stage4_service_role_grants、0003_stage5_wall_postcards、0004_stage6_tree_capsules
├─ .env.example             # 只放两个公开 VITE_ 变量；.env.local 不提交
├─ SETUP.md                 # Supabase 项目、匿名登录、迁移、管理员白名单步骤
├─ public/
│  ├─ images/              # 书屋 16:9 桌面与 9:16 手机 WebP
│  └─ favicon.svg
├─ design/references/      # 小荔枝与书屋参考稿、来源记录
├─ PROJECT.md
├─ DESIGN.md
└─ PROGRESS.md
```

## 本地数据与样式说明

- `xlz-house:visitor`：称呼与“先跳过”的偏好，`version: 1`。只留在本机，清掉站点数据或换浏览器后会回到“还未填写”。
- `xlz-house:mood`：每天的 `{ date, mood }` 记录，`version: 1`，同一天只留一条，最多留最近 60 条，最近七天的空位会如实显示“没记”。
- `xlz-house:theme`：`{ version: 1, preference }`，`preference` 是 `auto`、`day` 或 `night`。默认 `auto`，本地 19:00～04:59 是夏夜；手动选择优先于自动规则。三者缺失、损坏、旧版本或写不进去时都有降级，不会白屏。
- `xlz-house:quiz`：`{ version: 1, attempts, bestScore, unlockedTierIds }`。最高分与已解锁称号只在本机；重玩不会丢失。
- `xlz-house:box`：`{ version: 1, round, totalDraws, seenInRound, allTimeSeen, lastItemId }`。一轮内不重复；重置只清本轮已见，累计认识不清空。
- `xlz-house:wall-draft`、`xlz-house:topic-draft`、`xlz-house:postcard-draft`：阶段 5 的本地草稿，`version: 1`，只保存昵称和正在写的正文 / 类型 / 城市 / 插画选择；提交成功后自动清掉，刷新页面时恢复未提交的输入。刷新页面会重新读取日期对应的话题。草稿不是已提交记录，也不会自动发布。
- 安静模式里领到的抱抱 / 小荔枝和轻聊天对话只在当前页面内存中，不入 `localStorage`，也不发送到服务器。
- 配置 Supabase 后，`/letters`、写信 / 详情、`/admin/login`、`/admin`、`/admin/inbox`、`/admin/wall`、`/topics`、`/wall`、`/postcards` 会使用 `VITE_SUPABASE_URL` 和只公开的 anon key；`service_role` 只在本机权限验收脚本里使用，不会进入前端。迁移、匿名登录、RLS、RPC、回信、抱抱、留言与明信片审核都已有真实结果，详见 [SETUP.md](./SETUP.md) 和 [PROGRESS.md](./PROGRESS.md)。
- 心情回应和聊天脚本是 [src/content/moods.ts](./src/content/moods.ts) 与 [src/content/lightChat.ts](./src/content/lightChat.ts) 里的示例，页面会标明待小荔枝替换；改文件即可换文案、问题和分支。
- 设计令牌在 [src/styles/tokens.css](./src/styles/tokens.css) 里带 `--xlz-` 前缀，避免与 Tailwind 主题变量同名；[src/styles/globals.css](./src/styles/globals.css) 把语义色、字体、圆角和阴影映射成 Tailwind 工具类。白天 / 夏夜由 `<html data-theme>` 切换，`index.html` 的内联脚本会在 React 启动前先读本机光线偏好，减少闪烁。
- `.npmrc` 使用 pnpm 的 `node-linker=hoisted`。这台 Windows 机器上 Node 26 与 pnpm 默认符号链接布局会让 Vitest 的 `chai` 解析失败；hoisted 布局解决该问题，不需要改全局环境。
- 小荔枝 SVG 依据两张参考稿重绘，不加载参考位图；参考稿本身（包括第二张的水印）不进入页面产物。
- 书屋插画依据小荔枝提供的两张 16:9 参考稿生成：桌面输出 1200w / 2000w 的 16:9 WebP，手机另裁 405w / 810w 的 9:16 WebP；页面用 `<picture>` 在 768px 以下选竖图、以上选横图。桌面图右下角原稿水印区域用相邻林地纹理做羽化修补，手机竖裁从原图取景、避开该区域。参考稿保留在 `design/references/` 供核对来源；公开部署前请确认原稿授权。
- 书屋图片加载前由 `BookhouseFallbackArt` 的轻量原创矢量场景兜底；加载中会显示“正在点亮书屋里的灯…”，失败时隐藏裂图并保留可读提示、木门按钮和室内入口。

## 公开内容的发布流程

1. 朋友在 `/wall`、`/topics`、`/postcards` 写下内容并提交；需要时自动创建匿名会话。昵称、正文、城市、插画键等先经过客户端校验，数据库还有长度、类型和白名单约束。
2. 新内容由数据库触发器强制写成 `pending`，审核人和审核时间清空；普通用户即使请求里伪造 `approved` 也不会成功。未登录访客读不到待审核内容。
3. 作者可在页面的“我的留言 / 我的话题回答 / 我寄出的明信片”看到自己的 `pending / approved / rejected / hidden` 记录；其他人只看得到 `approved`。
4. 小荔枝用本人邮箱登录 `/admin/login`，进入 `/admin/wall`（或从 `/admin` 总览卡片进入）。审核页把待审核的排在前面：“通过”后公开墙上出现；“驳回”后只有作者能看到未通过状态；“隐藏”把已公开内容取下；“删除”有确认弹窗且不能恢复。
5. 普通账号只有 select / insert，没有 update / delete 权限，也不能调用管理员审核 RPC；所有审核都经 `admin_set_wall_post_status` / `admin_set_postcard_status` / `admin_delete_*` 的白名单校验。好友私信与抱抱仍然只有作者和主人可见，不进入公开墙。

## 相关文档

- [PROJECT.md](./PROJECT.md)：产品范围、路由、数据实体和权限边界。
- [DESIGN.md](./DESIGN.md)：设计规范、组件、双主题和吉祥物设定。
- [PROGRESS.md](./PROGRESS.md)：阶段 0～8 清单、实际验收记录和待确认事项。
- [SETUP.md](./SETUP.md)：配置 Supabase、执行迁移、管理员白名单与真实权限验证。
- [FINAL_REPORT.md](./FINAL_REPORT.md)：各阶段验收交接、真实结果、未验证项与最后提醒。
- [DEPLOY.md](./DEPLOY.md)：Vercel + Supabase 从零上线、环境变量、回调地址、线上验收与回滚。
- [CONTENT.md](./CONTENT.md)：内容替换与主人后台的五个常用操作。
- [PRIVACY.md](./PRIVACY.md)：朋友能读懂的隐私与小屋说明。
- [BACKUP.md](./BACKUP.md)：备份 / 恢复与免费额度提醒。
- [CUSTOMIZE_CHECKLIST.md](./CUSTOMIZE_CHECKLIST.md)：全部需要小荔枝替换或确认的内容总清单；留到所有阶段完成后统一提醒，不现在逐项提示。
