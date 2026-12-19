export type GameKey = 'catch' | 'memory' | 'lanterns'
export type LanternDifficulty = '3x3' | '4x4' | '5x5'
export type GameDifficulty = 'standard' | LanternDifficulty

export interface GameConfig {
  key: GameKey
  title: string
  subtitle: string
  tagline: string
  minutes: string
  glyph: string
  tone: 'lychee' | 'leaf' | 'honey'
}

export const gameConfigs: readonly GameConfig[] = [
  {
    key: 'catch',
    title: '接住一篮小甜',
    subtitle: '傍晚的树上掉下荔枝，你提着篮子正好在树下。',
    tagline: '移动篮子，在六十秒里接住更多荔枝和金色荔枝。',
    minutes: '约 1 分钟一局',
    glyph: '接',
    tone: 'lychee',
  },
  {
    key: 'memory',
    title: '翻翻记忆抽屉',
    subtitle: '十二张背面朝上的小卡片里，藏着六对小插画。',
    tagline: '一次翻两张，找到同一幅图；步数越少越好。',
    minutes: '约 1～2 分钟一局',
    glyph: '记',
    tone: 'leaf',
  },
  {
    key: 'lanterns',
    title: '点亮萤火灯',
    subtitle: '夏夜花园的灯还灭着几盏，点一盏会惊动它和身边的灯。',
    tagline: '翻转自己与上下左右相邻的灯，把整片灯阵全部点亮。',
    minutes: '约 1～2 分钟一局',
    glyph: '灯',
    tone: 'honey',
  },
]

export interface GameBoardConfig {
  id: string
  gameKey: GameKey
  difficulty: GameDifficulty
  label: string
  shortLabel: string
  metricLabel: string
  metricHint: string
}

export const gameBoards: readonly GameBoardConfig[] = [
  {
    id: 'catch:standard',
    gameKey: 'catch',
    difficulty: 'standard',
    label: '接住一篮小甜',
    shortLabel: '接荔枝',
    metricLabel: '分数',
    metricHint: '分数高在前；同分看最高连击；仍相同看更早达到',
  },
  {
    id: 'memory:standard',
    gameKey: 'memory',
    difficulty: 'standard',
    label: '翻翻记忆抽屉',
    shortLabel: '翻记忆',
    metricLabel: '步数 / 用时',
    metricHint: '步数少在前；同步数用时短在前；仍相同看更早达到',
  },
  {
    id: 'lanterns:3x3',
    gameKey: 'lanterns',
    difficulty: '3x3',
    label: '点亮萤火灯 · 庭院 3×3',
    shortLabel: '庭院 3×3',
    metricLabel: '步数 / 用时',
    metricHint: '步数少在前；同步数用时短在前；仍相同看更早达到',
  },
  {
    id: 'lanterns:4x4',
    gameKey: 'lanterns',
    difficulty: '4x4',
    label: '点亮萤火灯 · 长廊 4×4',
    shortLabel: '长廊 4×4',
    metricLabel: '步数 / 用时',
    metricHint: '步数少在前；同步数用时短在前；仍相同看更早达到',
  },
  {
    id: 'lanterns:5x5',
    gameKey: 'lanterns',
    difficulty: '5x5',
    label: '点亮萤火灯 · 整座果园 5×5',
    shortLabel: '果园 5×5',
    metricLabel: '步数 / 用时',
    metricHint: '步数少在前；同步数用时短在前；仍相同看更早达到',
  },
]

export const lanternDifficultyConfig: ReadonlyArray<{
  key: LanternDifficulty
  size: 3 | 4 | 5
  label: string
  place: string
  shuffleMoves: number
}> = [
  { key: '3x3', size: 3, label: '庭院 3×3', place: '庭院', shuffleMoves: 6 },
  { key: '4x4', size: 4, label: '长廊 4×4', place: '长廊', shuffleMoves: 10 },
  { key: '5x5', size: 5, label: '果园 5×5', place: '整座果园', shuffleMoves: 15 },
]

export function getGameConfig(key: GameKey): GameConfig {
  return gameConfigs.find((game) => game.key === key) ?? gameConfigs[0]
}

export function isGameKey(value: unknown): value is GameKey {
  return value === 'catch' || value === 'memory' || value === 'lanterns'
}

export function isGameBoard(gameKey: string, difficulty: string): boolean {
  return gameBoards.some((board) => board.gameKey === gameKey && board.difficulty === difficulty)
}

export function getGameBoard(gameKey: string, difficulty: string): GameBoardConfig | null {
  return gameBoards.find((board) => board.gameKey === gameKey && board.difficulty === difficulty) ?? null
}

export function getBoardId(gameKey: string, difficulty: string): string {
  return `${gameKey}:${difficulty}`
}

export function getLanternConfig(difficulty: string) {
  return lanternDifficultyConfig.find((level) => level.key === difficulty) ?? lanternDifficultyConfig[0]
}
