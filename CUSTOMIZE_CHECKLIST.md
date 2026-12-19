# 小荔枝的夏日小屋｜待自定义内容总清单

> 2026-12-19 建立。**现在先不改**；等阶段 7、阶段 8 也完成后，我会在最后统一提醒你逐项替换。  
> 这份清单收集目前所有示例内容、示例素材与只属于你本人的配置。替换前可以先选做，不影响已验收功能。

## A. 现在就可以换成你自己的内容

### 1. 心情签到与门廊回应

- [ ] **心情文案与回应**：[src/content/moods.ts](./src/content/moods.ts)  
  五种心情的名称、小荔枝表情回应、提醒与祝福句。页面会标明阶段 2 示例。
- [ ] **时段问候与门廊便签**：[src/content/greetings.ts](./src/content/greetings.ts)  
  早安 / 午安 / 傍晚好 / 晚安各自的问候与默认称呼用词。
- [ ] **小荔枝的固定回应**：[src/content/mascot.ts](./src/content/mascot.ts)  
  点击小荔枝时轮流的 6 句回应；小荔枝 SVG 在 `src/components/mascot/`。

### 2. 轻聊天

- [ ] **三张按日期轮换的轻聊天话题、选项、追问与预设回应**：[src/content/lightChat.ts](./src/content/lightChat.ts)  
  全部为本地预设，不会发给服务器；可以换成你自己的说法。修改后保持 2～4 个初始选项、最多一轮追问。

### 3. 默契测验

- [ ] **6 道示例题、每题 4 个选项、0～2 分、解析、四档称号与示例悄悄话**：[src/content/quiz.ts](./src/content/quiz.ts)  
  分数、解锁阈值在 `src/lib/quiz.ts`。页面上的“示例题 / 待替换”说明在对应页面组件中。

### 4. 随机盲盒

- [ ] **9 条示例内容**：[src/content/box.ts](./src/content/box.ts)  
  文字、冷笑话、示例歌曲推荐、照片条目、语音占位文字。
- [ ] **唯一一张实际示例照片**：[public/images/box-window-light.svg](./public/images/box-window-light.svg)  
  可以换成你的照片；当前没有真实音频，语音只是文字占位，不展示假播放器。
- [ ] 如果希望示例条目的类别、概率或文案结构变化，改 `src/content/box.ts`；读取与一轮不重复规则在 `src/lib/box.ts`。

### 5. 今日话题（阶段 5）

- [ ] **7 个示例话题的标题、引子、预设回答**：[src/content/topics.ts](./src/content/topics.ts)  
  可增删话题；每题保留 2～4 个预设回答，回答不超过留言正文上限。页面的“示例话题 · 待小荔枝替换”标记在 `src/features/wall/TodayTopicPage.tsx`。

### 6. 明信片墙（阶段 5）

- [ ] **四张插画的名称与一句描述**：[src/content/postcards.ts](./src/content/postcards.ts)  
  当前键：`orchard_morning`、`lychee_tea`、`rain_window`、`night_lantern`；改键名还要同步数据库约束（新的迁移）。
- [ ] **四张内置原创 SVG 插画**：[src/features/postcards/PostcardArt.tsx](./src/features/postcards/PostcardArt.tsx)  
  晨光果园、荔枝汽水、窗边小雨、晚安灯影都是示例画面，可以直接改 SVG。第一版不提供访客图片上传。

### 7. 共同荔枝树（阶段 6）

- [ ] **成长阶段的名称、说明与阈值**：[src/lib/tree.ts](./src/lib/tree.ts)  
  当前 5 阶段（0 / 1 / 5 / 13 / 22 颗起）与 29 个固定槽位；若改最大槽位，要同步数据库 `0004_stage6_tree_capsules.sql` 的约束和触发器。
- [ ] **树的原创 SVG/视觉**：[src/features/tree/LycheeTree.tsx](./src/features/tree/LycheeTree.tsx) 与 [src/features/tree/tree.css](./src/features/tree/tree.css)  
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
  书屋导览里的 13 个房间和“正在布置”说明来源；改变名称不会自动改实际页面标题。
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
- [ ] **上线域名与 Vercel / 托管账号**：尚未部署，没有线上地址；阶段 8 上线时再确认域名、环境变量与回调地址。
- [ ] **Supabase 迁移执行顺序**：新项目或重建时按 `0001` → `0002` → `0003` → `0004` 顺序执行；已执行的项目不要重复跑。阶段 7 之后的新迁移会在完成后补进此清单。

## C. 还没有做出、等阶段 7 完成后再列的具体内容

阶段 7 已有一部分落地，后续统一提醒时一起处理（当前阶段 7 为部分完成，管理员内容维护等仍待补）：

- [ ] **雨声角落的标题、说明与播放提示文案**：[src/features/sounds/SoundsPage.tsx](./src/features/sounds/SoundsPage.tsx)；当前雨声由 Web Audio 在本机合成，无外部音频文件。
- [ ] **主人声音 / 推荐歌曲展示位**：同文件；目前诚实显示还没有可用素材，尚未接真实音频。
- [ ] **两个彩蛋的文案与出现方式**：[src/features/home/HomePage.tsx](./src/features/home/HomePage.tsx) 与 [src/features/home/easter-eggs.css](./src/features/home/easter-eggs.css)；七连点荔枝雨、键盘 `lizhi` 隐藏纸条。
- [ ] **来访纪念卡的文案、版式与画布配色 / 字体**：[src/features/card/VisitCardPage.tsx](./src/features/card/VisitCardPage.tsx) 与 [src/lib/visitCard.ts](./src/lib/visitCard.ts)；只使用本地称呼、当天心情、日期，没有真实排名数字。
- [x] **管理员后台维护盲盒与声音内容（已实现）**：[src/features/admin/AdminContentPage.tsx](./src/features/admin/AdminContentPage.tsx) 与 `src/lib/contentOverrides.ts`；`/admin/content` 可改盲盒 9 条的显示文字与声音四个文案字段，写入数据库 `site_content_settings`（迁移 `0005_stage7_admin_content.sql`）。示例文本仍是占位，仍等你以后统一替换。

所有声音、歌曲、图片和主人语音都必须是你确认可用的素材，不使用版权不清的内容。

## D. 当前明确是示例、不能当真实事实的内容

- [ ] 小荔枝“会怎么想 / 怎么说”的段落在 `quiz.ts`、`lightChat.ts`、`moods.ts`、`mascot.ts` 都是示例文案，不能把它们当作小荔枝的真实经历或承诺。
- [ ] `topics.ts` 的 7 个话题与 `postcards.ts` 的四张插画名 / 文案是阶段 5 示例。
- [ ] `box.ts` 的 9 条与唯一一张 SVG 照片是阶段 3 示例；语音仅有占位文字，当前没有音频文件。
- [ ] 任何“第 N 位朋友 / 第 N 次来访”之类没有真实数据库统计的数字都没有在页面中使用；以后若要加，必须使用真实计数。

> 全部阶段完成后，我会把这份清单按“最想先换的”到“可选”的顺序提醒你；现在可以先用它了解要准备哪些素材和文案，不需要马上动手。
