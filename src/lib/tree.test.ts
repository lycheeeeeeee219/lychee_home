import { describe, expect, it } from 'vitest'
import {
  TREE_FRUIT_POSITIONS,
  TREE_MAX_FRUITS,
  getTreeFruitPosition,
  getTreeStage,
  normalizeTreeWish,
  treeNickname,
  validateTreeNickname,
  validateTreeWish,
} from './tree'

describe('共同荔枝树规则', () => {
  it('有 29 个互不相同的固定槽位，位置不会超出树冠', () => {
    expect(TREE_MAX_FRUITS).toBe(29)
    expect(TREE_FRUIT_POSITIONS).toHaveLength(29)
    expect(new Set(TREE_FRUIT_POSITIONS.map((p) => `${p.xPercent.toFixed(2)},${p.yPercent.toFixed(2)}`)).size).toBe(29)
    expect(getTreeFruitPosition(1)).toMatchObject({ slot: 1, xPercent: 50, yPercent: 35 })
    for (const position of TREE_FRUIT_POSITIONS) {
      expect(position.xPercent).toBeGreaterThan(5)
      expect(position.xPercent).toBeLessThan(95)
      expect(position.yPercent).toBeGreaterThan(5)
      expect(position.yPercent).toBeLessThan(85)
    }
  })

  it('同一槽位永远得到同一个位置（刷新和数量变化不会挪动）', () => {
    expect(getTreeFruitPosition(7)).toEqual(getTreeFruitPosition(7))
    expect(getTreeFruitPosition(7)).not.toEqual(getTreeFruitPosition(8))
    expect(getTreeFruitPosition(0)).toEqual(getTreeFruitPosition(1))
    expect(getTreeFruitPosition(999)).toEqual(getTreeFruitPosition(29))
  })

  it('成长阶段由真实果子数决定', () => {
    expect([0, 1, 5, 13, 22, 29].map((n) => getTreeStage(n).key)).toEqual([
      'sprout',
      'sapling',
      'young',
      'lush',
      'glow',
      'glow',
    ])
    expect(getTreeStage(12).key).toBe('young')
    expect(getTreeStage(21).key).toBe('lush')
  })

  it('愿望和称呼按纯文本校验，留空称呼用“一位朋友”', () => {
    expect(treeNickname('  ')).toBe('一位朋友')
    expect(treeNickname(' 小满 ')).toBe('小满')
    expect(validateTreeNickname('a'.repeat(21))).not.toBeNull()
    expect(normalizeTreeWish('  希望看海\r\n  ')).toBe('希望看海')
    expect(validateTreeWish('   ')).not.toBeNull()
    expect(validateTreeWish('愿'.repeat(120))).toBeNull()
    expect(validateTreeWish('愿'.repeat(121))).not.toBeNull()
  })
})
