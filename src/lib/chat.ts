import { getLocalDayNumber } from './date'

/** 同一个本地日历日拿到同一个话题，第二天顺着轮到下一张。 */
export function getDailyTopicIndex(date: Date, topicCount: number): number {
  if (!Number.isInteger(topicCount) || topicCount <= 0) return 0
  const day = getLocalDayNumber(date)
  return ((day % topicCount) + topicCount) % topicCount
}
