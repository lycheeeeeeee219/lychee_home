import { isMoodId, type MoodId } from '../content/moods'
import { getRecentDateKeys, isValidDateKey } from './date'
import { getBrowserStorage } from './storage'

export const MOOD_STORAGE_KEY = 'xlz-house:mood'
export const MOOD_SCHEMA_VERSION = 1
export const MAX_STORED_MOOD_ENTRIES = 60

export interface MoodEntry {
  date: string
  mood: MoodId
}

export interface RecentMoodDay {
  date: string
  mood: MoodId | null
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

/** 去掉坏条目、同一天只留最后一条，并按日期升序保存，最多留最近 60 条。 */
export function normalizeMoodEntries(input: unknown): MoodEntry[] {
  if (!Array.isArray(input)) return []

  const byDate = new Map<string, MoodId>()
  for (const item of input) {
    if (
      isRecord(item) &&
      typeof item.date === 'string' &&
      isValidDateKey(item.date) &&
      isMoodId(item.mood)
    ) {
      byDate.set(item.date, item.mood)
    }
  }

  return Array.from(byDate, ([date, mood]) => ({ date, mood }))
    .sort((left, right) => left.date.localeCompare(right.date))
    .slice(-MAX_STORED_MOOD_ENTRIES)
}

export function readMoodEntries(
  storage: Storage | null = getBrowserStorage(),
): MoodEntry[] {
  if (!storage) return []

  try {
    const raw = storage.getItem(MOOD_STORAGE_KEY)
    if (!raw) return []
    const parsed: unknown = JSON.parse(raw)
    if (!isRecord(parsed) || parsed.version !== MOOD_SCHEMA_VERSION) {
      return []
    }
    return normalizeMoodEntries(parsed.entries)
  } catch {
    return []
  }
}

export function writeMoodEntries(
  entries: MoodEntry[],
  storage: Storage | null = getBrowserStorage(),
): boolean {
  if (!storage) return false

  try {
    storage.setItem(
      MOOD_STORAGE_KEY,
      JSON.stringify({
        version: MOOD_SCHEMA_VERSION,
        entries: normalizeMoodEntries(entries),
      }),
    )
    return true
  } catch {
    return false
  }
}

export function getMoodForDate(entries: MoodEntry[], date: string): MoodId | null {
  let found: MoodId | null = null
  for (const entry of entries) {
    if (entry.date === date) found = entry.mood
  }
  return found
}

/** 同一天再次选择只会替换当天记录，不会多记一天。 */
export function setMoodForDate(
  entries: MoodEntry[],
  date: string,
  mood: MoodId,
): MoodEntry[] {
  if (!isValidDateKey(date)) return normalizeMoodEntries(entries)
  return normalizeMoodEntries([...entries, { date, mood }])
}

export function getRecentMoodDays(
  entries: MoodEntry[],
  base: Date,
  count = 7,
): RecentMoodDay[] {
  const moodsByDate = new Map<string, MoodId>()
  for (const entry of normalizeMoodEntries(entries)) {
    moodsByDate.set(entry.date, entry.mood)
  }

  return getRecentDateKeys(base, count).map((date) => ({
    date,
    mood: moodsByDate.get(date) ?? null,
  }))
}

export function countRecordedDays(days: RecentMoodDay[]): number {
  return days.filter((day) => day.mood !== null).length
}
