import { getBrowserStorage } from './storage'

export const SOUND_PREFS_KEY = 'xlz-house:sound-prefs'
export const SOUND_PREFS_VERSION = 1
export const DEFAULT_SOUND_VOLUME = 0.55

export interface SoundPreferences {
  version: 1
  volume: number
  muted: boolean
}

export function clampSoundVolume(value: number): number {
  if (!Number.isFinite(value)) return DEFAULT_SOUND_VOLUME
  return Math.min(1, Math.max(0, Math.round(value * 100) / 100))
}

export function defaultSoundPreferences(): SoundPreferences {
  return { version: 1, volume: DEFAULT_SOUND_VOLUME, muted: false }
}

export function readSoundPreferences(storage: Storage | null = getBrowserStorage()): SoundPreferences {
  if (!storage) return defaultSoundPreferences()
  try {
    const raw = storage.getItem(SOUND_PREFS_KEY)
    if (!raw) return defaultSoundPreferences()
    const parsed: unknown = JSON.parse(raw)
    if (typeof parsed !== 'object' || parsed === null) return defaultSoundPreferences()
    const record = parsed as Record<string, unknown>
    if (record.version !== SOUND_PREFS_VERSION) return defaultSoundPreferences()
    return {
      version: 1,
      volume: typeof record.volume === 'number' ? clampSoundVolume(record.volume) : DEFAULT_SOUND_VOLUME,
      muted: record.muted === true,
    }
  } catch {
    return defaultSoundPreferences()
  }
}

export function writeSoundPreferences(
  preferences: { volume: number; muted: boolean },
  storage: Storage | null = getBrowserStorage(),
): void {
  if (!storage) return
  try {
    storage.setItem(
      SOUND_PREFS_KEY,
      JSON.stringify({
        version: 1,
        volume: clampSoundVolume(preferences.volume),
        muted: preferences.muted === true,
      }),
    )
  } catch {
    // 本地存储不可用时不阻塞听声音；只是这次偏好不会被记住。
  }
}
