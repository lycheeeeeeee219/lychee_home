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

/** 29 个数据库槽位对应的固定视觉位置（viewBox 480×520）。位置不随数量、刷新或排序变化。 */
export const TREE_FRUIT_POSITIONS: readonly TreeFruitPosition[] = (() => {
  const raw: Array<{ x: number; y: number }> = [{ x: 240, y: 182 }]
  const rings = [
    { count: 6, rx: 72, ry: 62, start: -90 },
    { count: 10, rx: 118, ry: 104, start: -72 },
    { count: 12, rx: 152, ry: 136, start: -75 },
  ]
  for (const ring of rings) {
    for (let index = 0; index < ring.count; index += 1) {
      const angle = ((ring.start + (index * 360) / ring.count) * Math.PI) / 180
      raw.push({
        x: 240 + ring.rx * Math.cos(angle),
        y: 188 + ring.ry * Math.sin(angle),
      })
    }
  }
  return raw.map((position, index) => ({
    slot: index + 1,
    xPercent: (position.x / 480) * 100,
    yPercent: (position.y / 520) * 100,
  }))
})()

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
