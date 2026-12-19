import { describe, expect, it } from 'vitest'
import { MAX_QUIZ_SCORE, quizQuestions, quizTiers } from '../content/quiz'
import {
  buildQuizResultText,
  calculateQuizScore,
  emptyQuizProgress,
  getQuizTier,
  normalizeQuizProgress,
  QUIZ_SCHEMA_VERSION,
  QUIZ_STORAGE_KEY,
  readQuizProgress,
  recordQuizAttempt,
  writeQuizProgress,
} from './quiz'

function maxAnswers(): Record<string, string> {
  return Object.fromEntries(
    quizQuestions.map((question) => [
      question.id,
      question.options.reduce((best, option) =>
        option.points > best.points ? option : best,
      ).id,
    ]),
  )
}

describe('默契测验计分与档位', () => {
  it('空答案、未知选项和零散答案都不会计分，满分答案得到 MAX_QUIZ_SCORE', () => {
    expect(calculateQuizScore({})).toBe(0)
    expect(calculateQuizScore({ unknown: 'not-a-question' })).toBe(0)
    expect(
      calculateQuizScore(
        Object.fromEntries(
          quizQuestions.map((question) => [question.id, 'not-an-option']),
        ),
      ),
    ).toBe(0)
    expect(calculateQuizScore(maxAnswers())).toBe(MAX_QUIZ_SCORE)

    const first = quizQuestions[0]
    const second = quizQuestions[1]
    expect(
      calculateQuizScore({
        [first.id]: first.options.find((option) => option.points === 0)?.id ?? '',
        [second.id]: second.options.find((option) => option.points === 2)?.id ?? '',
      }),
    ).toBe(2)
  })

  it.each([
    [0, 'just-met'],
    [3, 'just-met'],
    [4, 'still-learning'],
    [6, 'still-learning'],
    [7, 'getting-close'],
    [9, 'getting-close'],
    [10, 'same-page'],
    [12, 'same-page'],
    [MAX_QUIZ_SCORE, 'same-page'],
  ] as const)('得分 %i 映射到 %s', (score, tierId) => {
    expect(getQuizTier(score).id).toBe(tierId)
  })

  it('所有分数段连续覆盖，没有缺口；负数与超上限也会落在端点档', () => {
    const ids = new Set<string>()
    for (let score = 0; score <= MAX_QUIZ_SCORE; score += 1) {
      ids.add(getQuizTier(score).id)
    }
    expect(ids.size).toBe(quizTiers.length)
    expect(getQuizTier(-3).id).toBe('just-met')
    expect(getQuizTier(99).id).toBe('same-page')
  })
})

describe('默契测验本地进度', () => {
  it('重玩较低分不覆盖最高分，已解锁称号会保留，新称号会累加', () => {
    const first = recordQuizAttempt(emptyQuizProgress(), 5)
    expect(first).toEqual({
      attempts: 1,
      bestScore: 5,
      unlockedTierIds: ['still-learning'],
    })

    const lower = recordQuizAttempt(first, 3)
    expect(lower.attempts).toBe(2)
    expect(lower.bestScore).toBe(5)
    expect(lower.unlockedTierIds).toEqual(['still-learning', 'just-met'])

    const higher = recordQuizAttempt(lower, 11)
    expect(higher.attempts).toBe(3)
    expect(higher.bestScore).toBe(11)
    expect(higher.unlockedTierIds).toEqual(['still-learning', 'just-met', 'same-page'])

    const again = recordQuizAttempt(higher, 11)
    expect(again.attempts).toBe(4)
    expect(again.bestScore).toBe(11)
    expect(again.unlockedTierIds).toEqual(higher.unlockedTierIds)
    expect(recordQuizAttempt(emptyQuizProgress(), 999).bestScore).toBe(MAX_QUIZ_SCORE)
  })

  it('坏字段会去掉未知称号、重算最高分对应档位，无效历史回到空状态', () => {
    expect(normalizeQuizProgress(null)).toEqual(emptyQuizProgress())
    expect(
      normalizeQuizProgress({
        attempts: 2,
        bestScore: 7,
        unlockedTierIds: ['not-a-tier', 'same-page'],
      }),
    ).toEqual({ attempts: 2, bestScore: 7, unlockedTierIds: ['same-page', 'getting-close'] })
    expect(
      normalizeQuizProgress({ attempts: -1, bestScore: 10, unlockedTierIds: ['same-page'] }),
    ).toEqual(emptyQuizProgress())
    expect(normalizeQuizProgress({ attempts: 1, bestScore: 'x', unlockedTierIds: 7 })).toEqual({
      attempts: 1,
      bestScore: 0,
      unlockedTierIds: ['just-met'],
    })
  })

  it('带版本号写入并读回；损坏、旧版本与没有 storage 都不会崩', () => {
    const progress = { attempts: 2, bestScore: 8, unlockedTierIds: ['getting-close'] as const }
    expect(readQuizProgress(window.localStorage)).toEqual(emptyQuizProgress())
    expect(readQuizProgress(null)).toEqual(emptyQuizProgress())
    expect(writeQuizProgress(progress as never, window.localStorage)).toBe(true)
    expect(readQuizProgress(window.localStorage)).toEqual({
      attempts: 2,
      bestScore: 8,
      unlockedTierIds: ['getting-close'],
    })

    const stored = JSON.parse(window.localStorage.getItem(QUIZ_STORAGE_KEY) ?? '{}')
    expect(stored.version).toBe(QUIZ_SCHEMA_VERSION)

    window.localStorage.setItem(QUIZ_STORAGE_KEY, '{broken')
    expect(readQuizProgress(window.localStorage)).toEqual(emptyQuizProgress())
    window.localStorage.setItem(
      QUIZ_STORAGE_KEY,
      JSON.stringify({ version: QUIZ_SCHEMA_VERSION, attempts: 1, bestScore: 12, unlockedTierIds: ['same-page'] }),
    )
    expect(readQuizProgress(window.localStorage).bestScore).toBe(12)
    window.localStorage.setItem(
      QUIZ_STORAGE_KEY,
      JSON.stringify({ version: 0, attempts: 1, bestScore: 12, unlockedTierIds: ['same-page'] }),
    )
    expect(readQuizProgress(window.localStorage)).toEqual(emptyQuizProgress())
    expect(writeQuizProgress(progress as never, null)).toBe(false)
  })

  it('可复制的纯文字结果包含得分、称号、悄悄话和所选答案', () => {
    const answers = maxAnswers()
    const score = calculateQuizScore(answers)
    const tier = getQuizTier(score)
    const text = buildQuizResultText(score, tier, answers)
    expect(text).toContain('默契测验')
    expect(text).toContain(`${score} / ${MAX_QUIZ_SCORE}`)
    expect(text).toContain(`称号：${tier.title}`)
    expect(text).toContain(tier.whisper)
    expect(text).toContain('示例，待小荔枝替换')
    expect(text).toContain(quizQuestions[0].prompt)
    expect(buildQuizResultText(0, getQuizTier(0), {}).includes('还没有选')).toBe(true)
  })
})
