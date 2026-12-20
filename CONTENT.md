# 内容替换与后台日常操作

需要替换的完整清单在 [CUSTOMIZE_CHECKLIST.md](./CUSTOMIZE_CHECKLIST.md)。这里说明常见操作怎么独立完成。

## 一、替换示例内容

### 已下线：轻聊天与默契测验（不再需要替换）

轻聊天 `/chat` 与默契测验 `/quiz` 已于 2026-12-20 按体验优化要求下线：路由、导航、入口数据、页面、题库/脚本、纯函数和测试已删除，旧地址只显示 404。这里不再提供测验题或聊天脚本的替换说明。独立的今日话题 `/topics`、留言墙、盲盒与游戏角仍然保留。

### 换随机盲盒条目

- **只改文字（不用改代码）**：用本人管理员登录 `/admin/content`，编辑“盲盒的 12 条文字” JSON 的 `title` / `body` / `setup` / `punchline` / `songTitle` / `artist` / `note` / `caption` / `placeholder` / `transcript` 中适合该条目的字段，保存后刷新 `/box`。
  - 不能新增 / 删除条目，不能改 `id`、类型和图片；图片仍只有 `public/images/box-window-light.svg` 这一张示例。
- **改结构、图片或整个示例**：改 [src/content/box.ts](./src/content/box.ts)（必要时同步 `src/lib/box.ts` 的 id 列表）。需要重新构建部署。若已有管理员覆盖，先在 `/admin/content` 保存回默认文字或清掉设置，避免旧覆盖挡住新内容。
- 当前没有语音音频或播放入口；`voice` 条目只有文字占位（`transcript` / `placeholder`），不会出现假播放器。

### 换今日话题

- 改 [src/content/topics.ts](./src/content/topics.ts) 的 `dailyTopics`：每题 2～4 个预设回答；每天按本地日期稳定轮换。发布前跑 `pnpm test` / `pnpm build` 并重新部署。
- 页面会显示“示例话题 · 待小荔枝替换”的标记；替换成真实话题后可修改 [src/features/wall/TodayTopicPage.tsx](./src/features/wall/TodayTopicPage.tsx) 里的 `TOPIC_ANSWER_MARKER`。

### 声音、主人语音与声音文字

- `/admin/content` 可改声音角落的四个文字字段：`rainTitle`、`rainNote`、`voiceTitle`、`voiceNote`；保存后刷新 `/sounds`。
- 当前可播放的声音只有浏览器本机 Web Audio 合成的雨声，**没有音频上传，也没有主人录音 / 歌曲文件**；“小荔枝的声音 / 推荐歌曲”位诚实显示还没有可用素材。
- 如果以后要加真实主人语音或歌曲：先把你确认可用的自有 / CC0 / 授权音频放入 `public/`（或安全的后台素材流程），再在 `src/features/sounds/SoundsPage.tsx` 增加需用户点击才播放、可暂停 / 调音量、切页暂停的播放器；不要引用版权不明音乐，也不要自动播放。要允许后台上传时需单独设计 Storage RLS、格式 / 大小限制，不在本版范围。

### 其它示例文字与图片

- 心情与问候：`src/content/moods.ts`、`greetings.ts`、`mascot.ts`。已下线的轻聊天 / 默契测验文件已删除。
- 明信片名称 / 文案：`src/content/postcards.ts`（12 条：原 4 条 + 新 8 条）；原 4 张为 `src/features/postcards/PostcardArt.tsx` 的内联 SVG，新 8 张为 `public/images/postcards/<key>.webp`（1280×720，key：firefly_forest、seaside_letter、hill_train、corner_flower_shop、ginkgo_autumn、rooftop_sunset、snowy_window、starlit_camp）。新 key 还需要 `0008_postcard_illustrations.sql` 扩展数据库 CHECK 后才能真实提交。
- 树阶段文案：`src/lib/tree.ts`；树视觉：`src/features/tree/LycheeTree.tsx` 与 `tree.css`；糖罐文案：`src/lib/capsules.ts` 与 `src/features/capsules/CapsulesPages.tsx`。
- 书屋图片：`public/images/bookhouse-*.webp`；参考稿与来源说明见 DESIGN.md。公开部署前确认原稿授权。

## 二、主人后台最常用的五个操作

先打开 `/admin/login`，输入主人邮箱，打开邮件里的登录链接（登录回调指向 `/admin`）。

1. **回信 / 看抱抱**：`/admin/inbox`  
   看新信、在信下写回信、点“标为已看过”；看抱抱 / 小荔枝并标为已处理或删除。删除信会连带删除回信。
2. **审核留言、今日话题回答、明信片**：`/admin/wall`  
   待审核排在最前；逐条“通过”才会公开；“驳回”只有作者看到未通过；“隐藏”从公开墙取下；“删除”有确认且不可恢复。  
   对应公开页：`/wall`、`/topics`、`/postcards`。
3. **管理共同荔枝树的愿望**：`/admin/tree`  
   查看全部果子（包括已隐藏），“隐藏”从公开树取下但作者仍能看到自己的；“恢复显示”放回原槽位；“删除”不可恢复。
4. **查看已解锁的小荔枝糖罐**：`/admin/capsules`  
   只显示数据库受控函数返回的、到了解锁时间且收件人为小荔枝的信。**没有查看未解锁或在给未来自己糖罐的入口**；这些只能由作者自己读。
5. **维护盲盒 / 声音文字**：`/admin/content`  
   改盲盒 12 条显示文字或声音四个字段（JSON 格式）。保存后刷新对应页面。只改显示文本，不改素材、不新增条目。

日常内容修改后如果想看权限状态：线上直接登录后台看；本地复验先 `pnpm install`、`pnpm dev`（或 `pnpm build && pnpm preview`）。

## 三、发内容前的小提醒

- 所有公开内容先经过审核；不要为了省事直接在数据库里把 `status` 改成 `approved`，那会绕过触发器记录。用 `/admin/wall` 或管理员 RPC。
- 不要删除或关闭 RLS；任何人都不能拿到 `service_role` 前端变量。
- 朋友写的信、抱抱、糖罐是私密内容；公开墙贴出去的才是公开的。不要把私信原文复制到公开墙。
- 内容改完先跑 `pnpm test`、`pnpm build`；部署后按 [DEPLOY.md](./DEPLOY.md) 的线上检查步骤走一遍。

## 小屋榜管理员操作（体验优化追加）

- 主人邮箱登录后，从 `/admin` 总览进入 `/admin/games`（公开导航和游戏角里都没有这个链接）。
- 页面列出全部游戏成绩（包括被隐藏的），可按游戏与难度筛选。每条显示公开昵称、榜单、成绩指标、获得时间与隐藏状态。
- “隐藏”会让该条立即从公开榜与公开名次中排除；“恢复显示”重新计入；“删除”是永久删除，需要再确认一次。隐藏或删除不会动玩家本机最佳记录。
- 管理员函数：`admin_list_game_scores`、`admin_set_game_score_hidden`、`admin_delete_game_score`，均通过现有 `public.is_admin()`（`auth.uid()` 白名单）校验，不受前端按钮控制。
- 榜单是朋友间轻量娱乐榜，不是正式比赛；请只处理明显冒犯昵称、明显越界或疑似作弊的记录，不要对外宣称“绝对防作弊”。若要调整榜单规则或数值范围，请同时修改 `supabase/migrations/0006_games_leaderboard.sql`、`src/content/games.ts` 与对应测试，并新增迁移，不要改旧迁移。

### 接荔枝五档榜与图标（2026-12-20 追加）

- 接荔枝由原先一个榜拆为五档：慢悠悠 speed1、轻风 speed2、正好 speed3（默认，旧 standard 迁移到此）、轻快 speed4、飞快 speed5；`/admin/games` 现在可按 `catch` + 各档筛选，公开榜 `/games/leaderboard` 也按五档分别进入。
- 五档配置在 `src/content/games.ts` 的 `catchSpeedLevels`；界面只读它，不会在各处写倍率。图标源文件在 `design/references/catch-fruit-icons-2026-12-20.jpg`，站内透明图标是 `public/images/games/catch-lychee.png` 和 `catch-gold.png`。
- 迁移 0007 未执行前，五档接荔枝公开榜不可用；管理员后台仍可看旧 standard 记录，执行后变为 speed3。

## 体验优化追加：12 角落新内景与素材（2026-12-20）

- 书屋内景已换成新 16:9 桌面图与 9:16 手机图：桌面 `public/images/bookhouse-interior-12-2000.webp` / `-1200.webp`，手机 `bookhouse-interior-12-mobile-810.webp` / `-405.webp`；旧内景文件保留作回退。来源与去水印核对见 DESIGN 11.14，参考稿在 `design/references/bookhouse-interior-12-2026-12-20.jpg`、`bookhouse-interior-mobile-12-2026-12-20.jpg`。
- 12 个功能房间全部成为桌面场景真实热点（/capsules /mood /letters /quiet /tree /topics /sounds /wall /postcards /card /games /box），手机房间导览同样列出全部 12 个；不再有“三个角落 + 其余 8 间待布置”的旧说法，也没有重复的额外入口。具体实际坐标表与验收见 DESIGN 11.14 / PROGRESS 最后一段。



## 体验优化追加：盲盒三张实拍照片（2026-12-20）

- 新增三条照片：`sunset-lychee-photo`「把晚霞存成一颗荔枝」（`public/images/box/sunset-lychee.webp`）、`old-street-dusk-photo`「回家的路，刚好接住晚霞」（`old-street-dusk.webp`）、`cloud-pine-mountain-photo`「山不说话，云替它温柔」（`cloud-pine-mountain.webp`）。来源是 `待替换素材/` 三张照片，原稿另存 `design/references/box-photo-*-2026-12-20.jpg`；裁掉底部拍摄水印边缘并统一裁成 4:3，导出 1200×900 WebP，没有改主体颜色。
- 照片条目新增可选正文 `body`（长文）；`caption` 放短版说明，`placeholder` 仅在图片缺失/加载失败时显示。`/admin/content` 现在显示“盲盒的 12 条文字”，仍只能改文字字段、不能改图片路径/类型；旧 9 条和用户自定义歌曲/歌词未动。
- 盲盒一轮总数由 9 → 12，本地 `xlz-house:box` 进度结构不变；旧的 9 条顺序不变，新 3 条追加在末尾；`BOX_ITEM_IDS` 自动从 `boxItems` 推导。
