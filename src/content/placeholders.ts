import { isBackendConfigured } from '../lib/backendConfig'

export type RoomTone = 'lychee' | 'leaf' | 'honey'

export interface PlaceholderPage {
  path: string
  title: string
  glyph: string
  tone: RoomTone
  blurb: string
}

export interface RoomGroup {
  id: string
  eyebrow: string
  title: string
  description: string
  rooms: PlaceholderPage[]
}

/** 不依赖后端就已开放的房间。 */
export const coreOpenRoomPaths = ['/mood', '/quiet', '/chat', '/quiz', '/box', '/games'] as const

/** 已实现前端与迁移、但要连上 Supabase 才真正开放的房间。 */
export const backendRoomPaths = [
  '/letters',
  '/topics',
  '/wall',
  '/postcards',
  '/tree',
  '/capsules',
  '/sounds',
  '/card',
] as const

/** 已经有真实路由和“待配置”页面、不再使用旧占位页的后端房间。 */
export const implementedBackendRoomPaths = [
  '/letters',
  '/topics',
  '/wall',
  '/postcards',
  '/tree',
  '/capsules',
  '/sounds',
  '/card',
] as const

/** 只有真实后端已配置、且阶段验收过的后端房间才开放；其余仍明确标注正在布置。 */
export const configuredOpenRoomPaths = [
  '/letters',
  '/topics',
  '/wall',
  '/postcards',
  '/tree',
  '/capsules',
  '/sounds',
  '/card',
] as const

export const openRoomPaths: readonly string[] = [
  ...coreOpenRoomPaths,
  ...(isBackendConfigured ? backendRoomPaths : []),
]

export function isRoomOpen(path: string): boolean {
  return (
    (coreOpenRoomPaths as readonly string[]).includes(path) ||
    (isBackendConfigured && (configuredOpenRoomPaths as readonly string[]).includes(path))
  )
}

export const roomGroups: RoomGroup[] = [
  {
    id: 'slow',
    eyebrow: '慢下来',
    title: '先不急着做什么',
    description: '坐一会儿，或者只是发发呆。',
    rooms: [
      {
        path: '/mood',
        title: '心情签到',
        glyph: '心',
        tone: 'lychee',
        blurb: '留下一小格今天的心情，不用解释太多。',
      },
      {
        path: '/quiet',
        title: '安静模式',
        glyph: '静',
        tone: 'leaf',
        blurb: '不想说话的时候，也可以只在这里待一会儿。',
      },
      {
        path: '/chat',
        title: '轻聊天',
        glyph: '聊',
        tone: 'honey',
        blurb: '几道轻轻的话题，选项都是预设的，不装成真人。',
      },
    ],
  },
  {
    id: 'play',
    eyebrow: '玩一小会儿',
    title: '不用动脑也可以',
    description: '有一点小题目，也有一点不知道会摸到什么的小惊喜。',
    rooms: [
      {
        path: '/quiz',
        title: '默契测验',
        glyph: '题',
        tone: 'leaf',
        blurb: '几道关于我的小问题，答错也没有红叉。',
      },
      {
        path: '/box',
        title: '随机盲盒',
        glyph: '盒',
        tone: 'lychee',
        blurb: '像接过一个纸袋，摸出一份不知道是什么的小惊喜。',
      },
      {
        path: '/games',
        title: '游戏角',
        glyph: '戏',
        tone: 'honey',
        blurb: '三个一两分钟的小游戏：接住小甜、翻开记忆、点亮萤火灯。',
      },
    ],
  },
  {
    id: 'leave',
    eyebrow: '留一样东西',
    title: '想说什么，就慢慢写',
    description: '可以只给小屋看，也可以等审核通过后，挂在大家都看得到的地方。',
    rooms: [
      {
        path: '/letters',
        title: '小荔枝信箱',
        glyph: '信',
        tone: 'lychee',
        blurb: '想认真说点什么的时候，可以把信留在这里。',
      },
      {
        path: '/topics',
        title: '今日话题',
        glyph: '话',
        tone: 'leaf',
        blurb: '每天换一个小话题，先看看大家怎么想，也可以写自己的。',
      },
      {
        path: '/wall',
        title: '夸夸/话题留言墙',
        glyph: '夸',
        tone: 'honey',
        blurb: '夸夸、开心事和轻轻吐槽，审核通过后才会挂出来。',
      },
      {
        path: '/postcards',
        title: '明信片墙',
        glyph: '片',
        tone: 'lychee',
        blurb: '选一张插画，从你所在的城市寄来一句问候。',
      },
      {
        path: '/tree',
        title: '共同荔枝树',
        glyph: '树',
        tone: 'leaf',
        blurb: '把一颗小愿望挂上树，看看它和大家一起长大。',
      },
      {
        path: '/capsules',
        title: '时空糖罐',
        glyph: '糖',
        tone: 'honey',
        blurb: '写一封给未来自己或小荔枝的信，等到选定的日子再打开。',
      },
    ],
  },
  {
    id: 'take',
    eyebrow: '带走一点',
    title: '听听，或者留个纪念',
    description: '都不着急，等它们准备好了再来。',
    rooms: [
      {
        path: '/sounds',
        title: '声音角落',
        glyph: '声',
        tone: 'leaf',
        blurb: '雨声、夜虫声或一段小声音，都由你自己决定要不要听。',
      },
      {
        path: '/card',
        title: '来访纪念卡',
        glyph: '卡',
        tone: 'lychee',
        blurb: '把今天的称呼、心情和日期，留成一张可以带走的卡片。',
      },
    ],
  },
]

export const aboutPlaceholder: PlaceholderPage = {
  path: '/about',
  title: '小屋说明与隐私',
  glyph: '屋',
  tone: 'leaf',
  blurb: '以后会在这里说明小屋收集什么、不收集什么，以及怎样删掉自己留下的内容。',
}

export const placeholderPages: PlaceholderPage[] = [
  ...roomGroups
    .flatMap((group) => group.rooms)
    .filter(
      (room) =>
        !isRoomOpen(room.path) &&
        !(implementedBackendRoomPaths as readonly string[]).includes(room.path),
    ),
  aboutPlaceholder,
]
