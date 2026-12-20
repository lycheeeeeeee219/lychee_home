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
  /** 可选的长文正文；短版仍放在 caption（图片下方的一句说明）。 */
  body?: string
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
  {
    id: 'sunset-lychee-photo',
    type: 'photo',
    title: '把晚霞存成一颗荔枝',
    image: {
      src: '/images/box/sunset-lychee.webp',
      alt: '暮色中的蓝色天空被一片粉红晚霞点亮，前景一棵大树的树梢向上伸展，像托住天边最后一点晚霞。',
    },
    body: '天还没有完全暗下来，蓝得发亮；晚霞却先把最柔软的一层粉红铺在了天边。树在风里仰着头，像替我们接住今天最后一点甜。辛苦啦，剩下的路，让晚风陪你慢慢走。',
    caption: '夏天把晚霞调成了荔枝色，树梢轻轻托住它，像替我们收好今天最后一点甜。',
    placeholder: '这张晚霞照片还在准备，先读读这段短句。',
  },
  {
    id: 'old-street-dusk-photo',
    type: 'photo',
    title: '回家的路，刚好接住晚霞',
    image: {
      src: '/images/box/old-street-dusk.webp',
      alt: '两排旧楼之间的老街黄昏，橙粉色的余光从屋檐之间的天空缝隙里透出来，街灯和窗户渐渐亮起。',
    },
    body: '黄昏在老街的屋檐之间，留了一条窄窄的橘色缝隙。路灯和招牌还没有完全醒，归家的人已经抬头看见了。原来最让人安心的风景，不是多壮阔的远方，而是走过千百遍的路，依然会为一片晚霞停下来。',
    caption: '暮色落进老街，屋檐把天空裁成一条温柔的河；亮起的窗都在说：慢点走，快到家了。',
    placeholder: '这条老街的照片还在准备，先读读这段短句。',
  },
  {
    id: 'cloud-pine-mountain-photo',
    type: 'photo',
    title: '山不说话，云替它温柔',
    image: {
      src: '/images/box/cloud-pine-mountain.webp',
      alt: '层叠的山峰和近处翠绿的松林，白云停在半山腰，远山在蓝白色的雾气里一层层铺开。',
    },
    body: '山不急着说话，云也不急着赶路。风从松针间穿过来，把人的心事吹得轻了一点；白云慢慢落在山肩上，像远道而来的老朋友，陪你安静地站一会儿。忽然觉得，慢一点也没关系。',
    caption: '山高路远，云却在半腰停下来等你。松风一吹，心就跟着宽了一点。',
    placeholder: '这张山与云的照片还在准备，先读读这段短句。',
  },
]
