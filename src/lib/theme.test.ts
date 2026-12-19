import { describe, expect, it } from 'vitest'
import {
  getThemeAtHour,
  getThemeLabel,
  isThemePreference,
  readThemePreference,
  resolveTheme,
  THEME_SCHEMA_VERSION,
  THEME_STORAGE_KEY,
  writeThemePreference,
} from './theme'

describe('小屋的光线', () => {
  it.each([
    [4, 'night'],
    [5, 'day'],
    [18, 'day'],
    [19, 'night'],
    [23, 'night'],
    [0, 'night'],
  ] as const)('本地时间 %i 点使用 %s', (hour, expected) => {
    expect(getThemeAtHour(hour)).toBe(expected)
  })

  it('自动模式按时间，手动模式优先于时间', () => {
    const night = new Date(2026, 6, 21, 20, 0)
    const day = new Date(2026, 6, 21, 9, 0)

    expect(resolveTheme('auto', night)).toBe('night')
    expect(resolveTheme('auto', day)).toBe('day')
    expect(resolveTheme('day', night)).toBe('day')
    expect(resolveTheme('night', day)).toBe('night')
    expect(getThemeLabel('night')).toBe('夏夜果园')
    expect(getThemeLabel('day')).toBe('奶油荔枝汽水')
  })

  it('主题偏好带版本保存；缺失、损坏或旧版本回到自动', () => {
    expect(readThemePreference(window.localStorage)).toBe('auto')
    expect(writeThemePreference('night', window.localStorage)).toBe(true)
    expect(readThemePreference(window.localStorage)).toBe('night')

    const stored = JSON.parse(
      window.localStorage.getItem(THEME_STORAGE_KEY) ?? '{}',
    ) as Record<string, unknown>
    expect(stored.version).toBe(THEME_SCHEMA_VERSION)

    window.localStorage.setItem(THEME_STORAGE_KEY, '{broken')
    expect(readThemePreference(window.localStorage)).toBe('auto')
    window.localStorage.setItem(
      THEME_STORAGE_KEY,
      JSON.stringify({ version: 0, preference: 'night' }),
    )
    expect(readThemePreference(window.localStorage)).toBe('auto')
    window.localStorage.setItem(
      THEME_STORAGE_KEY,
      JSON.stringify({ version: 1, preference: 'purple' }),
    )
    expect(readThemePreference(window.localStorage)).toBe('auto')
    expect(readThemePreference(null)).toBe('auto')
  })

  it('校验偏好值，并在无法写入时返回 false', () => {
    expect(isThemePreference('auto')).toBe(true)
    expect(isThemePreference('day')).toBe(true)
    expect(isThemePreference('night')).toBe(true)
    expect(isThemePreference('purple')).toBe(false)

    const storage = {
      get length() {
        return 0
      },
      clear() {},
      getItem() {
        return null
      },
      key() {
        return null
      },
      removeItem() {},
      setItem() {
        throw new Error('quota')
      },
    } satisfies Storage
    expect(writeThemePreference('night', storage)).toBe(false)
  })
})
