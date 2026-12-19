import { getBrowserStorage } from './storage'

export type Theme = 'day' | 'night'
export type ThemePreference = 'auto' | 'day' | 'night'

export const THEME_STORAGE_KEY = 'xlz-house:theme'
export const THEME_SCHEMA_VERSION = 1
export const THEME_PREFERENCES: readonly ThemePreference[] = ['auto', 'day', 'night']

const THEME_LABELS: Record<Theme, string> = {
  day: '奶油荔枝汽水',
  night: '夏夜果园',
}

export function isThemePreference(value: unknown): value is ThemePreference {
  return value === 'auto' || value === 'day' || value === 'night'
}

/** 本地 19:00～次日 04:59 是夏夜果园，其余时间是白天。 */
export function getThemeAtHour(hour: number): Theme {
  return hour >= 19 || hour < 5 ? 'night' : 'day'
}

export function getTimeTheme(date: Date): Theme {
  return getThemeAtHour(date.getHours())
}

export function resolveTheme(preference: ThemePreference, date: Date): Theme {
  return preference === 'auto' ? getTimeTheme(date) : preference
}

export function getThemeLabel(theme: Theme): string {
  return THEME_LABELS[theme]
}

interface PersistedThemePreference {
  version: typeof THEME_SCHEMA_VERSION
  preference: ThemePreference
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

export function readThemePreference(
  storage: Storage | null = getBrowserStorage(),
): ThemePreference {
  if (!storage) return 'auto'

  try {
    const raw = storage.getItem(THEME_STORAGE_KEY)
    if (!raw) return 'auto'
    const parsed: unknown = JSON.parse(raw)
    if (
      !isRecord(parsed) ||
      parsed.version !== THEME_SCHEMA_VERSION ||
      !isThemePreference(parsed.preference)
    ) {
      return 'auto'
    }
    return parsed.preference
  } catch {
    return 'auto'
  }
}

export function writeThemePreference(
  preference: ThemePreference,
  storage: Storage | null = getBrowserStorage(),
): boolean {
  if (!storage) return false

  try {
    const payload: PersistedThemePreference = {
      version: THEME_SCHEMA_VERSION,
      preference,
    }
    storage.setItem(THEME_STORAGE_KEY, JSON.stringify(payload))
    return true
  } catch {
    return false
  }
}
