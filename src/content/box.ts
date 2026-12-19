export type BoxItemType = 'text' | 'joke' | 'song' | 'photo' | 'voice'

interface BoxItemBase {
  id: string
  type: BoxItemType
  title: string
}

export interface TextBoxItem extends BoxItemBase {
  type: 'text'
  body: string
}

export interface JokeBoxItem extends BoxItemBase {
  type: 'joke'
  setup: string
  punchline: string
}

export interface SongBoxItem extends BoxItemBase {
  type: 'song'
  songTitle: string
  artist: string
  note: string
}

export interface PhotoBoxItem extends BoxItemBase {
  type: 'photo'
  /** 可以没有图片；这时用 placeholder 和文字说明接住。 */
  image?: {
    src: string
    alt: string
  }
  caption: string
  placeholder: string
}

export interface VoiceBoxItem extends BoxItemBase {
  type: 'voice'
  /** 阶段 3 只预留语音位，没有真实音频、没有播放器。 */
  transcript: string
  placeholder: string
}

export type BoxItem =
  | TextBoxItem
  | JokeBoxItem
  | SongBoxItem
  | PhotoBoxItem
  | VoiceBoxItem

/**
 * 阶段 3 的本地盲盒内容：示例，待小荔枝确认 / 替换；以后由阶段 7 的后台维护替换。
 * 歌曲只做文字推荐，语音只留占位，不提供假播放器或自动播放。
 */
export const boxItems: readonly BoxItem[] = [
  {
    id: 'rainy-window-note',
    type: 'text',
    title: '雨停之前的小纸条',
    body: '如果今天没来得及做成什么，就来这里坐一会儿。雨声不催你，小荔枝也不催。',
  },
  {
    id: 'lychee-shell-joke',
    type: 'joke',
    title: '一颗关于荔枝的冷笑话',
    setup: '小荔枝为什么总把壳留着？',
    punchline: '因为它说：“这是自带的小碗，装得下一点甜，也装得下一点碎碎念(好吧是很多碎碎念)。”',
  },
  {
    id: 'evening-walk-song',
    type: 'song',
    title: '爱要大声说出来',
    songTitle: '《我爱你》卢广仲',
    artist: '小荔枝的示例歌单',
    note: '我爱你,你！知不知道！！！',
  },
  {
    id: 'window-light-photo',
    type: 'photo',
    title: '窗边的一小格光',
    image: {
      src: '/images/box-window-light.svg',
      alt: '窗边的木桌上放着一杯热茶和一本书，蜂蜜色的光落在杯沿，旁边有一小盆绿植。',
    },
    caption: '下午的光落在杯沿，茶还温着。',
    placeholder: '这张照片还在准备，先记住窗边有一小格暖光。',
  },
  {
    id: 'not-yet-goodnight',
    type: 'voice',
    title: '小荔枝唱的歌(害羞)(五音不全版)',
    transcript: '晚安，今天辛苦了。慢慢来，不用急着把所有事都做完。',
    placeholder: '语音还在准备，先看看这句文字。等小荔枝真的录好了，再放出来给你听。',
  },
  {
    id: 'still-developing-photo',
    type: 'photo',
    title: '一张还在显影的照片',
    caption: '等它显影了，再给你看那一小格夏天。',
    placeholder: '这张照片还在准备，先留一个小小的空位。',
  },
  {
    id: 'permission-slip',
    type: 'text',
    title: '一张允许偷懒的小票',
    body: '今日可用一次：少做一件不紧急的事，把省下的时间拿来发呆。不用向谁报销。',
  },
  {
    id: 'why-smiling-joke',
    type: 'joke',
    title: '一颗有点甜的冷笑话',
    setup: '有人问小荔枝：“你为什么总在笑？”',
    punchline: '它说：“因为我的壳，刚好把不开心挡住了。”',
  },
  {
    id: 'no-rush-song',
    type: 'song',
    title: '一首不用很厉害也能听的歌',
    songTitle: '《跃》薛之谦',
    artist: '小荔枝的示例歌单',
    note: '我们的心愿是世界和平',
  },
]
