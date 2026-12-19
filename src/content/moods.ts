import type { MascotMood } from './mascot'

export const moodIds = ['energy', 'happy', 'calm', 'tired', 'quiet'] as const

export type MoodId = (typeof moodIds)[number]

export interface MoodDefinition {
  id: MoodId
  label: string
  subline: string
  response: string
  mascotMood: MascotMood
}

/** 阶段 2 的示例回应，语气保持轻，不替访客定义感受；可整体替换为小荔枝自己的话。 */
export const moods: readonly MoodDefinition[] = [
  {
    id: 'energy',
    label: '元气',
    subline: '有一点想动一动',
    response: '今天也要荔枝一点呀!!有力气的时候，就先往前挪一小步。累了也随时可以停,没关系的。',
    mascotMood: 'cheer',
  },
  {
    id: 'happy',
    label: '开心',
    subline: '嘴角想往上一点',
    response: '开心当然值得被记一下。不用解释为什么，也不用怕它太小，你开心就是最重要的哦。',
    mascotMood: 'happy',
  },
  {
    id: 'calm',
    label: '平静',
    subline: '像一杯放稳的水',
    response: '平静也很好。那我们今天就这样，安安稳稳地待一会儿。',
    mascotMood: 'calm',
  },
  {
    id: 'tired',
    label: '有点累',
    subline: '想把脚步放慢一点',
    response: '累了也没关系呀，不用先证明自己做了多少。先歇一小会儿吧好吗。',
    mascotMood: 'sleepy',
  },
  {
    id: 'quiet',
    label: '想静静',
    subline: '现在不太想说话',
    response: '不想说话也可以。那我们先在这里安静地待一会儿，准备好了再说。',
    mascotMood: 'shy',
  },
]

export const moodById = Object.fromEntries(
  moods.map((mood) => [mood.id, mood]),
) as Record<MoodId, MoodDefinition>

export function isMoodId(value: unknown): value is MoodId {
  return typeof value === 'string' && (moodIds as readonly string[]).includes(value)
}
