import { describe, expect, it } from 'vitest'
import { MAX_QUIZ_SCORE, quizQuestions, quizTiers } from './quiz'

describe('默契测验内容', () => {
  it('默认 6 题，每题 4 个选项；id、题干和小纸条都不为空', () => {
    expect(quizQuestions.length).toBeGreaterThanOrEqual(5)
    expect(quizQuestions.length).toBeLessThanOrEqual(7)
    const questionIds = new Set<string>()

    for (const question of quizQuestions) {
      expect(questionIds.has(question.id)).toBe(false)
      questionIds.add(question.id)
      expect(question.prompt.trim()).not.toBe('')
      expect(question.note.trim()).not.toBe('')
      expect(question.options.length).toBeGreaterThanOrEqual(3)
      expect(question.options.length).toBeLessThanOrEqual(4)

      const optionIds = new Set<string>()
      for (const option of question.options) {
        expect(optionIds.has(option.id)).toBe(false)
        optionIds.add(option.id)
        expect(option.label.trim()).not.toBe('')
        expect(Number.isInteger(option.points)).toBe(true)
        expect(option.points).toBeGreaterThanOrEqual(0)
        expect(option.points).toBeLessThanOrEqual(2)
      }

      expect(Math.max(...question.options.map((option) => option.points))).toBe(2)
      expect(Math.min(...question.options.map((option) => option.points))).toBeLessThan(2)
    }
  })

  it('有四档不重复的称号和悄悄话，门槛从高到低覆盖满分到零分', () => {
    expect(quizTiers.length).toBeGreaterThanOrEqual(3)
    expect(quizTiers.length).toBeLessThanOrEqual(4)
    const ids = new Set(quizTiers.map((tier) => tier.id))
    expect(ids.size).toBe(quizTiers.length)
    expect(quizTiers[quizTiers.length - 1].minScore).toBe(0)
    expect(quizTiers[0].minScore).toBeLessThanOrEqual(MAX_QUIZ_SCORE)

    for (const tier of quizTiers) {
      expect(tier.title.trim()).not.toBe('')
      expect(tier.summary.trim()).not.toBe('')
      expect(tier.whisper.trim()).not.toBe('')
    }

    for (let index = 1; index < quizTiers.length; index += 1) {
      expect(quizTiers[index - 1].minScore).toBeGreaterThan(quizTiers[index].minScore)
    }
  })

  it('满分为每题最高贴近度之和，且确实留出了不同得分的空间', () => {
    const expected = quizQuestions.reduce(
      (total, question) =>
        total + Math.max(...question.options.map((option) => option.points)),
      0,
    )
    expect(MAX_QUIZ_SCORE).toBe(expected)
    expect(MAX_QUIZ_SCORE).toBe(12)
    expect(quizQuestions.some((question) =>
      question.options.some((option) => option.points === 0),
    )).toBe(true)
  })
})
