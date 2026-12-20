# 小荔枝的夏日小屋｜待自定义内容总清单

> 2026-12-19 建立，2026-12-20 补充素材提交说明。**示例内容仍先保留**；现在可以按下方“素材修改与提交说明”逐项准备和提交，不需要一次全部做完。  
> 这份清单收集目前所有示例内容、示例素材与只属于你本人的配置。替换前可以先选做，不影响已验收功能。

## 素材修改与提交说明（2026-12-20 追加，先看这里）

### 当前进度与还没完成的事

- **当前可访问线上主入口**：<https://lycheeeeeeee219.github.io/>（GitHub Pages；2026-12-20 最新性能构建，根地址 HTTP 200，最新首页 `assets/index-Bm3z_GKu.js`）。旧 Vercel 地址在部分网络被 DNS 污染/阻断，仅作备选，不再作为分享入口。
- **阶段验收**：阶段 0～7 已完成并经小荔枝验收；阶段 8（上线、备份和交接）待验收。阶段 8 已上线 GitHub Pages 最新构建，完整 `pg_dump`/Dashboard 备份与独立临时项目恢复演练、真机/Safari/Firefox/读屏器、GitHub Pages 域名的管理员 magic-link 回调仍待确认。
- **迁移**：`0001`～`0008` 均已执行；`0007` 五档榜真实验收 34/34，`0008` 明信片新 key 已允许并实测提交→审核→公开墙→筛选 10/10。不要重跑旧迁移。
- **最新本地验证**：`pnpm typecheck` 通过；**32 个测试文件 158 项**通过；**153 模块**构建；总浏览器回归 **179/179**；阶段 8 预检 **26/26**；明信片 12 张专项 **24/24**；树视觉 **38/38**；玩法专项 **45/45**。真实数据库 E2E 的旧记录保留在 `artifacts/qa/`（本轮只读审计未重跑写库脚本）。
- **还没完成的验收**：完整生产数据库备份/恢复演练；真实手机、微信内置浏览器、Safari、Firefox、读屏器人工体验；GitHub Pages 新域名上的管理员邮箱 magic-link 真实登录复测；最新性能构建的 Lighthouse 重测；素材授权与公开范围确认。
- **已替换 / 仍为示例**：书屋 12 角落新内景、共同荔枝树新插画与单果图标、接荔枝两张图标、12 张明信片插画、三张盲盒实拍照片已接入；`moods.ts`、`greetings.ts`、`mascot.ts`、`topics.ts`、盲盒旧条目/歌单文案、语音占位等仍是示例，是否上线前替换由小荔枝决定（不替换不影响功能）。

### 怎么把素材交给我（推荐，不会写代码也能做）

1. 把要换的**图片、录音、歌曲原文件**放到这个文件夹：
   `C:\Users\11277\Desktop\实践小项目\xiaolizhi-summer-house\待替换素材\`
   （也可以直接在对话里发附件，或给可下载链接；文件夹里有一份简短 README。）
2. 每个文件用能看懂的名字，例如 `书屋外景-横版.jpg`、`主人语音-生日快乐.m4a`、`盲盒照片-窗边.jpg`。一次可以只交一类，不用全部准备好。
3. 在对话里按下面“提交模板”告诉小荔枝：**每个文件用在哪里、想配什么标题/说明/替代文字、素材来源与授权**。
4. 小荔枝负责：检查尺寸和大小 → 放进正确的 `public/` 目录 → 修改对应组件/内容文件 → 跑类型检查、单测、构建 → 重新部署 → 上线后核对。你不需要自己改代码或手动改文件名。
5. 如果你想自己改：图片/音频文件放对目录后，仍要确认页面代码是否真的引用了它；改完在项目里运行构建并推到 GitHub 的 `main` 分支，Vercel 会自动重新部署。**只把文件放进 `public/` 而不改引用，页面不会自动换。**
6. 授权只接受：你本人拍摄/录制/绘制、你有使用权或已获得作者许可的素材；请说明来源。版权不明的歌曲、影视片段、网图不要交。访客不会看到你的原文件位置或本机路径。

### 提交模板（复制后填写）

```text
用途（例如：书屋外景横版 / 声音角落主人语音 / 盲盒第 4 条照片 / 明信片第 2 张）：
文件名：
素材来源与授权（本人原创 / 已获授权 / 可商用素材链接）：
希望显示的标题（可选）：
希望显示的说明或替代文字（可选）：
希望放在哪个页面、哪一条或第几个位置：
是否接受我压缩尺寸、裁切或转成 WebP / MP3：
```

### 图片怎么改、怎么给

| 位置 | 现在是什么 | 你要给什么 / 怎么给 | 修改位置（小荔枝处理） |
| --- | --- | --- | --- |
| 书屋外景、室内 | 8 张 WebP 插画 | 给两张高分辨率原图即可（外景一张 16:9 横图、一张 9:16 竖图；室内同理）。建议横版至少 2000×1125、竖版至少 810×1440。小荔枝会导出成现有 4 个尺寸、4 个文件名：`public/images/bookhouse-exterior-2000.webp`、`-1200.webp`、`-mobile-810.webp`、`-mobile-405.webp`，以及对应的 `bookhouse-interior-*` 四张 | `public/images/`；桌面横图 16:9（1200×675 / 2000×1125），手机竖图 9:16（405×720 / 810×1440）。室内五个角落热点的位置在 `src/features/bookhouse/bookhouseRooms.ts`，新画面构图变化时还要一起校准，避免入口对不上 |
| 盲盒照片 | 只有 `box-window-light.svg` 一张真实示例图；另一条照片条目是诚实占位 | 给 1 张或 2 张 JPG / PNG / WebP 照片，建议长边约 1200～1600px、单张尽量小于 500KB；不要带隐私位置信息 | 文件放 `public/images/`；在 `src/content/box.ts` 的 `window-light-photo` 或 `still-developing-photo` 条目里补 `image: { src, alt }` 及 `caption`（替代文字一定填写）。当前没有访客上传图片的入口 |
| 明信片 12 张插画 | 原 4 张 React 内联 SVG（16:9）；新 8 张 `public/images/postcards/*.webp`（1280×720） | 原 4 张可在 `PostcardArt.tsx` 换 SVG；新 8 张可直接同名替换 WebP 并核对 `src/content/postcards.ts` 的 label/description | 12 张均为原创；新 key 还需 0008 迁移扩展数据库白名单 |
| 小荔枝角色 | 原创 React SVG 组件 | 给透明背景的 PNG（长边约 800px 以上）或 SVG 原稿，并说明是否允许改色/改表情 | `src/components/mascot/`；需要小荔枝接入组件并做深浅主题、低动效检查 |
| 共同荔枝树 | React SVG：`src/features/tree/LycheeTree.tsx`（画布约 480×520） | 给整张树的透明 PNG/SVG，或只给参考图；若换成位图，大树/小树阶段与 29 个槽位的坐标需要重新校准 | 不要直接覆盖代码文件；把文件放进 `待替换素材/` 并告诉小荔枝 |
| 站点图标 | `public/favicon.svg` | 给 1:1 方形 SVG 或 PNG（建议 512×512 透明背景） | 直接替换 `public/favicon.svg`（若用 PNG 则同时改 `index.html` 的引用） |
| 游戏角小展台插画 | 三个 React 内联 SVG（约 260×150） | 可选；给三张对应接荔枝 / 翻记忆 / 点灯主题的图，建议透明 PNG 或 16:10 左右；不给也完全不影响 | `src/features/games/GamesHomePage.tsx` 的 `GameStandArt` |
| 来访纪念卡 | 由 Canvas 现场画出的 1080×1350 卡片，不是固定图片 | 若想换背景/边框，给一张 4:5 背景图并说明文字颜色需求，或只给风格参考 | `src/features/card/VisitCardPage.tsx`；属于代码改动，不支持在线上传背景 |

### 音频怎么改、怎么给

**现状：`/sounds` 的雨声是浏览器现场合成的，没有外部音频文件；`/admin/content` 只能改声音角落的四个文字字段（雨声标题、雨声说明、声音标题、声音说明），不能在后台直接上传音频。盲盒第 5 条“小荔枝唱的歌”目前只有文字占位，没有真实播放器。**

- 要给**主人声音或推荐歌曲**：把音频原文件放进 `待替换素材/`，并说明是“主人声音 / 推荐歌曲”、标题和一句说明。建议 MP3 或 M4A（AAC），44.1/48kHz、128～192kbps；语音建议 10 秒～2 分钟，推荐歌曲建议不超过 5 分钟、单文件尽量不超过 20MB。很长的 WAV 可以给，但小荔枝会更愿意帮你转成 MP3。
- 要给**盲盒语音**：同样给音频文件，并告诉我是给 `box.ts` 里的哪一条以及希望显示的文字稿；现在该条目只有 `transcript` 和 `placeholder` 文字，接入音频需要补播放器代码。
- 音频会放在 `public/audio/`（由小荔枝负责建目录、压缩和改引用），页面上仍然**只有访客主动点击才播放、绝不自动播放**；切到别的标签页也要停止或暂停。需要同时告诉我来源/授权（本人录音、已获授权的歌曲或可商用素材）。
- 声音角落文案可以不走代码：主人登录后在 `/admin/content` 修改并保存即可生效；音频本身不能在 `/admin/content` 上传。

### 改完素材后谁来做验证

每次替换后至少重新跑：`pnpm typecheck`、`pnpm test`、`pnpm build`，再推送到 GitHub `main` 等 Vercel 重新部署；图片还要看 390px / 1440px 是否无横向滚动、替代文字是否可读，音频要实际点播放/暂停一次。小荔枝可以代做这些和上线复检；现在这份清单里的示例都还保留着，等你逐项确认后再动。

## A. 现在就可以换成你自己的内容

### 1. 心情签到与门廊回应

- [ ] **心情文案与回应**：[src/content/moods.ts](./src/content/moods.ts)  
  五种心情的名称、小荔枝表情回应、提醒与祝福句。页面会标明阶段 2 示例。
- [ ] **时段问候与门廊便签**：[src/content/greetings.ts](./src/content/greetings.ts)  
  早安 / 午安 / 傍晚好 / 晚安各自的问候与默认称呼用词。
- [ ] **小荔枝的固定回应**：[src/content/mascot.ts](./src/content/mascot.ts)  
  点击小荔枝时轮流的 6 句回应；小荔枝 SVG 在 `src/components/mascot/`。

> 轻聊天 `/chat` 与默契测验 `/quiz` 已于 2026-12-20 下线，对应页面 / 内容 / 测试已删除，不再有自定义项；旧地址显示 404。下面的随机盲盒与今日话题仍然保留。

### 4. 随机盲盒

- [ ] **12 条示例内容**：[src/content/box.ts](./src/content/box.ts)  
  文字、冷笑话、示例歌曲推荐、照片条目、语音占位文字。
- [ ] **唯一一张实际示例照片**：[public/images/box-window-light.svg](./public/images/box-window-light.svg)  
  可以换成你的照片；当前没有真实音频，语音只是文字占位，不展示假播放器。
- [ ] 如果希望示例条目的类别、概率或文案结构变化，改 `src/content/box.ts`；读取与一轮不重复规则在 `src/lib/box.ts`。

### 5. 今日话题（阶段 5）

- [ ] **7 个示例话题的标题、引子、预设回答**：[src/content/topics.ts](./src/content/topics.ts)  
  可增删话题；每题保留 2～4 个预设回答，回答不超过留言正文上限。页面的“示例话题 · 待小荔枝替换”标记在 `src/features/wall/TodayTopicPage.tsx`。

### 6. 明信片墙（阶段 5）

- [ ] **12 张插画的名称与一句描述**：[src/content/postcards.ts](./src/content/postcards.ts)  
  当前键：`orchard_morning`、`lychee_tea`、`rain_window`、`night_lantern`；改键名还要同步数据库约束（新的迁移）。
- [ ] **12 张内置原创插画（旧 4 SVG + 新 8 WebP）**：[src/features/postcards/PostcardArt.tsx](./src/features/postcards/PostcardArt.tsx)  
  晨光果园、荔枝汽水、窗边小雨、晚安灯影都是示例画面，可以直接改 SVG。第一版不提供访客图片上传。

### 7. 共同荔枝树（阶段 6）

- [ ] **成长阶段的名称、说明与阈值**：[src/lib/tree.ts](./src/lib/tree.ts)  
  当前 5 阶段（0 / 1 / 5 / 13 / 22 颗起）与 29 个固定槽位；若改最大槽位，要同步数据库 `0004_stage6_tree_capsules.sql` 的约束和触发器。
- [x] **树的新插画/单果图标视觉（已替换）**：[src/features/tree/LycheeTree.tsx](./src/features/tree/LycheeTree.tsx) 与 [src/features/tree/tree.css](./src/features/tree/tree.css)；新插画与用户提供的单果图标在 `public/images/tree/`，旧 SVG 仅作失败回退  
  包括树干、树冠、果子、夜光、萤火虫；低动效模式已经是静态版本。
- [ ] **树页示例占位文案与提示**：[src/features/tree/TreePage.tsx](./src/features/tree/TreePage.tsx)  
  愿望输入示例、说明文字、阶段描述等属于可替换的产品文案。

### 8. 时空糖罐（阶段 6）

- [ ] **收件人文案与默认称呼**：[src/lib/capsules.ts](./src/lib/capsules.ts)  
  “给未来的自己 / 给小荔枝”、默认昵称、字段上限与分享昵称校验都在这里。
- [ ] **糖罐页面的产品文案**：[src/features/capsules/CapsulesPages.tsx](./src/features/capsules/CapsulesPages.tsx)  
  新信页、我的糖罐两组、详情页、分享留言墙提示。日期 / 时间输入固定按北京时间说明，不要改成依赖设备本地时区。

### 9. 公共空间与全站文案

- [ ] **房间名称、图标、分类与说明**：[src/content/placeholders.ts](./src/content/placeholders.ts)  
  书屋导览里的 12 个房间（仍在的三个角落 mood / quiet / box + 8 个后端房间 + 游戏角）和“正在布置”说明来源；改变名称不会自动改实际页面标题。轻聊天与默契测验已下线，不在注册表里。
- [ ] **站点名称、页头页脚、隐私提醒与固定说明**：`src/components/layout/`、`src/features/home/` 等组件中的文字。  
  这些不是示例数据，但属于想改成自己的风格时可以统一润色的产品文案。
- [ ] **全站色彩 / 字体 / 圆角 / 阴影**：[src/styles/tokens.css](./src/styles/tokens.css) 与 [src/styles/globals.css](./src/styles/globals.css)  
  现有 `--xlz-` 令牌；阶段 5 的柔和色标签、阶段 6 的树配色也已按同一套主题协调。
- [ ] **小荔枝角色 SVG 与参考稿授权**：`src/components/mascot/` 与 `design/references/`  
  两张原创参考稿不进入页面产物；如果公开部署，仍需确认原稿授权。

### 10. 书屋图片与来源

- [ ] **书屋外景 / 室内水彩插画的最终授权与画面**  
  当前产物：`public/images/bookhouse-exterior-1200.webp`、`bookhouse-exterior-2000.webp`、`bookhouse-interior-1200.webp`、`bookhouse-interior-2000.webp`，以及手机上对应的 `-mobile-405.webp` / `-mobile-810.webp`；参考稿在 `design/references/`。来源关系见 [DESIGN.md](./DESIGN.md) 第 11 节。
- [ ] **参考稿**：`design/references/` 里的文件只用于核对来源，不是线上素材；保留或替换由你决定。

## B. 只属于你本人的配置（不要写成公开内容）

- [ ] **Supabase Project URL / anon public key**：放在本机 `.env.local` 的 `VITE_SUPABASE_URL`、`VITE_SUPABASE_ANON_KEY`；线上部署时填到部署平台环境变量。不要提交 `.env.local`。
- [ ] **SUPABASE_SERVICE_ROLE_KEY**：只用于本地验收脚本的临时管理员 / 清理（`pnpm verify:supabase:stage*`）；只在本地 `.env.local` 或命令会话设置，不进入任何 `VITE_` 变量、聊天、日志、截图或 git。验收后可以删掉本地这一行。
- [ ] **主人邮箱与 `public.admin_users` 白名单**：你的真实主人邮箱只用于 `/admin/login` 的 magic link；把登录后的本人 UUID 加入 `public.admin_users`。本项目里其他自动化管理员只是临时账号，已在验收后删除。
- [ ] **Supabase Authentication → URL Configuration**：当前本地需要 `http://127.0.0.1:5173/admin`；以后上线要加上线上域名的 `/admin` 回调。匿名登录必须保持开启（Anonymous Sign-Ins）。
- [ ] **上线域名与 Vercel / 托管账号**：已上线 <https://lycheehomeforlove.vercel.app/>（2026-12-20 确认可访问，游戏角与本次构建资源已上线）。修改代码或素材并推到 GitHub `main` 后，Vercel 需要重新部署才会更新线上；线上环境变量 `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY` 和 Supabase → Authentication → URL Configuration 的线上 `/admin` 回调也要保持匹配。
- [ ] **Supabase 迁移执行顺序**：新项目或重建时迁移 `0001`～`0008` 均已执行并生效（`0007` 五档榜、`0008` 明信片 12 key），不要重复执行旧迁移；新项目按 0001→…→0008 顺序执行。

## C. 声音、彩蛋、纪念卡与游戏角里还能继续替换的内容

阶段 7 的内容已落地（下面这些是可继续替换的文案/视觉，不是功能缺失）；管理员内容维护入口也已实现：

- [ ] **雨声角落的标题、说明与播放提示文案**：[src/features/sounds/SoundsPage.tsx](./src/features/sounds/SoundsPage.tsx)；当前雨声由 Web Audio 在本机合成，无外部音频文件。
- [ ] **主人声音 / 推荐歌曲展示位**：同文件；目前诚实显示还没有可用素材，尚未接真实音频。
- [ ] **两个彩蛋的文案与出现方式**：[src/features/home/HomePage.tsx](./src/features/home/HomePage.tsx) 与 [src/features/home/easter-eggs.css](./src/features/home/easter-eggs.css)；七连点荔枝雨、键盘 `lizhi` 隐藏纸条。
- [ ] **来访纪念卡的文案、版式与画布配色 / 字体**：[src/features/card/VisitCardPage.tsx](./src/features/card/VisitCardPage.tsx) 与 [src/lib/visitCard.ts](./src/lib/visitCard.ts)；只使用本地称呼、当天心情、日期，没有真实排名数字。
- [x] **管理员后台维护盲盒与声音内容（已实现）**：[src/features/admin/AdminContentPage.tsx](./src/features/admin/AdminContentPage.tsx) 与 `src/lib/contentOverrides.ts`；`/admin/content` 可改盲盒 12 条的显示文字与声音四个文案字段，写入数据库 `site_content_settings`（迁移 `0005_stage7_admin_content.sql`）。示例文本仍是占位，仍等你以后统一替换。

所有声音、歌曲、图片和主人语音都必须是你确认可用的素材，不使用版权不清的内容。

### 11. 游戏角与小屋榜（体验优化追加）

- [ ] **三个游戏的展示文案**：[src/content/games.ts](./src/content/games.ts)  
  `接住一篮小甜`、`翻翻记忆抽屉`、`点亮萤火灯` 的名字、副标题、一句话玩法、时长提示，以及三个游戏展台的名称与榜首提示。这里改的是展示文案；计分、步数、牌阵等规则在 `src/lib/games.ts`，不属于普通文案，改规则要同步单测、数据库迁移和服务端校验，建议先找小荔枝一起改。
- [ ] **游戏角三个展台的插画**：[src/features/games/GamesHomePage.tsx](./src/features/games/GamesHomePage.tsx) 里的 `GameStandArt`（当前为内联 SVG，约 260×150）。可以整组换成你确认授权的插画；提交方法见上方“素材修改与提交说明 · 图片”。
- [ ] **游戏里的图案与符号**：翻翻记忆的六对小插画/文字（`src/lib/games.ts` 的 `MEMORY_PAIRS`）；翻牌画面在 `src/features/games/MemoryGamePage.tsx`，当前是「荔 / 茶 / 书 / 灯 / 猫 / 信」的简化字图，不是图片文件。若换成插画需同时改 `MemoryCard` 的呈现和 `aria-label`。
- [ ] **萤火灯与接荔枝的画面**：`src/features/games/CatchGamePage.tsx` 用 Canvas 画荔枝树、篮子与果子；`src/features/games/LanternsGamePage.tsx` 用 CSS 画灯阵。它们没有独立图片文件，换画面属于代码改造；可先发参考图。
- [ ] **小屋榜公开昵称/成绩**：不需要预填示例。访客自愿上传后由数据库实时显示；昵称由访客自己填，请不要把真名或敏感信息写进任何默认值。管理员可在 `/admin/games` 隐藏、恢复或删除不当记录；游戏角没有假朋友、假分数或预置榜单。
- [ ] **游戏角入口纸签**：书名/说明的注册来源在 `src/content/placeholders.ts` 的 `游戏角` 条目（与保留的三个角落同一个注册表）；改名字不会自动改 `/games` 页面内标题，需要一起改 `GamesHomePage.tsx`。
- [x] **接荔枝五档速度与两张原图图标（2026-12-20 已完成）**：五档配置在 `src/content/games.ts` 的 `catchSpeedLevels`；图标来源原图为 `design/references/catch-fruit-icons-2026-12-20.jpg`，站内透明 PNG 为 `public/images/games/catch-lychee.png`（普通）与 `public/images/games/catch-gold.png`（金色）；已替换 Canvas 掉落物、预加载并有加载失败降级，不需要你再替换。
- [ ] **若要换成自己的接荔枝图标**：给两张透明背景 PNG，普通和金色各一张，说明哪张是普通 / 金色；小荔枝会替换上述两张图并保持原始比例。五档速度倍率若有新玩法要求，另开需求，不直接改 DB 榜键。

## D. 当前明确是示例、不能当真实事实的内容

- [ ] 小荔枝“会怎么想 / 怎么说”的段落中仍在使用的 `moods.ts`、`mascot.ts` 等是示例文案，不能把它们当作小荔枝的真实经历或承诺。已下线的聊天 / 测验脚本和题库已删除。
- [ ] `topics.ts` 的 7 个话题与 `postcards.ts` 的 12 张插画名 / 文案是示例。
- [ ] `box.ts` 的 12 条内容（新增三张实拍照片：晚霞、老街、云山）中旧内容与语音占位仍是示例；语音仅有占位文字，当前没有音频文件。
- [ ] 任何“第 N 位朋友 / 第 N 次来访”之类没有真实数据库统计的数字都没有在页面中使用；以后若要加，必须使用真实计数。

> 建议先换“书屋外景 / 室内”和“语气最个人的文字”，再换盲盒照片、明信片、角色；音频准备好原文件和授权后再交。现在可以先用这份清单了解要准备哪些素材，不需要马上动手；拿不准怎么改时，把文件放进 `待替换素材/` 并在对话里告诉小荔枝即可。
