import { getBrowserStorage } from './storage'
import {
  DEFAULT_CATCH_DIFFICULTY,
  catchSpeedLevels,
  getLanternConfig,
  type CatchDifficulty,
  type LanternDifficulty,
} from '../content/games'

export const GAME_BESTS_KEY = 'xlz-house:game-bests'
export const GAME_BESTS_VERSION = 2
export const CATCH_SPEED_KEY = 'xlz-house:catch-speed'
export const CATCH_DURATION_MS = 60_000

export interface CatchBest {
  score: number
  maxCombo: number
  achievedAt: string
}

export interface MemoryBest {
  moves: number
  durationMs: number
  achievedAt: string
}

export interface LanternBest {
  moves: number
  durationMs: number
  achievedAt: string
}

export interface GameBests {
  version: 2
  catch: Partial<Record<CatchDifficulty, CatchBest>>
  memory: MemoryBest | null
  lanterns: Partial<Record<LanternDifficulty, LanternBest>>
}

export function emptyGameBests(): GameBests {
  return { version: 2, catch: {}, memory: null, lanterns: {} }
}

function isTimeString(value: unknown): value is string {
  return typeof value === 'string' && value.length > 0 && !Number.isNaN(Date.parse(value))
}

function isCount(value: unknown, min: number, max: number): value is number {
  return typeof value === 'number' && Number.isFinite(value) && Number.isInteger(value) && value >= min && value <= max
}

function readCatch(value: unknown): CatchBest | null {
  if (typeof value !== 'object' || value === null) return null
  const row = value as Record<string, unknown>
  return isCount(row.score, 0, 5000) && isCount(row.maxCombo, 0, 5000) && isTimeString(row.achievedAt)
    ? { score: row.score, maxCombo: row.maxCombo, achievedAt: row.achievedAt }
    : null
}

function readMemory(value: unknown): MemoryBest | null {
  if (typeof value !== 'object' || value === null) return null
  const row = value as Record<string, unknown>
  return isCount(row.moves, 6, 200) && isCount(row.durationMs, 0, 86_400_000) && isTimeString(row.achievedAt)
    ? { moves: row.moves, durationMs: row.durationMs, achievedAt: row.achievedAt }
    : null
}

function readLantern(value: unknown): LanternBest | null {
  if (typeof value !== 'object' || value === null) return null
  const row = value as Record<string, unknown>
  return isCount(row.moves, 1, 500) && isCount(row.durationMs, 0, 86_400_000) && isTimeString(row.achievedAt)
    ? { moves: row.moves, durationMs: row.durationMs, achievedAt: row.achievedAt }
    : null
}

export function readGameBests(storage: Storage | null = getBrowserStorage()): GameBests {
  if (!storage) return emptyGameBests()
  try {
    const raw = storage.getItem(GAME_BESTS_KEY)
    if (!raw) return emptyGameBests()
    const parsed: unknown = JSON.parse(raw)
    if (typeof parsed !== 'object' || parsed === null) return emptyGameBests()
    const record = parsed as Record<string, unknown>
    const lanterns: Partial<Record<LanternDifficulty, LanternBest>> = {}
    const rawLanterns = record.lanterns
    if (typeof rawLanterns === 'object' && rawLanterns !== null) {
      for (const key of ['3x3', '4x4', '5x5'] as LanternDifficulty[]) {
        const best = readLantern((rawLanterns as Record<string, unknown>)[key])
        if (best) lanterns[key] = best
      }
    }
    const memory = readMemory(record.memory)
    if (record.version === 1) {
      // 旧版只有一条 catch 最佳记录：它来自原始（1.00×）速度，迁到第 3 档；其他游戏原样保留。
      const legacyCatch = readCatch(record.catch)
      const migrated: GameBests = {
        version: 2,
        catch: legacyCatch ? { speed3: legacyCatch } : {},
        memory,
        lanterns,
      }
      try {
        storage.setItem(GAME_BESTS_KEY, JSON.stringify(migrated))
      } catch {
        // 存储写入失败也不影响本次读取到迁移后的内存数据。
      }
      return migrated
    }
    if (record.version !== GAME_BESTS_VERSION) return emptyGameBests()
    const catchBests: Partial<Record<CatchDifficulty, CatchBest>> = {}
    const rawCatch = record.catch
    if (typeof rawCatch === 'object' && rawCatch !== null) {
      for (const speed of catchSpeedLevels) {
        const best = readCatch((rawCatch as Record<string, unknown>)[speed.key])
        if (best) catchBests[speed.key] = best
      }
    }
    return { version: 2, catch: catchBests, memory, lanterns }
  } catch {
    return emptyGameBests()
  }
}

export function writeGameBests(bests: GameBests, storage: Storage | null = getBrowserStorage()): boolean {
  if (!storage) return false
  try {
    storage.setItem(GAME_BESTS_KEY, JSON.stringify(bests))
    return true
  } catch {
    return false
  }
}

export function clearGameBests(storage: Storage | null = getBrowserStorage()): void {
  if (!storage) return
  try {
    storage.removeItem(GAME_BESTS_KEY)
  } catch {
    // 本机存储不可用时不需要崩溃。
  }
}

export function isBetterCatch(candidate: CatchBest, current: CatchBest | null): boolean {
  if (!current) return true
  if (candidate.score !== current.score) return candidate.score > current.score
  return candidate.maxCombo > current.maxCombo
}

export function isBetterMemory(candidate: MemoryBest, current: MemoryBest | null): boolean {
  if (!current) return true
  if (candidate.moves !== current.moves) return candidate.moves < current.moves
  return candidate.durationMs < current.durationMs
}

export function isBetterLantern(candidate: LanternBest, current: LanternBest | null): boolean {
  if (!current) return true
  if (candidate.moves !== current.moves) return candidate.moves < current.moves
  return candidate.durationMs < current.durationMs
}

export function recordCatchBest(
  bests: GameBests,
  difficulty: CatchDifficulty,
  candidate: CatchBest,
): { bests: GameBests; improved: boolean } {
  if (!isBetterCatch(candidate, bests.catch[difficulty] ?? null)) return { bests, improved: false }
  return {
    bests: { ...bests, catch: { ...bests.catch, [difficulty]: candidate } },
    improved: true,
  }
}

export function recordMemoryBest(bests: GameBests, candidate: MemoryBest): { bests: GameBests; improved: boolean } {
  if (!isBetterMemory(candidate, bests.memory)) return { bests, improved: false }
  return { bests: { ...bests, memory: candidate }, improved: true }
}

export function recordLanternBest(
  bests: GameBests,
  difficulty: LanternDifficulty,
  candidate: LanternBest,
): { bests: GameBests; improved: boolean } {
  if (!isBetterLantern(candidate, bests.lanterns[difficulty] ?? null)) return { bests, improved: false }
  return {
    bests: { ...bests, lanterns: { ...bests.lanterns, [difficulty]: candidate } },
    improved: true,
  }
}

export function catchComboMultiplier(comboAfterCatch: number): number {
  if (comboAfterCatch >= 6) return 3
  if (comboAfterCatch >= 3) return 2
  return 1
}

export function catchPoints(kind: 'lychee' | 'gold', comboAfterCatch: number): number {
  return (kind === 'gold' ? 3 : 1) * catchComboMultiplier(comboAfterCatch)
}

function safeSpeedMultiplier(multiplier: number): number {
  return Number.isFinite(multiplier) && multiplier > 0 ? multiplier : 1
}

export function catchSpawnIntervalMs(elapsedMs: number, speedMultiplier = 1): number {
  const progress = Math.min(1, Math.max(0, elapsedMs / CATCH_DURATION_MS))
  return Math.round((900 - 430 * progress) / safeSpeedMultiplier(speedMultiplier))
}

export function catchFallSpeed(elapsedMs: number, speedMultiplier = 1): number {
  const progress = Math.min(1, Math.max(0, elapsedMs / CATCH_DURATION_MS))
  return (130 + 110 * progress) * safeSpeedMultiplier(speedMultiplier)
}

export function readCatchSpeed(storage: Storage | null = getBrowserStorage()): CatchDifficulty {
  if (!storage) return DEFAULT_CATCH_DIFFICULTY
  try {
    const stored = storage.getItem(CATCH_SPEED_KEY)
    return catchSpeedLevels.some((level) => level.key === stored)
      ? (stored as CatchDifficulty)
      : DEFAULT_CATCH_DIFFICULTY
  } catch {
    return DEFAULT_CATCH_DIFFICULTY
  }
}

export function writeCatchSpeed(
  difficulty: CatchDifficulty,
  storage: Storage | null = getBrowserStorage(),
): boolean {
  if (!storage || !catchSpeedLevels.some((level) => level.key === difficulty)) return false
  try {
    storage.setItem(CATCH_SPEED_KEY, difficulty)
    return true
  } catch {
    return false
  }
}

export const MEMORY_PAIRS = [
  { key: 'lychee', label: '荔枝' },
  { key: 'teapot', label: '茶壶' },
  { key: 'book', label: '摊开的书' },
  { key: 'lamp', label: '台灯' },
  { key: 'cat', label: '小猫' },
  { key: 'postcard', label: '明信片' },
] as const

export type MemorySymbolKey = (typeof MEMORY_PAIRS)[number]['key']

export interface MemoryCard {
  id: string
  pairId: number
  symbol: MemorySymbolKey
  label: string
  faceUp: boolean
  matched: boolean
}

export interface MemoryState {
  cards: MemoryCard[]
  openIds: string[]
  moves: number
  finished: boolean
}

export function shuffleWithRandom<T>(items: readonly T[], random: () => number = Math.random): T[] {
  const shuffled = [...items]
  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const raw = random()
    const safe = Number.isFinite(raw) ? Math.min(Math.max(raw, 0), 0.9999999) : 0
    const swapIndex = Math.floor(safe * (index + 1))
    ;[shuffled[index], shuffled[swapIndex]] = [shuffled[swapIndex], shuffled[index]]
  }
  return shuffled
}

export function createMemoryState(random: () => number = Math.random): MemoryState {
  const cards: MemoryCard[] = MEMORY_PAIRS.flatMap((pair, pairId) => [
    { id: `${pairId}-a`, pairId, symbol: pair.key, label: pair.label, faceUp: false, matched: false },
    { id: `${pairId}-b`, pairId, symbol: pair.key, label: pair.label, faceUp: false, matched: false },
  ])
  return { cards: shuffleWithRandom(cards, random), openIds: [], moves: 0, finished: false }
}

/** 同时只允许两张正面；比较期间第三次点击会原样返回（锁住）。 */
export function flipMemoryCard(state: MemoryState, cardId: string): MemoryState {
  if (state.finished || state.openIds.length >= 2) return state
  const target = state.cards.find((card) => card.id === cardId)
  if (!target || target.faceUp || target.matched) return state
  const cards = state.cards.map((card) =>
    card.id === cardId ? { ...card, faceUp: true } : card,
  )
  const openIds = [...state.openIds, cardId]
  if (openIds.length < 2) return { ...state, cards, openIds }
  const [first, second] = openIds.map((id) => cards.find((card) => card.id === id)!)
  const moves = state.moves + 1
  if (first.pairId === second.pairId) {
    const matchedCards = cards.map((card) =>
      card.id === first.id || card.id === second.id ? { ...card, matched: true } : card,
    )
    return {
      cards: matchedCards,
      openIds: [],
      moves,
      finished: matchedCards.every((card) => card.matched),
    }
  }
  return { ...state, cards, openIds, moves }
}

export function resolveMemoryMismatch(state: MemoryState): MemoryState {
  if (state.openIds.length !== 2) return state
  const open = new Set(state.openIds)
  return {
    ...state,
    cards: state.cards.map((card) =>
      open.has(card.id) && !card.matched ? { ...card, faceUp: false } : card,
    ),
    openIds: [],
  }
}

export function toggleLantern(board: readonly boolean[], size: number, index: number): boolean[] {
  const next = [...board]
  if (!Number.isInteger(index) || index < 0 || index >= size * size) return next
  const row = Math.floor(index / size)
  const col = index % size
  for (const [dr, dc] of [[0, 0], [-1, 0], [1, 0], [0, -1], [0, 1]] as const) {
    const r = row + dr
    const c = col + dc
    if (r >= 0 && r < size && c >= 0 && c < size) next[r * size + c] = !next[r * size + c]
  }
  return next
}

export function countLitLanterns(board: readonly boolean[]): number {
  return board.filter(Boolean).length
}

export function isLanternSolved(board: readonly boolean[]): boolean {
  return board.length > 0 && board.every(Boolean)
}

/** 从全亮往回随机点若干步：任何这样的盘面一定有解，且生成后保证不是已经完成。 */
export function createLanternPuzzle(
  difficulty: LanternDifficulty,
  random: () => number = Math.random,
): { size: number; board: boolean[]; solutionMoves: number[] } {
  const config = getLanternConfig(difficulty)
  const cells = config.size * config.size
  let board = Array.from({ length: cells }, () => true)
  const solutionMoves: number[] = []
  const pick = () => {
    const raw = random()
    const safe = Number.isFinite(raw) ? Math.min(Math.max(raw, 0), 0.9999999) : 0
    const index = Math.floor(safe * cells)
    solutionMoves.push(index)
    return index
  }
  for (let step = 0; step < config.shuffleMoves; step += 1) {
    board = toggleLantern(board, config.size, pick())
  }
  if (isLanternSolved(board)) {
    board = toggleLantern(board, config.size, pick())
  }
  return { size: config.size, board, solutionMoves }
}
