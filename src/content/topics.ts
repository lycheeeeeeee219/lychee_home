import { getLocalDateKey } from '../lib/date'

export interface DailyTopic {
  slug: string
  title: string
  intro: string
  answers: readonly string[]
}

/**
 * 今日话题的示例内容。每天按本机日期稳定轮换；改这里就可以换题。
 * 每题的预设回答保留 2～4 条；也可以让朋友写一小段自己的话。
 */
export const dailyTopics: readonly DailyTopic[] = [
  {
    slug: 'small-joy',
    title: '最近有哪一件小事，让你悄悄开心了一下？',
    intro: '不用是什么大事。一颗刚好的糖果、一阵刚好的风，都算。',
    answers: [
      '路过的小猫让我笑了一下',
      '今天晒到了很舒服的太阳',
      '吃到了惦记很久的东西',
      '把一件拖着的小事做完了',
    ],
  },
  {
    slug: 'slow-moment',
    title: '如果今天可以慢一点，你想把时间留给什么？',
    intro: '想象一下，时钟不那么着急的一天。',
    answers: ['给一杯茶和一本闲书', '什么都不做，发一会儿呆', '和在乎的人慢慢说会儿话'],
  },
  {
    slug: 'kind-words',
    title: '最近你听到过最温柔的一句话是什么？',
    intro: '也许是一句安慰，也许只是“慢慢来，我在”。',
    answers: ['“慢慢来，不着急。”', '“你今天已经很努力了。”', '“想吃点什么？我给你留了。”'],
  },
  {
    slug: 'today-praise',
    title: '今天想夸夸谁？不用是很厉害的事。',
    intro: '小小的一句肯定，也可以先把今天照亮一点。',
    answers: ['夸夸认真生活的自己', '夸夸给我让路的陌生人', '夸夸今天也没有放弃的朋友'],
  },
  {
    slug: 'small-energy',
    title: '此刻你最需要哪一种小能量？',
    intro: '如果可以从口袋里摸走一样，你会选？',
    answers: ['一个长长的抱抱', '一句“没关系”', '一段不被打扰的时间', '一瓶冰镇的荔枝汽水'],
  },
  {
    slug: 'week-scene',
    title: '如果把这周装进一只小盒子，你想留下哪一幕？',
    intro: '不一定是高光时刻，只要是你想再想起的画面。',
    answers: ['傍晚回家的那条路', '和朋友一起笑出声的时候', '一个人安静吃完的晚饭'],
  },
  {
    slug: 'unspoken-thanks',
    title: '有哪一句谢谢，你一直想说却还没找到机会？',
    intro: '先在这里轻轻放下，也可以等哪天再亲口告诉对方。',
    answers: ['谢谢一直听我说话的你', '谢谢那天的顺路帮忙', '谢谢认真喜欢我的你'],
  },
]

export const TOPIC_ANSWER_MARKER = '示例话题 · 待小荔枝替换'

function getDateSeed(dateKey: string): number {
  let seed = 7
  for (const char of dateKey) seed = (seed * 31 + char.charCodeAt(0)) % 1_000_000_007
  return seed
}

/** 同一个本地日期得到同一题；隔天换一题，不依赖刷新或随机数。 */
export function getDailyTopic(date: Date = new Date()): DailyTopic {
  const seed = getDateSeed(getLocalDateKey(date))
  return dailyTopics[seed % dailyTopics.length]
}

export function getTopicBySlug(slug: string): DailyTopic | undefined {
  return dailyTopics.find((topic) => topic.slug === slug)
}
