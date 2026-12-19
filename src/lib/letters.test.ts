import { describe, expect, it } from 'vitest'
import {
  countLetterChars,
  formatLetterDate,
  LETTER_MAX_LENGTH,
  letterStatusLabel,
  normalizeLetterBody,
  normalizeLetterNickname,
  sortRepliesByTime,
  validateLetterInput,
  validateReplyInput,
} from './letters'

describe('小荔枝信箱的纯文本校验', () => {
  it('保留换行、去掉首尾空白；字数按真实字符算', () => {
    expect(normalizeLetterBody('  第一行\r\n第二行  ')).toBe('第一行\n第二行')
    expect(countLetterChars('一颗🍒')).toBe(3)
    expect(normalizeLetterNickname('   ')).toBe('一位朋友')
    expect(normalizeLetterNickname(' 小 满 ')).toBe('小 满')
  })

  it('正文 1～500 字、心情标签合法、称呼 1～20 字；失败时给可读提示', () => {
    expect(validateLetterInput({ body: '   ', moodTag: 'calm', nickname: '小满' })).toContain(
      '信里还没写字',
    )
    expect(validateLetterInput({ body: '好', moodTag: 'unknown', nickname: '小满' })).toContain(
      '心情标签',
    )
    expect(validateLetterInput({ body: '好', moodTag: 'calm', nickname: '' })).toContain(
      '1～20 字',
    )
    expect(validateLetterInput({ body: '好', moodTag: 'calm', nickname: '一'.repeat(21) })).toContain(
      '1～20 字',
    )
    expect(
      validateLetterInput({ body: '一'.repeat(LETTER_MAX_LENGTH + 1), moodTag: 'calm', nickname: '小满' }),
    ).toContain(`最多 ${LETTER_MAX_LENGTH} 字`)
    expect(validateLetterInput({ body: '一'.repeat(LETTER_MAX_LENGTH), moodTag: 'calm', nickname: '小满' })).toBeNull()
    expect(validateLetterInput({ body: '写一点点也可以。', moodTag: 'tired', nickname: '一位朋友' })).toBeNull()
  })

  it('回信 1～1000 字；空白会被拒绝', () => {
    expect(validateReplyInput('  ')).toContain('还没写字')
    expect(validateReplyInput('一'.repeat(1001))).toContain('1000')
    expect(validateReplyInput('收到啦。')).toBeNull()
  })

  it('状态名称、北京时间和回信排序可预测', () => {
    expect(letterStatusLabel('new')).toBe('等待小荔枝看到')
    expect(letterStatusLabel('handled')).toBe('小荔枝已经看过')
    expect(formatLetterDate('2026-12-19T02:30:00.000Z')).toContain('12月19日')
    expect(formatLetterDate('not-a-date')).toBe('')

    const replies = [
      { id: 'b', letter_id: 'l', admin_id: null, body: '后', created_at: '2026-12-19T03:00:00Z' },
      { id: 'a', letter_id: 'l', admin_id: null, body: '先', created_at: '2026-12-19T02:00:00Z' },
    ]
    expect(sortRepliesByTime(replies).map((reply) => reply.id)).toEqual(['a', 'b'])
  })
})
