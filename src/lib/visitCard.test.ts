import { describe, expect, it } from 'vitest'
import { formatCardDate, wrapCardText } from './visitCard'

describe('来访纪念卡的本地文字', () => {
  it('日期使用本地年月日和星期，不含排名数字', () => {
    const text = formatCardDate(new Date(2026, 11, 19, 12))
    expect(text).toBe('2026年12月19日 星期六')
    expect(text).not.toMatch(/第\s*\d+\s*位/)
  })

  it('画布文字按测量宽度换行，并保留段落', () => {
    const fakeContext = {
      measureText: (value: string) => ({ width: Array.from(value).length * 10 }),
    } as unknown as CanvasRenderingContext2D
    expect(wrapCardText(fakeContext, '慢慢来\n也算在好好生活', 40)).toEqual([
      '慢慢来',
      '也算在好',
      '好生活',
    ])
  })
})
