import { describe, expect, it } from 'vitest'
import { boxItems } from '../content/box'
import {
  applyBoxDraw,
  BOX_ITEM_IDS,
  BOX_SCHEMA_VERSION,
  BOX_STORAGE_KEY,
  countBoxRoundSeen,
  emptyBoxProgress,
  isBoxRoundComplete,
  normalizeBoxProgress,
  pickBoxItem,
  readBoxProgress,
  startNewBoxRound,
  writeBoxProgress,
} from './box'

describe('盲盒不重复抽取', () => {
  it('一轮内每份只出现一次，抽完返回 null', () => {
    let progress = emptyBoxProgress()
    const drawn: string[] = []

    for (let index = 0; index < boxItems.length; index += 1) {
      const item = pickBoxItem(
        boxItems,
        progress.seenInRound,
        progress.lastItemId,
        () => 0.27,
      )
      expect(item).not.toBeNull()
      if (!item) break
      drawn.push(item.id)
      progress = applyBoxDraw(progress, item.id)
      expect(progress.totalDraws).toBe(index + 1)
      expect(progress.seenInRound).toHaveLength(index + 1)
    }

    expect(new Set(drawn).size).toBe(boxItems.length)
    expect(drawn).toHaveLength(boxItems.length)
    expect(isBoxRoundComplete(progress)).toBe(true)
    expect(countBoxRoundSeen(progress)).toBe(boxItems.length)
    expect(pickBoxItem(boxItems, progress.seenInRound, progress.lastItemId, () => 0.4)).toBeNull()
  })

  it('一轮里会先排除看过的，并在有别的选择时避开上一份；重置后也不会立刻重复', () => {
    const seen = ['rainy-window-note']
    expect(pickBoxItem(boxItems, seen, null, () => 0)?.id).not.toBe('rainy-window-note')
    expect(pickBoxItem(boxItems, seen, 'lychee-shell-joke', () => 0)?.id).toBe(
      'evening-walk-song',
    )

    let progress = applyBoxDraw(emptyBoxProgress(), 'rainy-window-note')
    progress = startNewBoxRound(progress)
    expect(progress.round).toBe(2)
    expect(progress.seenInRound).toEqual([])
    expect(progress.allTimeSeen).toEqual(['rainy-window-note'])
    expect(pickBoxItem(boxItems, progress.seenInRound, progress.lastItemId, () => 0)?.id).toBe(
      'lychee-shell-joke',
    )
  })

  it('无效 id 与重复抽取不会改变进度', () => {
    const progress = applyBoxDraw(emptyBoxProgress(), 'rainy-window-note')
    expect(applyBoxDraw(progress, 'not-a-box-item')).toBe(progress)
    expect(applyBoxDraw(progress, 'rainy-window-note')).toBe(progress)
    expect(progress.totalDraws).toBe(1)
    expect(applyBoxDraw(emptyBoxProgress(), 'rainy-window-note').totalDraws).toBe(1)
  })
})

describe('盲盒本地进度', () => {
  it('规范化坏数据：去掉未知 id、去重，并把本轮摸到的并入累计', () => {
    expect(normalizeBoxProgress(null)).toEqual(emptyBoxProgress())
    expect(
      normalizeBoxProgress({
        round: 0,
        totalDraws: -2,
        seenInRound: ['rainy-window-note', 'rainy-window-note', 'unknown'],
        allTimeSeen: ['lychee-shell-joke', 'not-a-box-item', 3],
        lastItemId: 'not-a-box-item',
      }),
    ).toEqual({
      round: 1,
      totalDraws: 0,
      seenInRound: ['rainy-window-note'],
      allTimeSeen: ['lychee-shell-joke', 'rainy-window-note'],
      lastItemId: null,
    })
    expect(normalizeBoxProgress({ round: 3, totalDraws: 9, lastItemId: 'rainy-window-note' })).toEqual({
      round: 3,
      totalDraws: 9,
      seenInRound: [],
      allTimeSeen: [],
      lastItemId: 'rainy-window-note',
    })
  })

  it('带版本号保存并读回；损坏、旧版本、无 storage 都回到空口袋', () => {
    let progress = applyBoxDraw(emptyBoxProgress(), 'rainy-window-note')
    progress = applyBoxDraw(progress, 'lychee-shell-joke')
    progress = startNewBoxRound(progress)
    progress = applyBoxDraw(progress, 'evening-walk-song')
    expect(writeBoxProgress(progress, window.localStorage)).toBe(true)
    expect(readBoxProgress(window.localStorage)).toEqual(progress)
    expect(readBoxProgress(null)).toEqual(emptyBoxProgress())

    const stored = JSON.parse(window.localStorage.getItem(BOX_STORAGE_KEY) ?? '{}')
    expect(stored.version).toBe(BOX_SCHEMA_VERSION)

    window.localStorage.setItem(BOX_STORAGE_KEY, '{broken')
    expect(readBoxProgress(window.localStorage)).toEqual(emptyBoxProgress())
    window.localStorage.setItem(
      BOX_STORAGE_KEY,
      JSON.stringify({ version: 0, round: 2, seenInRound: ['rainy-window-note'] }),
    )
    expect(readBoxProgress(window.localStorage)).toEqual(emptyBoxProgress())
    expect(writeBoxProgress(progress, null)).toBe(false)
    expect(BOX_ITEM_IDS).toHaveLength(boxItems.length)
  })
})
