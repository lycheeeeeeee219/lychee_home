export type BookhouseCornerPlacement =
  | 'capsules'
  | 'mood'
  | 'letters'
  | 'quiet'
  | 'tree'
  | 'topics'
  | 'sounds'
  | 'wall'
  | 'postcards'
  | 'card'
  | 'games'
  | 'box'

export interface BookhouseCorner {
  path: string
  placement: BookhouseCornerPlacement
  left: number
  top: number
  width: number
  height: number
}

/**
 * 12 个开放房间在 16:9 新内景上的实际热点，全部用百分比描述。
 * 以 2026-12-20 小荔枝给的功能—角落表格为起点，并按新图实际家具位置略内收留出边距；
 * 每个矩形完整落在对应家具/区域上，与相邻热点不重叠、不贴舞台画面边缘。
 * 对应新图 public/images/bookhouse-interior-12-2000.webp（2000×1125）。
 */
export const bookhouseCorners: readonly BookhouseCorner[] = [
  { path: '/capsules', placement: 'capsules', left: 9.5, top: 8.5, width: 21, height: 15 },
  { path: '/mood', placement: 'mood', left: 11.5, top: 29.5, width: 14, height: 27 },
  { path: '/letters', placement: 'letters', left: 2.5, top: 30.5, width: 8, height: 26 },
  { path: '/quiet', placement: 'quiet', left: 29.5, top: 35.5, width: 12, height: 28 },
  { path: '/tree', placement: 'tree', left: 43.5, top: 14.5, width: 12, height: 53 },
  { path: '/topics', placement: 'topics', left: 57.5, top: 42.5, width: 8, height: 23 },
  { path: '/sounds', placement: 'sounds', left: 66.5, top: 40.5, width: 12, height: 23 },
  { path: '/wall', placement: 'wall', left: 62.5, top: 9.5, width: 20, height: 20 },
  { path: '/postcards', placement: 'postcards', left: 85, top: 25.5, width: 12.5, height: 35 },
  { path: '/card', placement: 'card', left: 7.5, top: 70.5, width: 19, height: 22 },
  { path: '/games', placement: 'games', left: 30.5, top: 69.5, width: 17, height: 23 },
  { path: '/box', placement: 'box', left: 51.5, top: 71.5, width: 15, height: 21 },
]

export const bookhouseCornerPaths: readonly string[] = bookhouseCorners.map(
  (corner) => corner.path,
)
