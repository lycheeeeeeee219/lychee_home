import type { GreetingPeriod } from '../lib/time'

export interface GreetingCopy {
  label: string
  line: string
}

export const greetingCopy: Record<GreetingPeriod, GreetingCopy> = {
  morning: {
    label: '早安',
    line: '又是新的一天啦，今天也要荔枝一点！先来坐一会儿吗，再去做别的事。',
  },
  noon: {
    label: '午安',
    line: '忙到这儿累不累呀，可以先歇一小会儿。屋里没有要紧事。',
  },
  evening: {
    label: '傍晚好',
    line: '天色慢下来，吃饭了吗。今天有发生了什么有趣的事吗，进屋随便坐坐呀。',
  },
  night: {
    label: '晚安',
    line: '亲爱的朋友，今天辛苦啦，要好好休息哦，无论多晚，小屋永远为你留一盏灯。',
  },
}
