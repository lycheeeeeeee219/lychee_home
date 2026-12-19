import { describe, expect, it } from 'vitest'
import { getDailyTopicIndex } from './chat'

describe('今日话题卡的轮换', () => {
  it('同一个本地日期内保持稳定，第二天轮到下一张', () => {
    const morning = new Date(2026, 6, 21, 0, 1)
    const night = new Date(2026, 6, 21, 23, 59)
    const nextDay = new Date(2026, 6, 22, 0, 1)

    expect(getDailyTopicIndex(morning, 3)).toBe(getDailyTopicIndex(night, 3))
    expect(getDailyTopicIndex(nextDay, 3)).toBe((getDailyTopicIndex(morning, 3) + 1) % 3)
  })

  it('跨月时也继续依次轮换，并始终落在有效范围内', () => {
    const lastDay = new Date(2026, 0, 31, 12)
    const firstDay = new Date(2026, 1, 1, 12)
    const index = getDailyTopicIndex(firstDay, 3)

    expect(index).toBe((getDailyTopicIndex(lastDay, 3) + 1) % 3)
    expect(index).toBeGreaterThanOrEqual(0)
    expect(index).toBeLessThan(3)
  })

  it('没有话题或数量无效时安全返回 0', () => {
    expect(getDailyTopicIndex(new Date(2026, 6, 21), 0)).toBe(0)
    expect(getDailyTopicIndex(new Date(2026, 6, 21), -2)).toBe(0)
  })
})
