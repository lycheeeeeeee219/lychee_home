import type { GameKey } from '../content/games'

export const LEADERBOARD_PAGE_SIZE = 20
export const LEADERBOARD_MAX_VISIBLE = 100

export interface LeaderboardEntry {
  rank: number
  display_name: string
  score: number | null
  max_combo: number | null
  moves: number | null
  duration_ms: number | null
  achieved_at: string
  is_self: boolean
}

export interface LeaderboardMe {
  rank: number | null
  display_name: string
  score: number | null
  max_combo: number | null
  moves: number | null
  duration_ms: number | null
  achieved_at: string
  hidden: boolean
}

export interface LeaderboardResponse {
  entries: LeaderboardEntry[]
  total: number
  me: LeaderboardMe | null
}

export function normalizeLeaderboardName(raw: string): string {
  return raw.trim()
}

/** 1～16 个字符，去首尾空白，拒绝控制字符和纯空白。 */
export function validateLeaderboardName(raw: string): string | null {
  const name = normalizeLeaderboardName(raw)
  if (name.length === 0) return '请写一个 1～16 字的昵称。'
  if (Array.from(name).length > 16) return '昵称最多 16 个字。'
  if (/[\u0000-\u001f\u007f]/.test(name)) return '昵称不能包含控制字符。'
  return null
}

export function compareLeaderboardEntries(
  left: Pick<LeaderboardEntry, 'score' | 'max_combo' | 'moves' | 'duration_ms' | 'achieved_at'>,
  right: Pick<LeaderboardEntry, 'score' | 'max_combo' | 'moves' | 'duration_ms' | 'achieved_at'>,
  gameKey: GameKey,
): number {
  if (gameKey === 'catch') {
    const scoreDiff = (right.score ?? -1) - (left.score ?? -1)
    if (scoreDiff !== 0) return scoreDiff
    const comboDiff = (right.max_combo ?? -1) - (left.max_combo ?? -1)
    if (comboDiff !== 0) return comboDiff
  } else {
    const movesDiff = (left.moves ?? Number.POSITIVE_INFINITY) - (right.moves ?? Number.POSITIVE_INFINITY)
    if (movesDiff !== 0) return movesDiff
    const durationDiff = (left.duration_ms ?? 0) - (right.duration_ms ?? 0)
    if (durationDiff !== 0) return durationDiff
  }
  const timeDiff = Date.parse(left.achieved_at) - Date.parse(right.achieved_at)
  return Number.isNaN(timeDiff) ? 0 : timeDiff
}

export function sortLeaderboardEntries<T extends Pick<LeaderboardEntry, 'score' | 'max_combo' | 'moves' | 'duration_ms' | 'achieved_at'>>(
  entries: readonly T[],
  gameKey: GameKey,
): T[] {
  return [...entries].sort((left, right) => compareLeaderboardEntries(left, right, gameKey))
}

export function formatLeaderboardMetric(
  entry: Pick<LeaderboardEntry, 'score' | 'max_combo' | 'moves' | 'duration_ms'>,
  gameKey: GameKey,
): string {
  if (gameKey === 'catch') return `${entry.score ?? 0} 分 · 最高连击 ${entry.max_combo ?? 0}`
  return `${entry.moves ?? 0} 步 · ${formatDuration(entry.duration_ms ?? 0)}`
}

export function formatDuration(durationMs: number): string {
  const totalSeconds = Math.max(0, Math.round(durationMs / 1000))
  const minutes = Math.floor(totalSeconds / 60)
  const seconds = totalSeconds % 60
  return minutes > 0 ? `${minutes} 分 ${String(seconds).padStart(2, '0')} 秒` : `${seconds} 秒`
}

export function parseLeaderboardResponse(value: unknown): LeaderboardResponse | null {
  if (typeof value !== 'object' || value === null) return null
  const record = value as Record<string, unknown>
  if (!Array.isArray(record.entries)) return null
  return {
    entries: record.entries as LeaderboardEntry[],
    total: typeof record.total === 'number' ? record.total : record.entries.length,
    me:
      typeof record.me === 'object' && record.me !== null
        ? (record.me as LeaderboardMe)
        : null,
  }
}
