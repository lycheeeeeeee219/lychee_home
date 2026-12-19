import { describe, expect, it } from 'vitest'
import {
  SOUND_PREFS_KEY,
  clampSoundVolume,
  defaultSoundPreferences,
  readSoundPreferences,
  writeSoundPreferences,
} from './sound'

describe('声音角落的本地偏好', () => {
  it('音量限制在 0～1，默认不静音、默认不播放', () => {
    expect(clampSoundVolume(-1)).toBe(0)
    expect(clampSoundVolume(2)).toBe(1)
    expect(clampSoundVolume(Number.NaN)).toBe(0.55)
    expect(defaultSoundPreferences()).toEqual({ version: 1, volume: 0.55, muted: false })
  })

  it('静音和音量能写入并读回；损坏数据回到默认值', () => {
    localStorage.clear()
    writeSoundPreferences({ volume: 0.3, muted: true })
    expect(readSoundPreferences()).toEqual({ version: 1, volume: 0.3, muted: true })
    localStorage.setItem(SOUND_PREFS_KEY, '{not json')
    expect(readSoundPreferences()).toEqual(defaultSoundPreferences())
    localStorage.clear()
  })
})
