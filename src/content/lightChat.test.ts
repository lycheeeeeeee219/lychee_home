import { describe, expect, it } from 'vitest'
import { lightChatTopics } from './lightChat'

describe('轻聊天预设脚本', () => {
  it('每个话题有 2～4 个初始选项，追问也最多 4 个，并且 id 不重复', () => {
    expect(lightChatTopics.length).toBeGreaterThanOrEqual(2)
    const topicIds = new Set<string>()

    for (const topic of lightChatTopics) {
      expect(topicIds.has(topic.id)).toBe(false)
      topicIds.add(topic.id)
      expect(topic.title.trim()).not.toBe('')
      expect(topic.prompt.trim()).not.toBe('')
      expect(topic.options.length).toBeGreaterThanOrEqual(2)
      expect(topic.options.length).toBeLessThanOrEqual(4)

      const optionIds = new Set<string>()
      for (const option of topic.options) {
        expect(optionIds.has(option.id)).toBe(false)
        optionIds.add(option.id)
        expect(option.label.trim()).not.toBe('')
        expect(option.response.trim()).not.toBe('')

        if (option.followUp) {
          expect(option.followUp.prompt.trim()).not.toBe('')
          expect(option.followUp.options.length).toBeGreaterThanOrEqual(2)
          expect(option.followUp.options.length).toBeLessThanOrEqual(4)
          const endingIds = new Set<string>()
          for (const ending of option.followUp.options) {
            expect(endingIds.has(ending.id)).toBe(false)
            endingIds.add(ending.id)
            expect(ending.label.trim()).not.toBe('')
            expect(ending.response.trim()).not.toBe('')
          }
        }
      }
    }
  })

  it('既有可以再追问一轮的分支，也有说完就停的分支', () => {
    const options = lightChatTopics.flatMap((topic) => topic.options)
    expect(options.some((option) => option.followUp)).toBe(true)
    expect(options.some((option) => !option.followUp)).toBe(true)
  })
})
