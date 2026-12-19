import { describe, expect, it } from 'vitest'
import {
  formatDateKey,
  getDateKeyForOffset,
  getLocalDateKey,
  getLocalDayNumber,
  getRecentDateKeys,
  isValidDateKey,
  parseDateKey,
} from './date'

describe('本地日历日期', () => {
  it('用本地年月日生成带前导零的日期键', () => {
    expect(getLocalDateKey(new Date(2026, 0, 5, 0, 5))).toBe('2026-01-05')
    expect(formatDateKey(2026, 11, 9)).toBe('2026-11-09')
  })

  it('加减天数能跨月、跨年和经过闰日', () => {
    expect(getDateKeyForOffset(new Date(2026, 0, 1, 0, 30), -1)).toBe('2025-12-31')
    expect(getDateKeyForOffset(new Date(2024, 2, 1, 8), -1)).toBe('2024-02-29')
    expect(getDateKeyForOffset(new Date(2025, 11, 31, 23, 59), 1)).toBe('2026-01-01')
  })

  it('最近七天按从早到晚排列，并包括今天', () => {
    expect(getRecentDateKeys(new Date(2026, 2, 2, 23, 59), 7)).toEqual([
      '2026-02-24',
      '2026-02-25',
      '2026-02-26',
      '2026-02-27',
      '2026-02-28',
      '2026-03-01',
      '2026-03-02',
    ])
    expect(getRecentDateKeys(new Date(2026, 2, 2), 0)).toEqual([])
  })

  it('跨月时本地日历日序号仍然连续', () => {
    const endOfMonth = getLocalDayNumber(new Date(2026, 1, 28, 12))
    const firstOfMarch = getLocalDayNumber(new Date(2026, 2, 1, 12))
    const leapDay = getLocalDayNumber(new Date(2024, 1, 29, 12))
    const afterLeapDay = getLocalDayNumber(new Date(2024, 2, 1, 12))

    expect(firstOfMarch - endOfMonth).toBe(1)
    expect(afterLeapDay - leapDay).toBe(1)
  })

  it('解析日期键并拒绝不存在的日期', () => {
    expect(parseDateKey('2026-07-21')).toEqual({ year: 2026, month: 7, day: 21 })
    expect(isValidDateKey('2024-02-29')).toBe(true)
    expect(isValidDateKey('2025-02-29')).toBe(false)
    expect(isValidDateKey('2026-02-30')).toBe(false)
    expect(isValidDateKey('2026-2-3')).toBe(false)
    expect(isValidDateKey('not-a-date')).toBe(false)
  })
})
