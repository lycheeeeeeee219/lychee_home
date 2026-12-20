import { describe, expect, it } from 'vitest'
import {
  getPostcardIllustration,
  isPostcardIllustrationKey,
  postcardIllustrationKeys,
  postcardIllustrations,
} from '../content/postcards'
import {
  POSTCARD_MESSAGE_MAX_LENGTH,
  WALL_BODY_MAX_LENGTH,
  countWallChars,
  normalizeWallText,
  validatePostcardCity,
  validatePostcardIllustration,
  validatePostcardMessage,
  validatePostcardNickname,
  validateWallBody,
  validateWallNickname,
  validateWallTopicSlug,
  wallKindOrder,
  wallNickname,
  wallStatusLabel,
  wallStatusPriority,
  type ModerationStatus,
} from './wall'

describe('留言与明信片的纯文本校验', () => {
  it('昵称留空使用“一位朋友”，超长会被拒绝', () => {
    expect(wallNickname('   ')).toBe('一位朋友')
    expect(wallNickname(' 小 满 ')).toBe('小 满')
    expect(validateWallNickname(wallNickname(''))).toBeNull()
    expect(validateWallNickname('a'.repeat(21))).not.toBeNull()
    expect(validatePostcardNickname('a'.repeat(20))).toBeNull()
    expect(validatePostcardNickname('a'.repeat(21))).not.toBeNull()
  })

  it('留言正文只收掉首尾空白、保留换行；空内容和超长被拒绝', () => {
    expect(normalizeWallText('  第一行\r\n第二行  ')).toBe('第一行\n第二行')
    expect(validateWallBody('   ')).not.toBeNull()
    expect(validateWallBody('一'.repeat(WALL_BODY_MAX_LENGTH))).toBeNull()
    expect(validateWallBody('一'.repeat(WALL_BODY_MAX_LENGTH + 1))).not.toBeNull()
    expect(countWallChars('🌿')).toBe(1)
  })

  it('今日话题必须带话题编号，其他留言不能伪造话题编号', () => {
    expect(validateWallTopicSlug('topic', 'small-joy')).toBeNull()
    expect(validateWallTopicSlug('topic', null)).not.toBeNull()
    expect(validateWallTopicSlug('praise', null)).toBeNull()
    expect(validateWallTopicSlug('praise', 'small-joy')).not.toBeNull()
  })

  it('明信片的城市、问候、内置插画键各有边界', () => {
    expect(validatePostcardCity('')).not.toBeNull()
    expect(validatePostcardCity('杭'.repeat(30))).toBeNull()
    expect(validatePostcardCity('杭'.repeat(31))).not.toBeNull()
    expect(validatePostcardMessage('')).not.toBeNull()
    expect(validatePostcardMessage('问'.repeat(POSTCARD_MESSAGE_MAX_LENGTH))).toBeNull()
    expect(validatePostcardMessage('问'.repeat(POSTCARD_MESSAGE_MAX_LENGTH + 1))).not.toBeNull()
    expect(validatePostcardIllustration('orchard_morning')).toBeNull()
    expect(validatePostcardIllustration('uploaded-image')).not.toBeNull()
    expect(validatePostcardIllustration('../xss')).not.toBeNull()
  })

  it('明信片插画为 4 张旧图 + 8 张新图，共 12 个有效 key，未知 key 仍被拒绝', () => {
    expect(postcardIllustrations).toHaveLength(12)
    expect(postcardIllustrationKeys).toEqual([
      'orchard_morning',
      'lychee_tea',
      'rain_window',
      'night_lantern',
      'firefly_forest',
      'seaside_letter',
      'hill_train',
      'corner_flower_shop',
      'ginkgo_autumn',
      'rooftop_sunset',
      'snowy_window',
      'starlit_camp',
    ])
    expect(new Set(postcardIllustrationKeys).size).toBe(12)
    for (const key of postcardIllustrationKeys) {
      expect(isPostcardIllustrationKey(key)).toBe(true)
      expect(validatePostcardIllustration(key)).toBeNull()
      expect(getPostcardIllustration(key)?.label).toBeTruthy()
    }
    expect(validatePostcardIllustration('firefly_forest')).toBeNull()
    expect(validatePostcardIllustration('starlit_camp')).toBeNull()
    expect(validatePostcardIllustration('not-a-postcard')).not.toBeNull()
  })

  it('状态标签同时有文字且待审核排在最前', () => {
    const statuses: ModerationStatus[] = ['pending', 'approved', 'rejected', 'hidden']
    expect(statuses.map(wallStatusLabel)).toEqual(['待审核', '已通过', '未通过', '已隐藏'])
    expect(wallStatusPriority('pending')).toBeLessThan(wallStatusPriority('approved'))
    expect(wallStatusPriority('approved')).toBeLessThan(wallStatusPriority('rejected'))
    expect(wallKindOrder).toEqual(['praise', 'happy', 'vent', 'topic'])
  })
})
