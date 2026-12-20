import { describe, expect, it } from 'vitest'
import { boxItems, type PhotoBoxItem } from './box'

describe('随机盲盒内容', () => {
  it('文字、冷笑话、歌曲推荐、照片和语音占位都有条目，id 不重复', () => {
    const ids = new Set(boxItems.map((item) => item.id))
    expect(ids.size).toBe(boxItems.length)
    expect(new Set(boxItems.map((item) => item.type))).toEqual(
      new Set(['text', 'joke', 'song', 'photo', 'voice']),
    )

    for (const item of boxItems) {
      expect(item.id.trim()).not.toBe('')
      expect(item.title.trim()).not.toBe('')
      if (item.type === 'text') expect(item.body.trim()).not.toBe('')
      if (item.type === 'joke') {
        expect(item.setup.trim()).not.toBe('')
        expect(item.punchline.trim()).not.toBe('')
      }
      if (item.type === 'song') {
        expect(item.songTitle.trim()).not.toBe('')
        expect(item.artist.trim()).not.toBe('')
        expect(item.note.trim()).not.toBe('')
      }
      if (item.type === 'photo') {
        expect(item.caption.trim()).not.toBe('')
        expect(item.placeholder.trim()).not.toBe('')
        if (item.image) {
          expect(item.image.src.trim()).not.toBe('')
          expect(item.image.alt.trim()).not.toBe('')
        }
      }
      if (item.type === 'voice') {
        expect(item.transcript.trim()).not.toBe('')
        expect(item.placeholder.trim()).not.toBe('')
        expect(item.placeholder).toContain('准备')
        expect('audio' in item).toBe(false)
      }
    }
  })

  it('既有真实站内照片，也有缺素材的占位照片；不提供假音频或假播放地址', () => {
    const photos = boxItems.filter((item) => item.type === 'photo')
    expect(photos.some((item) => Boolean(item.image))).toBe(true)
    expect(photos.some((item) => !item.image && item.placeholder.includes('准备'))).toBe(true)
    expect(boxItems.some((item) => 'audio' in item || 'audioUrl' in item)).toBe(false)
    expect(boxItems.some((item) => item.type === 'song' && 'audioUrl' in item)).toBe(false)
    const realPhoto = boxItems.find(
      (item): item is PhotoBoxItem => item.type === 'photo' && Boolean(item.image),
    )
    expect(realPhoto?.image?.src).toMatch(/^\/images\/.+\.svg$/)
  })

  it('新增三张实拍照片：标题、长文正文、短版说明和本地 WebP 一一对应', () => {
    const expected = [
      ['sunset-lychee-photo', '把晚霞存成一颗荔枝', '/images/box/sunset-lychee.webp', '夏天把晚霞调成了荔枝色'],
      ['old-street-dusk-photo', '回家的路，刚好接住晚霞', '/images/box/old-street-dusk.webp', '暮色落进老街'],
      ['cloud-pine-mountain-photo', '山不说话，云替它温柔', '/images/box/cloud-pine-mountain.webp', '山高路远'],
    ] as const
    expect(boxItems).toHaveLength(12)
    for (const [id, title, src, captionStart] of expected) {
      const item = boxItems.find((candidate) => candidate.id === id) as PhotoBoxItem | undefined
      expect(item?.type).toBe('photo')
      expect(item?.title).toBe(title)
      expect(item?.image?.src).toBe(src)
      expect(item?.image?.alt.trim().length).toBeGreaterThan(10)
      expect(item?.caption.startsWith(captionStart)).toBe(true)
      expect((item?.body ?? '').length).toBeGreaterThan(50)
      expect(item?.placeholder).toContain('准备')
    }
  })
})
