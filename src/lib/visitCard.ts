import { moodById } from '../content/moods'
import { getLocalDateKey } from './date'
import { getMoodForDate, readMoodEntries } from './mood'
import { getBrowserStorage, readVisitorMemory } from './storage'

export interface VisitCardSnapshot {
  nickname: string
  dateText: string
  moodLabel: string
  text: string
}

const weekdays = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'] as const

export function formatCardDate(date: Date): string {
  return `${date.getFullYear()}年${date.getMonth() + 1}月${date.getDate()}日 ${weekdays[date.getDay()]}`
}

export function getVisitCardSnapshot(now: Date = new Date(), storage: Storage | null = getBrowserStorage()): VisitCardSnapshot {
  const memory = readVisitorMemory(storage)
  const nickname = memory.nickname?.trim() || '一位朋友'
  const dateKey = getLocalDateKey(now)
  const moodId = getMoodForDate(readMoodEntries(storage), dateKey)
  const moodLabel = moodId ? `${moodById[moodId]?.label ?? moodId}` : '今天还没记心情'
  const dateText = formatCardDate(now)
  const text = [
    '小荔枝的夏日小屋 · 来访纪念卡',
    dateText,
    '',
    `你好，${nickname}。`,
    `今天的心情：${moodLabel}`,
    '',
    '慢慢来，也算在好好生活。',
    '这张卡只由当前设备上的称呼、日期和今天的心情生成。',
  ].join('\n')
  return { nickname, dateText, moodLabel, text }
}

export function wrapCardText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
): string[] {
  const lines: string[] = []
  let current = ''
  for (const char of Array.from(text)) {
    if (char === '\n') {
      lines.push(current)
      current = ''
      continue
    }
    if (ctx.measureText(current + char).width > maxWidth && current.length > 0) {
      lines.push(current)
      current = char
    } else {
      current += char
    }
  }
  if (current.length > 0) lines.push(current)
  return lines
}
