import { boxItems, type BoxItem } from '../content/box'
import { getBrowserStorage } from './storage'

export const BOX_STORAGE_KEY = 'xlz-house:box'
export const BOX_SCHEMA_VERSION = 1
export const BOX_ITEM_IDS: readonly string[] = boxItems.map((item) => item.id)

export interface BoxProgress {
  round: number
  totalDraws: number
  /** 这一轮已经摸到过的条目；一轮内不重复。 */
  seenInRound: string[]
  /** 这台设备上累计摸到过的条目，重置一轮也不会清空。 */
  allTimeSeen: string[]
  /** 上一份摸到的条目，用来避免下一份紧接着重复。 */
  lastItemId: string | null
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function nonNegativeInteger(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isSafeInteger(value) && value >= 0
    ? value
    : fallback
}

function uniqueStrings(value: unknown, validIds: ReadonlySet<string>): string[] {
  if (!Array.isArray(value)) return []
  const result: string[] = []
  for (const id of value) {
    if (typeof id === 'string' && validIds.has(id) && !result.includes(id)) {
      result.push(id)
    }
  }
  return result
}

export function emptyBoxProgress(): BoxProgress {
  return {
    round: 1,
    totalDraws: 0,
    seenInRound: [],
    allTimeSeen: [],
    lastItemId: null,
  }
}

export function normalizeBoxProgress(
  input: unknown,
  validIds: readonly string[] = BOX_ITEM_IDS,
): BoxProgress {
  if (!isRecord(input)) return emptyBoxProgress()
  const valid = new Set(validIds)
  const seenInRound = uniqueStrings(input.seenInRound, valid)
  const allTimeSeen = uniqueStrings(
    [...(Array.isArray(input.allTimeSeen) ? input.allTimeSeen : []), ...seenInRound],
    valid,
  )

  return {
    round: Math.max(1, nonNegativeInteger(input.round, 1)),
    totalDraws: nonNegativeInteger(input.totalDraws, 0),
    seenInRound,
    allTimeSeen,
    lastItemId:
      typeof input.lastItemId === 'string' && valid.has(input.lastItemId)
        ? input.lastItemId
        : null,
  }
}

/**
 * 一轮内从未看过的条目里抽一份；候选多于一份时避开上一份，尽量不连续重复。
 * random 可注入，方便测试；真实页面使用 Math.random。
 */
export function pickBoxItem(
  items: readonly BoxItem[],
  seenIds: readonly string[],
  lastItemId: string | null = null,
  random: () => number = Math.random,
): BoxItem | null {
  if (items.length === 0) return null

  const seen = new Set(seenIds)
  let candidates = items.filter((item) => !seen.has(item.id))
  if (candidates.length === 0) return null

  if (candidates.length > 1 && lastItemId) {
    const withoutLast = candidates.filter((item) => item.id !== lastItemId)
    if (withoutLast.length > 0) candidates = withoutLast
  }

  const rawRandom = random()
  const safeRandom = Number.isFinite(rawRandom)
    ? Math.min(Math.max(rawRandom, 0), 0.999999999999)
    : 0
  return candidates[Math.floor(safeRandom * candidates.length)] ?? candidates[0]
}

export function applyBoxDraw(
  progress: BoxProgress,
  itemId: string,
  validIds: readonly string[] = BOX_ITEM_IDS,
): BoxProgress {
  const valid = new Set(validIds)
  if (!valid.has(itemId) || progress.seenInRound.includes(itemId)) return progress

  return {
    ...progress,
    totalDraws: progress.totalDraws + 1,
    seenInRound: [...progress.seenInRound, itemId],
    allTimeSeen: progress.allTimeSeen.includes(itemId)
      ? progress.allTimeSeen
      : [...progress.allTimeSeen, itemId],
    lastItemId: itemId,
  }
}

export function startNewBoxRound(progress: BoxProgress): BoxProgress {
  return {
    ...progress,
    round: progress.round + 1,
    seenInRound: [],
  }
}

export function isBoxRoundComplete(
  progress: BoxProgress,
  validIds: readonly string[] = BOX_ITEM_IDS,
): boolean {
  return (
    validIds.length > 0 &&
    validIds.every((itemId) => progress.seenInRound.includes(itemId))
  )
}

export function countBoxRoundSeen(
  progress: BoxProgress,
  validIds: readonly string[] = BOX_ITEM_IDS,
): number {
  return validIds.filter((itemId) => progress.seenInRound.includes(itemId)).length
}

export function readBoxProgress(
  storage: Storage | null = getBrowserStorage(),
): BoxProgress {
  if (!storage) return emptyBoxProgress()

  try {
    const raw = storage.getItem(BOX_STORAGE_KEY)
    if (!raw) return emptyBoxProgress()
    const parsed: unknown = JSON.parse(raw)
    if (!isRecord(parsed) || parsed.version !== BOX_SCHEMA_VERSION) {
      return emptyBoxProgress()
    }
    return normalizeBoxProgress(parsed)
  } catch {
    return emptyBoxProgress()
  }
}

export function writeBoxProgress(
  progress: BoxProgress,
  storage: Storage | null = getBrowserStorage(),
): boolean {
  if (!storage) return false

  try {
    const safeProgress = normalizeBoxProgress(progress)
    storage.setItem(
      BOX_STORAGE_KEY,
      JSON.stringify({
        version: BOX_SCHEMA_VERSION,
        ...safeProgress,
      }),
    )
    return true
  } catch {
    return false
  }
}
