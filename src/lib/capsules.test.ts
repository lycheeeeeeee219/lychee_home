import { describe, expect, it } from 'vitest'
import {
  formatCapsuleCountdown,
  formatShanghaiDateTime,
  getShanghaiDateTimeParts,
  isCapsuleUnlocked,
  shanghaiInputToUtcIso,
  splitCapsulesByServerTime,
  validateCapsuleBody,
  validateCapsuleShareNickname,
  validateUnlockIso,
  type TimeCapsuleRecord,
} from './capsules'

describe('时空糖罐时间与校验', () => {
  it('北京时间转 UTC：跨日也正确，并按北京时间显示', () => {
    expect(shanghaiInputToUtcIso('2027-01-01', '00:00')).toBe('2026-12-31T16:00:00.000Z')
    expect(shanghaiInputToUtcIso('2026-12-20', '20:00')).toBe('2026-12-20T12:00:00.000Z')
    expect(formatShanghaiDateTime('2026-12-31T16:00:00.000Z')).toBe('2027年1月1日 00:00（北京时间）')
    expect(getShanghaiDateTimeParts('2026-12-20T12:00:00.000Z')).toMatchObject({
      date: '2026-12-20',
      time: '20:00',
    })
  })

  it('非法日期、空时间、已经过去的解锁时间被拒绝', () => {
    expect(shanghaiInputToUtcIso('2026-02-31', '20:00')).toBeNull()
    expect(shanghaiInputToUtcIso('2026-12-20', '25:00')).toBeNull()
    expect(shanghaiInputToUtcIso('', '')).toBeNull()
    expect(validateUnlockIso('2026-12-20T12:00:00.000Z', Date.parse('2026-12-20T12:00:00.000Z'))).not.toBeNull()
    expect(validateUnlockIso('2026-12-20T12:00:01.000Z', Date.parse('2026-12-20T12:00:00.000Z'))).toBeNull()
    expect(validateUnlockIso('not-a-date', 0)).not.toBeNull()
  })

  it('是否解锁只看服务器传入的时间；改本地时钟不改变结果', () => {
    const unlock = '2026-12-31T16:00:00.000Z'
    expect(isCapsuleUnlocked(unlock, '2026-12-31T15:59:59.000Z')).toBe(false)
    expect(isCapsuleUnlocked(unlock, '2026-12-31T16:00:00.000Z')).toBe(true)
    expect(formatCapsuleCountdown(unlock, Date.parse('2026-12-30T12:00:00.000Z'))).toBe('还有 1 天 4 小时')
    expect(formatCapsuleCountdown(unlock, Date.parse('2026-12-31T15:59:30.000Z'))).toBe('还有 30 秒')
    expect(formatCapsuleCountdown(unlock, Date.parse('2027-01-01T00:00:00.000Z'))).toBe('已经到时间了')
  })

  it('按服务器时间分成未到时间 / 已解锁两组，并各自排序', () => {
    const base = {
      author_id: 'a',
      recipient: 'self' as const,
      body: 'x',
      shared_post_id: null,
      created_at: '2026-12-01T00:00:00.000Z',
      updated_at: '2026-12-01T00:00:00.000Z',
    }
    const records: TimeCapsuleRecord[] = [
      { ...base, id: 'late', unlock_at: '2027-01-10T00:00:00.000Z' },
      { ...base, id: 'early', unlock_at: '2026-12-20T00:00:00.000Z' },
      { ...base, id: 'soon', unlock_at: '2026-12-19T00:00:00.000Z' },
      { ...base, id: 'past', unlock_at: '2026-12-18T00:00:00.000Z' },
    ]
    const groups = splitCapsulesByServerTime(records, '2026-12-18T12:00:00.000Z')
    expect(groups.locked.map((r) => r.id)).toEqual(['soon', 'early', 'late'])
    expect(groups.unlocked.map((r) => r.id)).toEqual(['past'])
  })

  it('正文最多 800 字；分享昵称按 1～20 字校验', () => {
    expect(validateCapsuleBody('   ')).not.toBeNull()
    expect(validateCapsuleBody('信'.repeat(800))).toBeNull()
    expect(validateCapsuleBody('信'.repeat(801))).not.toBeNull()
    expect(validateCapsuleShareNickname('  ')).not.toBeNull()
    expect(validateCapsuleShareNickname('小满')).toBeNull()
    expect(validateCapsuleShareNickname('a'.repeat(21))).not.toBeNull()
  })
})
