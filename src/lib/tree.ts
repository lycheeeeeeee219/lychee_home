import { isValidNickname, normalizeNickname } from './storage'

export const TREE_MAX_FRUITS = 29
export const TREE_WISH_MAX_LENGTH = 120
export const TREE_DEFAULT_NICKNAME = '一位朋友'

export interface TreeFruitRecord {
  id: string
  author_id: string
  nickname_snapshot: string
  wish: string
  slot: number
  is_visible: boolean
  hidden_by: string | null
  hidden_at: string | null
  created_at: string
  updated_at: string
}

export interface TreeStage {
  key: 'sprout' | 'sapling' | 'young' | 'lush' | 'glow'
  index: number
  minFruits: number
  label: string
  description: string
}

const treeStages: readonly TreeStage[] = [
  {
    key: 'sprout',
    index: 0,
    minFruits: 0,
    label: '刚醒来的小树苗',
    description: '树还很小，第一颗小荔枝会在这里发芽。',
  },
  {
    key: 'sapling',
    index: 1,
    minFruits: 1,
    label: '冒出了新芽',
    description: '有人留下第一份愿望，小树伸出了嫩叶。',
  },
  {
    key: 'young',
    index: 2,
    minFruits: 5,
    label: '长成了一棵小树',
    description: '叶子慢慢多起来，愿望也开始有了回声。',
  },
  {
    key: 'lush',
    index: 3,
    minFruits: 13,
    label: '枝叶舒展，开始成荫',
    description: '树下的阴凉变宽了，果实在枝头安静地挂着。',
  },
  {
    key: 'glow',
    index: 4,
    minFruits: 22,
    label: '挂满果子，夜里会发光',
    description: '很多愿望聚在一起，傍晚的小树会亮起暖光。',
  },
]

export const TREE_STAGES = treeStages

/** 新树图是成熟树：用围绕树根的整体缩放表现 5 个成长阶段，0 颗时最小且没有果子。
 *  固定槽位在这几档缩放后的可见叶片范围内；按钮 DOM 尺寸不随之缩小。 */
export const TREE_STAGE_SCALES = [0.72, 0.84, 0.95, 0.97, 1] as const

/** 小荔枝选定的一颗卡通荔枝图标：每个愿望只显示这一颗单果，不再使用多果簇。 */
export const TREE_FRUIT_SPRITE = '/images/tree/fruit-lychee-single.png'

export function getTreeStage(count: number): TreeStage {
  const safeCount = Number.isFinite(count) ? Math.max(0, Math.floor(count)) : 0
  let current = treeStages[0]
  for (const stage of treeStages) {
    if (safeCount >= stage.minFruits) current = stage
  }
  return current
}

export interface TreeFruitPosition {
  slot: number
  xPercent: number
  yPercent: number
}

/** 29 个数据库槽位对应的固定视觉位置（16:9 新树图百分比）。
 *  2026-12-20 按“满树太挤”的反馈用全树冠最远点采样重新均匀铺开；
 *  槽位 1 居中，1 / 5 / 13 颗的早期槽位在对应阶段缩放的可见树冠内，后续槽位逐步铺到外围；
 *  位置不随数量、刷新或排序变化。 */
export const TREE_FRUIT_POSITIONS: readonly TreeFruitPosition[] = [
  { slot: 1, xPercent: 50.0, yPercent: 38.0 },
  { slot: 2, xPercent: 48.0, yPercent: 29.0 },
  { slot: 3, xPercent: 55.0, yPercent: 47.0 },
  { slot: 4, xPercent: 63.5, yPercent: 37.0 },
  { slot: 5, xPercent: 42.0, yPercent: 48.0 },
  { slot: 6, xPercent: 36.0, yPercent: 34.0 },
  { slot: 7, xPercent: 57.0, yPercent: 23.0 },
  { slot: 8, xPercent: 65.0, yPercent: 50.0 },
  { slot: 9, xPercent: 41.0, yPercent: 22.0 },
  { slot: 10, xPercent: 29.0, yPercent: 45.0 },
  { slot: 11, xPercent: 26.0, yPercent: 35.5 },
  { slot: 12, xPercent: 49.0, yPercent: 17.0 },
  { slot: 13, xPercent: 48.0, yPercent: 60.0 },
  { slot: 14, xPercent: 75.0, yPercent: 47.0 },
  { slot: 15, xPercent: 73.0, yPercent: 25.0 },
  { slot: 16, xPercent: 33.0, yPercent: 58.0 },
  { slot: 17, xPercent: 25.0, yPercent: 24.0 },
  { slot: 18, xPercent: 80.0, yPercent: 39.0 },
  { slot: 19, xPercent: 70.0, yPercent: 58.0 },
  { slot: 20, xPercent: 36.0, yPercent: 14.0 },
  { slot: 21, xPercent: 24.0, yPercent: 54.0 },
  { slot: 22, xPercent: 18.0, yPercent: 46.0 },
  { slot: 23, xPercent: 49.0, yPercent: 13.0 },
  { slot: 24, xPercent: 43.0, yPercent: 68.0 },
  { slot: 25, xPercent: 80.0, yPercent: 55.0 },
  { slot: 26, xPercent: 58.0, yPercent: 69.0 },
  { slot: 27, xPercent: 73.0, yPercent: 67.0 },
  { slot: 28, xPercent: 34.0, yPercent: 71.0 },
  { slot: 29, xPercent: 21.0, yPercent: 65.0 },
]

/** 每次新增愿望只渲染这一颗单果图标；slot 只决定可复现的轻微旋转 / 缩放。 */
export function getTreeFruitSprite(slot: number): string {
  getTreeFruitPosition(slot)
  return TREE_FRUIT_SPRITE
}

export function getTreeFruitSpriteTransform(slot: number): { rotation: number; visualScale: number } {
  const safe = getTreeFruitPosition(slot).slot
  return {
    rotation: [-9, 6, -4, 11, 2, -7][safe % 6],
    visualScale: 0.94 + ((safe * 7) % 5) * 0.025,
  }
}

export function getTreeFruitPosition(slot: number): TreeFruitPosition {
  const safe = Number.isFinite(slot) ? Math.min(TREE_MAX_FRUITS, Math.max(1, Math.floor(slot))) : 1
  return TREE_FRUIT_POSITIONS[safe - 1]
}

export function treeNickname(raw: string): string {
  const normalized = normalizeNickname(raw)
  return normalized.length > 0 ? normalized : TREE_DEFAULT_NICKNAME
}

export function validateTreeNickname(raw: string): string | null {
  const normalized = normalizeNickname(raw)
  if (!isValidNickname(normalized)) return '请留下一个 1～20 字的称呼，或者用“一位朋友”。'
  return null
}

export function normalizeTreeWish(raw: string): string {
  return raw.replace(/\r\n/g, '\n').trim()
}

export function countTreeWishChars(raw: string): number {
  return Array.from(raw).length
}

export function validateTreeWish(raw: string): string | null {
  const wish = normalizeTreeWish(raw)
  const length = countTreeWishChars(wish)
  if (length === 0) return '小愿望还没写。写一句短短的就好。'
  if (length > TREE_WISH_MAX_LENGTH) {
    return `愿望最多 ${TREE_WISH_MAX_LENGTH} 字，现在有 ${length} 字。可以删短一点。`
  }
  return null
}
