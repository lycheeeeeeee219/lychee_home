export type GreetingPeriod = 'morning' | 'noon' | 'evening' | 'night'

/**
 * 按设备本地时间判断问候时段，区间均为左闭右开。
 * 05:00–10:59 早安，11:00–16:59 午安，17:00–18:59 傍晚好，其余为晚安。
 */
export function getGreetingPeriod(date: Date): GreetingPeriod {
  const hour = date.getHours()

  if (hour >= 5 && hour < 11) return 'morning'
  if (hour >= 11 && hour < 17) return 'noon'
  if (hour >= 17 && hour < 19) return 'evening'
  return 'night'
}
