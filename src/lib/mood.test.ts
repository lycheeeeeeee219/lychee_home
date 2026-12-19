import { describe, expect, it } from 'vitest'
import { getDateKeyForOffset } from './date'
import {
  countRecordedDays,
  getMoodForDate,
  getRecentMoodDays,
  MAX_STORED_MOOD_ENTRIES,
  MOOD_SCHEMA_VERSION,
  MOOD_STORAGE_KEY,
  normalizeMoodEntries,
  readMoodEntries,
  setMoodForDate,
  writeMoodEntries,
  type MoodEntry,
} from './mood'

function failingStorage(method: 'getItem' | 'setItem'): Storage {
  return {
    get length() {
      return 0
    },
    clear() {},
    getItem() {
      if (method === 'getItem') throw new Error('storage unavailable')
      return null
    },
    key() {
      return null
    },
    removeItem() {},
    setItem() {
      if (method === 'setItem') throw new Error('storage unavailable')
    },
  }
}

describe('心情本地记录', () => {
  it('坏条目和重复日期会被清理，并按日期排序、只留最近 60 条', () => {
    const base = new Date(2026, 0, 1, 12)
    const many = Array.from({ length: 65 }, (_, index) => ({
      date: getDateKeyForOffset(base, index),
      mood: 'calm' as const,
    }))
    const mixed = normalizeMoodEntries([
      ...many,
      { date: many[0].date, mood: 'happy' },
      { date: '2026-02-30', mood: 'calm' },
      { date: '2026-01-02', mood: 'not-a-mood' },
      { date: 123, mood: 'calm' },
      null,
    ])

    expect(mixed).toHaveLength(MAX_STORED_MOOD_ENTRIES)
    expect(mixed[0].date).toBe(many[5].date)
    expect(mixed[mixed.length - 1].date).toBe(many[64].date)
    expect(mixed.some((entry) => entry.mood === 'happy')).toBe(false)
  })

  it('写入后能读回，并保存版本号', () => {
    const entries: MoodEntry[] = [{ date: '2026-07-21', mood: 'quiet' }]

    expect(writeMoodEntries(entries, window.localStorage)).toBe(true)
    expect(readMoodEntries(window.localStorage)).toEqual(entries)

    const stored = JSON.parse(
      window.localStorage.getItem(MOOD_STORAGE_KEY) ?? '{}',
    ) as Record<string, unknown>
    expect(stored.version).toBe(MOOD_SCHEMA_VERSION)
  })

  it('没有记录、损坏 JSON、旧版本和读取异常都回退为空列表', () => {
    expect(readMoodEntries(window.localStorage)).toEqual([])
    expect(readMoodEntries(null)).toEqual([])

    window.localStorage.setItem(MOOD_STORAGE_KEY, '{broken')
    expect(readMoodEntries(window.localStorage)).toEqual([])

    window.localStorage.setItem(
      MOOD_STORAGE_KEY,
      JSON.stringify({ version: 0, entries: [{ date: '2026-07-21', mood: 'calm' }] }),
    )
    expect(readMoodEntries(window.localStorage)).toEqual([])

    expect(readMoodEntries(failingStorage('getItem'))).toEqual([])
  })

  it('写不进去时诚实返回 false，不把失败当作保存成功', () => {
    expect(
      writeMoodEntries([{ date: '2026-07-21', mood: 'calm' }], failingStorage('setItem')),
    ).toBe(false)
  })

  it('同一天再选只替换当天，不会多记一天', () => {
    const before: MoodEntry[] = [
      { date: '2026-07-20', mood: 'calm' },
      { date: '2026-07-21', mood: 'happy' },
    ]
    const after = setMoodForDate(before, '2026-07-21', 'tired')

    expect(after).toEqual([
      { date: '2026-07-20', mood: 'calm' },
      { date: '2026-07-21', mood: 'tired' },
    ])
    expect(getMoodForDate(after, '2026-07-21')).toBe('tired')
    expect(getMoodForDate(after, '2026-07-19')).toBeNull()
  })

  it('最近七天把没有记录的日期补成空位', () => {
    const base = new Date(2026, 6, 21, 10)
    const days = getRecentMoodDays(
      [
        { date: '2026-07-16', mood: 'energy' },
        { date: '2026-07-20', mood: 'happy' },
        { date: '2026-07-21', mood: 'calm' },
      ],
      base,
      7,
    )

    expect(days).toHaveLength(7)
    expect(days[0]).toEqual({ date: '2026-07-15', mood: null })
    expect(days[1]).toEqual({ date: '2026-07-16', mood: 'energy' })
    expect(days[5]).toEqual({ date: '2026-07-20', mood: 'happy' })
    expect(days[6]).toEqual({ date: '2026-07-21', mood: 'calm' })
    expect(countRecordedDays(days)).toBe(3)
  })
})
