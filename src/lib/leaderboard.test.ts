import { describe, expect, it } from 'vitest'
import {
  compareLeaderboardEntries,
  normalizeLeaderboardName,
  sortLeaderboardEntries,
  validateLeaderboardName,
} from './leaderboard'

describe('小屋榜的客户端规则', () => {
  it('昵称 1～16 字、去掉首尾空白并拒绝控制字符', () => {
    expect(normalizeLeaderboardName('  小满  ')).toBe('小满')
    expect(validateLeaderboardName('   ')).not.toBeNull()
    expect(validateLeaderboardName('a'.repeat(16))).toBeNull()
    expect(validateLeaderboardName('a'.repeat(17))).not.toBeNull()
    expect(validateLeaderboardName('小\n满')).not.toBeNull()
  })

  it('接荔枝按分数、连击、更早达到排序', () => {
    const rows = [
      { display_name: 'A', score: 10, max_combo: 4, moves: null, duration_ms: null, achieved_at: '2026-01-01T00:00:00Z' },
      { display_name: 'B', score: 12, max_combo: 2, moves: null, duration_ms: null, achieved_at: '2026-01-02T00:00:00Z' },
      { display_name: 'C', score: 12, max_combo: 5, moves: null, duration_ms: null, achieved_at: '2026-01-02T00:00:00Z' },
      { display_name: 'D', score: 12, max_combo: 5, moves: null, duration_ms: null, achieved_at: '2026-01-01T00:00:00Z' },
    ]
    expect(sortLeaderboardEntries(rows, 'catch').map((row) => row.display_name)).toEqual(['D', 'C', 'B', 'A'])
    expect(compareLeaderboardEntries(rows[1], rows[1], 'catch')).toBe(0)
  })

  it('记忆与灯阵按步数、用时、更早达到排序，并列同值保持稳定', () => {
    const rows = [
      { display_name: 'A', score: null, max_combo: null, moves: 9, duration_ms: 30000, achieved_at: '2026-01-02T00:00:00Z' },
      { display_name: 'B', score: null, max_combo: null, moves: 8, duration_ms: 50000, achieved_at: '2026-01-03T00:00:00Z' },
      { display_name: 'C', score: null, max_combo: null, moves: 8, duration_ms: 40000, achieved_at: '2026-01-03T00:00:00Z' },
      { display_name: 'D', score: null, max_combo: null, moves: 8, duration_ms: 40000, achieved_at: '2026-01-01T00:00:00Z' },
    ]
    for (const gameKey of ['memory', 'lanterns'] as const) {
      expect(sortLeaderboardEntries(rows, gameKey).map((row) => row.display_name)).toEqual(['D', 'C', 'B', 'A'])
    }
    const ties = [
      { display_name: 'first', score: null, max_combo: null, moves: 8, duration_ms: 40000, achieved_at: '2026-01-01T00:00:00Z' },
      { display_name: 'second', score: null, max_combo: null, moves: 8, duration_ms: 40000, achieved_at: '2026-01-01T00:00:00Z' },
    ]
    expect(sortLeaderboardEntries(ties, 'memory').map((row) => row.display_name)).toEqual(['first', 'second'])
  })
})
