export const mascotMoods = ['calm', 'happy', 'sleepy', 'listening', 'shy', 'cheer'] as const

export type MascotMood = (typeof mascotMoods)[number]

export interface MascotReply {
  mood: MascotMood
  text: string
}

export const mascotPrompt = '点一下我，或者按 Enter 试试。'

/** 阶段 1 的固定回应；不联网，也不冒充小荔枝本人的即时消息。 */
export const mascotReplies: readonly MascotReply[] = [
  { mood: 'happy', text: '枝梗晃了晃，算是打过招呼喽(荔枝傲娇)。' },
  { mood: 'listening', text: '我在呢。想坐一会儿，还是四处看看？不管怎样你开心最重要' },
  { mood: 'shy', text: '哎呀你真讨厌！叶子有点痒。被你这么一点，它自己晃起来了。' },
  { mood: 'calm', text: '不着急。小屋还在慢慢布置，先在这里坐一会儿。' },
  { mood: 'cheer', text: '收到。今天不用表现得很厉害也可以，无论如何小荔枝相信你是最棒的！。' },
  { mood: 'sleepy', text: '有点困困的嘛？打个盹也可以。小屋不催你，要好好照顾自己呀。' },
]
