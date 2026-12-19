import {
  MAX_QUIZ_SCORE,
  quizQuestions,
  quizTiers,
  type QuizTier,
  type QuizTierId,
} from '../content/quiz'
import { getBrowserStorage } from './storage'

export const QUIZ_STORAGE_KEY = 'xlz-house:quiz'
export const QUIZ_SCHEMA_VERSION = 1

export interface QuizProgress {
  attempts: number
  bestScore: number
  unlockedTierIds: QuizTierId[]
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function isQuizTierId(value: unknown): value is QuizTierId {
  return typeof value === 'string' && quizTiers.some((tier) => tier.id === value)
}

function clampScore(score: number): number {
  if (!Number.isFinite(score)) return 0
  return Math.min(MAX_QUIZ_SCORE, Math.max(0, Math.trunc(score)))
}

export function emptyQuizProgress(): QuizProgress {
  return { attempts: 0, bestScore: 0, unlockedTierIds: [] }
}

export function calculateQuizScore(answers: Readonly<Record<string, string>>): number {
  let total = 0
  for (const question of quizQuestions) {
    const selected = question.options.find((option) => option.id === answers[question.id])
    if (selected) total += selected.points
  }
  return total
}

/** 档位按 minScore 从高到低排列；第一个达到门槛的就是本轮结果。 */
export function getQuizTier(score: number): QuizTier {
  const safeScore = clampScore(score)
  return (
    quizTiers.find((tier) => safeScore >= tier.minScore) ??
    quizTiers[quizTiers.length - 1]
  )
}

export function recordQuizAttempt(progress: QuizProgress, score: number): QuizProgress {
  const safeScore = clampScore(score)
  const tier = getQuizTier(safeScore)
  const unlockedTierIds = [...progress.unlockedTierIds]
  if (!unlockedTierIds.includes(tier.id)) unlockedTierIds.push(tier.id)

  return {
    attempts: progress.attempts + 1,
    bestScore: Math.max(progress.bestScore, safeScore),
    unlockedTierIds,
  }
}

export function normalizeQuizProgress(input: unknown): QuizProgress {
  if (!isRecord(input)) return emptyQuizProgress()

  const attempts =
    typeof input.attempts === 'number' &&
    Number.isSafeInteger(input.attempts) &&
    input.attempts >= 0
      ? input.attempts
      : 0
  if (attempts === 0) return emptyQuizProgress()

  const bestScore =
    typeof input.bestScore === 'number' && Number.isFinite(input.bestScore)
      ? clampScore(input.bestScore)
      : 0

  const unlockedTierIds: QuizTierId[] = []
  if (Array.isArray(input.unlockedTierIds)) {
    for (const id of input.unlockedTierIds) {
      if (isQuizTierId(id) && !unlockedTierIds.includes(id)) unlockedTierIds.push(id)
    }
  }
  // 若之前只坏了解锁列表，至少让最高分对应的档位不丢。
  const bestTier = getQuizTier(bestScore)
  if (!unlockedTierIds.includes(bestTier.id)) unlockedTierIds.push(bestTier.id)

  return { attempts, bestScore, unlockedTierIds }
}

export function readQuizProgress(
  storage: Storage | null = getBrowserStorage(),
): QuizProgress {
  if (!storage) return emptyQuizProgress()

  try {
    const raw = storage.getItem(QUIZ_STORAGE_KEY)
    if (!raw) return emptyQuizProgress()
    const parsed: unknown = JSON.parse(raw)
    if (!isRecord(parsed) || parsed.version !== QUIZ_SCHEMA_VERSION) {
      return emptyQuizProgress()
    }
    return normalizeQuizProgress(parsed)
  } catch {
    return emptyQuizProgress()
  }
}

export function writeQuizProgress(
  progress: QuizProgress,
  storage: Storage | null = getBrowserStorage(),
): boolean {
  if (!storage) return false

  try {
    const safeProgress = normalizeQuizProgress(progress)
    storage.setItem(
      QUIZ_STORAGE_KEY,
      JSON.stringify({
        version: QUIZ_SCHEMA_VERSION,
        attempts: safeProgress.attempts,
        bestScore: safeProgress.bestScore,
        unlockedTierIds: safeProgress.unlockedTierIds,
      }),
    )
    return true
  } catch {
    return false
  }
}

export function buildQuizResultText(
  score: number,
  tier: QuizTier,
  answers: Readonly<Record<string, string>>,
): string {
  const lines = [
    '小荔枝的夏日小屋 · 默契测验',
    `这一轮默契分：${clampScore(score)} / ${MAX_QUIZ_SCORE}`,
    `称号：${tier.title}`,
    tier.summary,
    '',
    '小荔枝的悄悄话（示例，待小荔枝替换）',
    tier.whisper,
    '',
    '这一轮选过的答案：',
  ]

  for (const question of quizQuestions) {
    const selected = question.options.find((option) => option.id === answers[question.id])
    lines.push(`· ${question.prompt}——${selected?.label ?? '还没有选'}`)
  }

  lines.push('', '这是本地小游戏，示例内容待替换；成绩只记在这台设备上。')
  return lines.join('\n')
}
