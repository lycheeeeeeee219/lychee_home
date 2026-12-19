import { describe, expect, it } from 'vitest'
import { boxItems } from '../content/box'
import { DEFAULT_SOUND_COPY, applyBoxOverrides, defaultBoxOverrides, readSoundCopy } from './contentOverrides'

describe('管理员可维护的显示文字', () => {
  it('只覆盖允许的文字字段，条目 id / 类型 / 图片不改变', () => {
    const result = applyBoxOverrides(boxItems, [
      { id: 'window-light-photo', title: '新的标题', caption: '新的说明', type: 'voice', image: { src: 'https://evil' } },
      { id: 'unknown-id', title: '不允许新增' },
    ])
    const photo = result.find((item) => item.id === 'window-light-photo')
    expect(photo?.title).toBe('新的标题')
    expect(photo?.type).toBe('photo')
    expect(photo?.type === 'photo' ? photo.image?.src : null).toBe('/images/box-window-light.svg')
    expect(result).toHaveLength(boxItems.length)
    expect(result.some((item) => item.id === 'unknown-id')).toBe(false)
    expect(defaultBoxOverrides()).toHaveLength(boxItems.length)
  })

  it('声音文案只取四个已知字段，缺失或无效时回到内置默认', () => {
    expect(readSoundCopy({ rainTitle: '我的雨', voiceNote: '留给你的话', extra: '忽略' })).toMatchObject({
      rainTitle: '我的雨',
      voiceNote: '留给你的话',
      rainNote: DEFAULT_SOUND_COPY.rainNote,
    })
    expect(readSoundCopy(null)).toEqual(DEFAULT_SOUND_COPY)
  })
})
