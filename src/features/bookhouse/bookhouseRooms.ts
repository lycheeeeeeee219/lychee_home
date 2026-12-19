export type BookhouseCornerPlacement = 'mood' | 'quiet' | 'chat' | 'quiz' | 'box'

export interface BookhouseCorner {
  path: string
  placement: BookhouseCornerPlacement
  left: number
  top: number
  width: number
  height: number
}

/**
 * 五个角落锚定在同一个 16:9 室内插画上，全部用百分比描述。
 * 坐标对应新的 16:9 桌面插画 `public/images/bookhouse-interior-2000.webp`：
 * 左窗软垫与心情罐、藤椅与热茶、地毯矮茶几、右侧书桌问答卡、右前藤编小推车。
 */
export const bookhouseCorners: readonly BookhouseCorner[] = [
  { path: '/mood', placement: 'mood', left: 20, top: 41, width: 18.5, height: 26.5 },
  { path: '/quiet', placement: 'quiet', left: 39, top: 44.5, width: 14.5, height: 23 },
  { path: '/chat', placement: 'chat', left: 32, top: 68.5, width: 25, height: 29 },
  { path: '/quiz', placement: 'quiz', left: 59.5, top: 48.5, width: 23, height: 21.5 },
  { path: '/box', placement: 'box', left: 58.5, top: 72, width: 15.5, height: 25 },
]

export const bookhouseCornerPaths: readonly string[] = bookhouseCorners.map(
  (corner) => corner.path,
)
