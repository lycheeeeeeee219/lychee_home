export const VISITOR_STORAGE_KEY = 'xlz-house:visitor'
export const VISITOR_SCHEMA_VERSION = 1
export const MAX_NICKNAME_LENGTH = 20

export interface VisitorMemory {
  nickname: string | null
  nicknameSkipped: boolean
}

interface PersistedVisitorMemory extends VisitorMemory {
  version: typeof VISITOR_SCHEMA_VERSION
}

export function emptyVisitorMemory(): VisitorMemory {
  return { nickname: null, nicknameSkipped: false }
}

export function getBrowserStorage(): Storage | null {
  if (typeof window === 'undefined') return null

  try {
    return window.localStorage
  } catch {
    return null
  }
}

/** 去掉首尾空白并把连续空白收成一个空格。 */
export function normalizeNickname(raw: string): string {
  return raw.trim().replace(/\s+/g, ' ')
}

export function isValidNickname(raw: string): boolean {
  const normalized = normalizeNickname(raw)
  return normalized.length > 0 && normalized.length <= MAX_NICKNAME_LENGTH
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

export function readVisitorMemory(
  storage: Storage | null = getBrowserStorage(),
): VisitorMemory {
  if (!storage) return emptyVisitorMemory()

  try {
    const raw = storage.getItem(VISITOR_STORAGE_KEY)
    if (!raw) return emptyVisitorMemory()

    const parsed: unknown = JSON.parse(raw)
    if (!isRecord(parsed) || parsed.version !== VISITOR_SCHEMA_VERSION) {
      return emptyVisitorMemory()
    }

    if (parsed.nickname !== undefined && parsed.nickname !== null) {
      if (typeof parsed.nickname !== 'string' || !isValidNickname(parsed.nickname)) {
        return emptyVisitorMemory()
      }
    }

    const nickname =
      typeof parsed.nickname === 'string' ? normalizeNickname(parsed.nickname) : null

    return {
      nickname,
      nicknameSkipped: parsed.nicknameSkipped === true && nickname === null,
    }
  } catch {
    return emptyVisitorMemory()
  }
}

export function writeVisitorMemory(
  memory: VisitorMemory,
  storage: Storage | null = getBrowserStorage(),
): boolean {
  if (!storage) return false

  const payload: PersistedVisitorMemory = {
    version: VISITOR_SCHEMA_VERSION,
    nickname: memory.nickname,
    nicknameSkipped: memory.nicknameSkipped,
  }

  try {
    storage.setItem(VISITOR_STORAGE_KEY, JSON.stringify(payload))
    return true
  } catch {
    return false
  }
}
