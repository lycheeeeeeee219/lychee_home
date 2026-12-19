import { boxItems, type BoxItem } from '../content/box'

const BOX_TEXT_FIELDS = [
  'title',
  'body',
  'setup',
  'punchline',
  'songTitle',
  'artist',
  'note',
  'caption',
  'placeholder',
  'transcript',
] as const

export type BoxItemOverride = Partial<Record<(typeof BOX_TEXT_FIELDS)[number], string>> & { id: string }

export interface SoundCopy {
  rainTitle: string
  rainNote: string
  voiceTitle: string
  voiceNote: string
}

export const DEFAULT_SOUND_COPY: SoundCopy = {
  rainTitle: '小雨落在屋檐上',
  rainNote: '一段轻柔的白噪声被滤成雨檐声；每次打开页面默认静音，只有你点“听一会儿雨声”才会开始。切到其他标签页时自动暂停。',
  voiceTitle: '小荔枝的声音 / 推荐歌曲',
  voiceNote: '这里还没有可用的主人录音或歌曲素材，所以先留一张空椅，不放假的播放器，也不播放版权不明的音乐。等小荔枝给出一段确认可用的声音，再把它放进来。',
}

export function defaultBoxOverrides(): BoxItemOverride[] {
  return boxItems.map((item) => {
    const base: BoxItemOverride = { id: item.id, title: item.title }
    for (const field of BOX_TEXT_FIELDS) {
      const value = (item as unknown as Record<string, unknown>)[field]
      if (typeof value === 'string') base[field] = value
    }
    return base
  })
}

/** 只接受已知 id 和已知文本字段；不能改条目类型、id、图片路径或条目数量。 */
export function applyBoxOverrides(base: readonly BoxItem[], value: unknown): BoxItem[] {
  if (!Array.isArray(value)) return [...base]
  const byId = new Map<string, BoxItemOverride>()
  for (const candidate of value) {
    if (typeof candidate !== 'object' || candidate === null) continue
    const record = candidate as Record<string, unknown>
    if (typeof record.id !== 'string' || !base.some((item) => item.id === record.id)) continue
    const override: BoxItemOverride = { id: record.id }
    for (const field of BOX_TEXT_FIELDS) {
      const text = record[field]
      if (typeof text === 'string' && text.trim().length > 0 && text.length <= 900) {
        override[field] = text.trim()
      }
    }
    byId.set(record.id, override)
  }
  return base.map((item) => {
    const override = byId.get(item.id)
    if (!override) return item
    const merged: Record<string, unknown> = { ...item }
    for (const field of BOX_TEXT_FIELDS) {
      if (override[field]) merged[field] = override[field]
    }
    // 这些字段永远由内置内容决定，不允许通过设置覆盖。
    merged.id = item.id
    merged.type = item.type
    if (item.type === 'photo') merged.image = item.image
    return merged as unknown as BoxItem
  })
}

export function readSoundCopy(value: unknown): SoundCopy {
  if (typeof value !== 'object' || value === null) return { ...DEFAULT_SOUND_COPY }
  const record = value as Record<string, unknown>
  const result = { ...DEFAULT_SOUND_COPY }
  for (const key of Object.keys(result) as Array<keyof SoundCopy>) {
    const candidate = record[key]
    if (typeof candidate === 'string' && candidate.trim().length > 0 && candidate.length <= 500) {
      result[key] = candidate.trim()
    }
  }
  return result
}
