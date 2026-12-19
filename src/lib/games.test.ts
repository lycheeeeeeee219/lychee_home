import { describe, expect, it } from 'vitest'
import { catchSpeedLevels, lanternDifficultyConfig } from '../content/games'
import {
  CATCH_DURATION_MS,
  CATCH_SPEED_KEY,
  catchComboMultiplier,
  catchFallSpeed,
  catchPoints,
  catchSpawnIntervalMs,
  createLanternPuzzle,
  createMemoryState,
  flipMemoryCard,
  GAME_BESTS_KEY,
  isBetterCatch,
  isBetterLantern,
  isBetterMemory,
  isLanternSolved,
  readGameBests,
  recordCatchBest,
  readCatchSpeed,
  resolveMemoryMismatch,
  toggleLantern,
  writeGameBests,
  emptyGameBests,
  countLitLanterns,
  writeCatchSpeed,
} from './games'

function seeded(seed: number) {
  let value = seed >>> 0
  return () => {
    value = (value * 1664525 + 1013904223) >>> 0
    return value / 4294967296
  }
}

describe('接住一篮小甜：计分、连击与节奏', () => {
  it('连击提高单颗得分，最高三倍；金色荔枝基础三分', () => {
    expect([1, 2, 3, 5, 6, 20].map(catchComboMultiplier)).toEqual([1, 1, 2, 2, 3, 3])
    expect(catchPoints('lychee', 1)).toBe(1)
    expect(catchPoints('lychee', 3)).toBe(2)
    expect(catchPoints('gold', 6)).toBe(9)
    expect(catchPoints('gold', 999)).toBe(9)
  })

  it('下落和生成随时间平缓加快，且由游戏时间决定（不依赖帧率）', () => {
    expect(catchSpawnIntervalMs(0)).toBeGreaterThan(catchSpawnIntervalMs(60_000))
    expect(catchFallSpeed(0)).toBeLessThan(catchFallSpeed(60_000))
    expect(catchSpawnIntervalMs(30_000)).toBe(catchSpawnIntervalMs(30_000))
    expect(catchFallSpeed(120_000)).toBe(catchFallSpeed(60_000))
  })

  it('五档倍率单调变快，同时作用于下落速度和出果间隔；一局仍是 60 秒', () => {
    expect(catchSpeedLevels.map((level) => level.name)).toEqual(['慢悠悠', '轻风', '正好', '轻快', '飞快'])
    expect(catchSpeedLevels.map((level) => level.multiplier)).toEqual([0.7, 1, 1.5, 1.75, 2.5])
    expect(catchSpeedLevels[2].key).toBe('speed3')
    expect(CATCH_DURATION_MS).toBe(60_000)
    for (const elapsed of [0, 30_000, 60_000]) {
      for (let index = 1; index < catchSpeedLevels.length; index += 1) {
        expect(catchFallSpeed(elapsed, catchSpeedLevels[index].multiplier)).toBeGreaterThan(
          catchFallSpeed(elapsed, catchSpeedLevels[index - 1].multiplier),
        )
        expect(catchSpawnIntervalMs(elapsed, catchSpeedLevels[index].multiplier)).toBeLessThan(
          catchSpawnIntervalMs(elapsed, catchSpeedLevels[index - 1].multiplier),
        )
      }
    }
    // 轻风 1.00× 是原始速度；第 3 档「正好」默认 1.50×，第 5 档「飞快」2.50×。
    expect(catchFallSpeed(30_000, 1)).toBe(185)
    expect(catchFallSpeed(30_000, 1.5)).toBeCloseTo(185 * 1.5)
    expect(catchFallSpeed(30_000, 2.5)).toBeCloseTo(185 * 2.5)
    expect(catchSpawnIntervalMs(30_000, 2.5)).toBe(Math.round(685 / 2.5))
  })

  it('本机最高分：分数优先、同分连击高优先，更差成绩不覆盖', () => {
    const old = { score: 30, maxCombo: 8, achievedAt: '2026-01-01T00:00:00.000Z' }
    expect(isBetterCatch({ ...old, score: 31 }, old)).toBe(true)
    expect(isBetterCatch({ ...old, score: 30, maxCombo: 9 }, old)).toBe(true)
    expect(isBetterCatch({ ...old, score: 30, maxCombo: 7 }, old)).toBe(false)
    const result = recordCatchBest({ ...emptyGameBests(), catch: { speed3: old } }, 'speed3', { ...old, score: 29 })
    expect(result.bests.catch.speed3).toEqual(old)
    expect(result.improved).toBe(false)
  })

  it('五档最佳分开保存和比较；低档高分不能冒充高档最佳', () => {
    const low = { score: 400, maxCombo: 30, achievedAt: '2026-01-01T00:00:00.000Z' }
    const high = { score: 120, maxCombo: 8, achievedAt: '2026-01-02T00:00:00.000Z' }
    const first = recordCatchBest(emptyGameBests(), 'speed1', low)
    const second = recordCatchBest(first.bests, 'speed5', high)
    expect(second.bests.catch.speed1).toEqual(low)
    expect(second.bests.catch.speed5).toEqual(high)
    expect(second.bests.catch.speed3).toBeUndefined()
    const worse = recordCatchBest(second.bests, 'speed5', { ...high, score: 119 })
    expect(worse.improved).toBe(false)
    expect(worse.bests.catch.speed5).toEqual(high)
  })
})

describe('翻翻记忆抽屉：洗牌、配对与锁定', () => {
  it('12 张牌组成 6 对且洗牌可注入随机源', () => {
    const state = createMemoryState(seeded(7))
    expect(state.cards).toHaveLength(12)
    expect(new Set(state.cards.map((card) => card.pairId)).size).toBe(6)
    for (let pairId = 0; pairId < 6; pairId += 1) {
      expect(state.cards.filter((card) => card.pairId === pairId)).toHaveLength(2)
    }
    expect(state.cards).toEqual(createMemoryState(seeded(7)).cards)
    expect(state.cards).not.toEqual(createMemoryState(seeded(8)).cards)
  })

  it('两张不匹配时步数 +1 并锁住第三张；翻回后可继续，配对全部完成即结束', () => {
    let state = createMemoryState(seeded(2))
    const first = state.cards[0]
    const second = state.cards.find((card) => card.pairId !== first.pairId)!
    state = flipMemoryCard(state, first.id)
    expect(state.openIds).toHaveLength(1)
    state = flipMemoryCard(state, second.id)
    expect(state.moves).toBe(1)
    expect(state.openIds).toHaveLength(2)
    const third = state.cards.find((card) => card.id !== first.id && card.id !== second.id)!
    expect(flipMemoryCard(state, third.id)).toBe(state)
    state = resolveMemoryMismatch(state)
    expect(state.openIds).toHaveLength(0)
    expect(state.cards.every((card) => !card.faceUp)).toBe(true)
    for (let pairId = 0; pairId < 6; pairId += 1) {
      const pair = state.cards.filter((card) => card.pairId === pairId)
      state = flipMemoryCard(state, pair[0].id)
      state = flipMemoryCard(state, pair[1].id)
    }
    expect(state.finished).toBe(true)
    expect(state.moves).toBe(7)
    const last = state.cards[0]
    expect(flipMemoryCard(state, last.id)).toBe(state)
  })

  it('本机最佳：步数少优先，同步数用时短优先', () => {
    const old = { moves: 10, durationMs: 30_000, achievedAt: '2026-01-01T00:00:00.000Z' }
    expect(isBetterMemory({ ...old, moves: 9 }, old)).toBe(true)
    expect(isBetterMemory({ ...old, durationMs: 29_000 }, old)).toBe(true)
    expect(isBetterMemory({ ...old, moves: 10, durationMs: 31_000 }, old)).toBe(false)
    expect(isBetterLantern({ moves: 5, durationMs: 1000, achievedAt: '2026-01-02T00:00:00Z' }, { moves: 5, durationMs: 1000, achievedAt: '2026-01-01T00:00:00Z' })).toBe(false)
  })
})

describe('点亮萤火灯：翻转、可解生成与最佳步数', () => {
  it('点一盏灯翻转自己和上下左右邻居，边界不会越界', () => {
    const start = Array.from({ length: 9 }, (_, index) => index === 4)
    const toggled = toggleLantern(start, 3, 4)
    expect(toggled.filter(Boolean)).toHaveLength(4)
    expect(toggled[1] && toggled[3] && toggled[5] && toggled[7]).toBe(true)
    expect(toggled[4]).toBe(false)
    expect(toggleLantern(start, 3, 0).filter(Boolean)).toHaveLength(4)
    expect(start[4]).toBe(true)
    expect(toggleLantern(start, 3, 99)).toEqual(start)
  })

  it('三档盘面都由可解序列生成，初始不全亮，用同序列可还原全亮', () => {
    lanternDifficultyConfig.forEach((level, index) => {
      const puzzle = createLanternPuzzle(level.key, seeded(100 + index))
      expect(puzzle.board).toHaveLength(level.size * level.size)
      expect(isLanternSolved(puzzle.board)).toBe(false)
      expect(countLitLanterns(puzzle.board)).toBeLessThan(level.size * level.size)
      let board = puzzle.board
      for (const move of puzzle.solutionMoves) board = toggleLantern(board, puzzle.size, move)
      expect(isLanternSolved(board)).toBe(true)
      expect(createLanternPuzzle(level.key, seeded(200 + index)).board).not.toEqual(puzzle.board)
    })
  })

  it('版本化本机记录读写、损坏降级、清空只动游戏键', () => {
    localStorage.clear()
    const bests = {
      ...emptyGameBests(),
      catch: { speed3: { score: 12, maxCombo: 3, achievedAt: '2026-01-01T00:00:00.000Z' } },
    }
    expect(writeGameBests(bests)).toBe(true)
    expect(readGameBests().catch).toEqual(bests.catch)
    localStorage.setItem(GAME_BESTS_KEY, '{oops')
    expect(readGameBests()).toEqual(emptyGameBests())
    localStorage.setItem('xlz-house:mood', 'keep-me')
    localStorage.removeItem(GAME_BESTS_KEY)
    expect(localStorage.getItem('xlz-house:mood')).toBe('keep-me')
  })

  it('旧版 v1 的 catch 单条最佳迁到 speed3，memory / lanterns 记录不丢', () => {
    localStorage.clear()
    const legacy = {
      version: 1,
      catch: { score: 33, maxCombo: 7, achievedAt: '2026-01-01T00:00:00.000Z' },
      memory: { moves: 9, durationMs: 23000, achievedAt: '2026-01-02T00:00:00.000Z' },
      lanterns: { '3x3': { moves: 4, durationMs: 8000, achievedAt: '2026-01-03T00:00:00.000Z' } },
    }
    localStorage.setItem(GAME_BESTS_KEY, JSON.stringify(legacy))
    const migrated = readGameBests()
    expect(migrated.version).toBe(2)
    expect(migrated.catch.speed3).toEqual(legacy.catch)
    expect(Object.keys(migrated.catch)).toEqual(['speed3'])
    expect(migrated.memory).toEqual(legacy.memory)
    expect(migrated.lanterns['3x3']).toEqual(legacy.lanterns['3x3'])
    // 迁移不仅发生在内存里，也写回版本 2；其他游戏的数据不丢。
    const persisted = JSON.parse(localStorage.getItem(GAME_BESTS_KEY) ?? 'null')
    expect(persisted.version).toBe(2)
    expect(persisted.catch.speed3.score).toBe(33)
    expect(persisted.memory.moves).toBe(9)
    expect(persisted.lanterns['3x3'].moves).toBe(4)
  })

  it('记住上次档位；档位记录损坏 / 不可用时回到第 3 档', () => {
    localStorage.clear()
    expect(readCatchSpeed()).toBe('speed3')
    expect(writeCatchSpeed('speed5')).toBe(true)
    expect(localStorage.getItem(CATCH_SPEED_KEY)).toBe('speed5')
    expect(readCatchSpeed()).toBe('speed5')
    localStorage.setItem(CATCH_SPEED_KEY, 'warp9')
    expect(readCatchSpeed()).toBe('speed3')
    localStorage.removeItem(CATCH_SPEED_KEY)
    localStorage.setItem(GAME_BESTS_KEY, JSON.stringify({ version: 2, catch: { speed1: { score: 'oops' } }, memory: null }))
    expect(readGameBests().catch).toEqual({})
  })
})
