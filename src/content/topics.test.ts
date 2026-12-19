import { describe, expect, it } from 'vitest'
import { dailyTopics, getDailyTopic, getTopicBySlug } from './topics'
import { WALL_BODY_MAX_LENGTH, countWallChars } from '../lib/wall'

describe('今日话题示例内容', () => {
  it('有可编辑的多个话题，每题 2～4 个不重复预设回答，slug 唯一', () => {
    expect(dailyTopics.length).toBeGreaterThanOrEqual(5)
    expect(new Set(dailyTopics.map((topic) => topic.slug)).size).toBe(dailyTopics.length)
    for (const topic of dailyTopics) {
      expect(topic.answers.length).toBeGreaterThanOrEqual(2)
      expect(topic.answers.length).toBeLessThanOrEqual(4)
      expect(new Set(topic.answers).size).toBe(topic.answers.length)
      for (const answer of topic.answers) {
        expect(countWallChars(answer)).toBeGreaterThan(0)
        expect(countWallChars(answer)).toBeLessThanOrEqual(WALL_BODY_MAX_LENGTH)
      }
    }
  })

  it('同一天始终拿到同一条话题，不依赖刷新或随机数', () => {
    const morning = new Date(2026, 11, 19, 7, 30)
    const night = new Date(2026, 11, 19, 23, 50)
    expect(getDailyTopic(morning).slug).toBe(getDailyTopic(morning).slug)
    expect(getDailyTopic(morning).slug).toBe(getDailyTopic(night).slug)
    expect(dailyTopics).toContainEqual(getDailyTopic(morning))
  })

  it('按日期轮换会覆盖多个话题，并且 slug 可以找回同一题', () => {
    const slugs = new Set<string>()
    for (let day = 1; day <= 20; day += 1) {
      const topic = getDailyTopic(new Date(2026, 11, day, 12))
      slugs.add(topic.slug)
      expect(getTopicBySlug(topic.slug)?.slug).toBe(topic.slug)
    }
    expect(slugs.size).toBeGreaterThanOrEqual(4)
    expect(getTopicBySlug('not-a-topic')).toBeUndefined()
  })
})
