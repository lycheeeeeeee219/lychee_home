import { describe, expect, it } from 'vitest'
import { getGreetingPeriod } from './time'

function at(hour: number, minute = 0): Date {
  return new Date(2026, 6, 21, hour, minute, 0, 0)
}

describe('getGreetingPeriod', () => {
  it.each([
    [4, 59, 'night'],
    [5, 0, 'morning'],
    [10, 59, 'morning'],
    [11, 0, 'noon'],
    [16, 59, 'noon'],
    [17, 0, 'evening'],
    [18, 59, 'evening'],
    [19, 0, 'night'],
    [23, 59, 'night'],
    [0, 0, 'night'],
  ] as const)('在本地时间 %i:%i 返回 %s', (hour, minute, expected) => {
    expect(getGreetingPeriod(at(hour, minute))).toBe(expected)
  })

  it('不把分钟当作新的时段', () => {
    expect(getGreetingPeriod(at(6, 1))).toBe('morning')
    expect(getGreetingPeriod(at(13, 47))).toBe('noon')
    expect(getGreetingPeriod(at(17, 30))).toBe('evening')
  })
})
