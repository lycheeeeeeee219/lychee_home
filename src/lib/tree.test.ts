import { describe, expect, it } from 'vitest'
import {
  TREE_FRUIT_POSITIONS,
  TREE_MAX_FRUITS,
  TREE_STAGE_SCALES,
  getTreeFruitSprite,
  getTreeFruitSpriteTransform,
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
    expect(getTreeFruitPosition(1)).toMatchObject({ slot: 1, xPercent: 50, yPercent: 38 })
    for (const position of TREE_FRUIT_POSITIONS) {
      expect(position.xPercent).toBeGreaterThan(5)
      expect(position.xPercent).toBeLessThan(95)
      expect(position.yPercent).toBeGreaterThan(5)
      expect(position.yPercent).toBeLessThan(85)
    }
    // 29 颗要铺开在整片树冠，而不是只挤在中间；但也不贴画面边缘。
    expect(Math.min(...TREE_FRUIT_POSITIONS.map((p) => p.xPercent))).toBeLessThan(20)
    expect(Math.max(...TREE_FRUIT_POSITIONS.map((p) => p.xPercent))).toBeGreaterThan(79)
    expect(Math.min(...TREE_FRUIT_POSITIONS.map((p) => p.yPercent))).toBeGreaterThan(10)
    expect(Math.min(...TREE_FRUIT_POSITIONS.map((p) => p.yPercent))).toBeLessThan(16)
    expect(Math.max(...TREE_FRUIT_POSITIONS.map((p) => p.yPercent))).toBeGreaterThan(68)
  })

  it('五个成长阶段只缩放插画（围绕树根），最小阶段也有稳定的大小顺序', () => {
    expect([0, 1, 5, 13, 22].map((count) => TREE_STAGE_SCALES[getTreeStage(count).index])).toEqual([
      0.72,
      0.84,
      0.95,
      0.97,
      1,
    ])
  })

  it('同一槽位永远得到同一个位置（刷新和数量变化不会挪动）', () => {
    expect(getTreeFruitPosition(7)).toEqual(getTreeFruitPosition(7))
    expect(getTreeFruitPosition(7)).not.toEqual(getTreeFruitPosition(8))
    expect(getTreeFruitPosition(0)).toEqual(getTreeFruitPosition(1))
    expect(getTreeFruitPosition(999)).toEqual(getTreeFruitPosition(29))
  })

  it('每个愿望只显示用户选定的那一颗单果；同一 slot 的轻微旋转/缩放永远可复现', () => {
    for (let slot = 1; slot <= 29; slot += 1) {
      expect(getTreeFruitSprite(slot)).toBe('/images/tree/fruit-lychee-single.png')
    }
    expect(getTreeFruitSpriteTransform(7)).toEqual(getTreeFruitSpriteTransform(7))
    expect(getTreeFruitSpriteTransform(7)).not.toEqual(getTreeFruitSpriteTransform(8))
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
