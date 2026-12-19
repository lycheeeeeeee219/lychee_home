import { isMoodId, type MoodId } from '../content/moods'
import { isValidNickname, normalizeNickname } from './storage'

export const LETTER_MAX_LENGTH = 500
export const LETTER_REPLY_MAX_LENGTH = 1000
export const LETTER_DEFAULT_NICKNAME = '一位朋友'

export type LetterStatus = 'new' | 'handled'

export interface LetterRecord {
  id: string
  author_id: string
  nickname_snapshot: string
  body: string
  mood_tag: MoodId
  status: LetterStatus
  handled_at: string | null
  handled_by: string | null
  created_at: string
}

export interface LetterReplyRecord {
  id: string
  letter_id: string
  admin_id: string | null
  body: string
  created_at: string
}

export function countLetterChars(raw: string): number {
  return Array.from(raw).length
}

/** 保留换行，只把首尾空白收掉；不把输入当 HTML 或 Markdown。 */
export function normalizeLetterBody(raw: string): string {
  return raw.replace(/\r\n/g, '\n').trim()
}

export function normalizeLetterNickname(raw: string): string {
  const nickname = normalizeNickname(raw)
  return nickname.length > 0 ? nickname : LETTER_DEFAULT_NICKNAME
}

export function validateLetterInput(input: {
  body: string
  moodTag: string
  nickname: string
}): string | null {
  const nickname = normalizeNickname(input.nickname)
  if (!isValidNickname(nickname)) {
    return '请留下一个 1～20 字的称呼，或者用“一位朋友”。'
  }
  if (!isMoodId(input.moodTag)) return '选一个靠近此刻的心情标签。'

  const body = normalizeLetterBody(input.body)
  const length = countLetterChars(body)
  if (length === 0) return '信里还没写字。写一点点也可以。'
  if (length > LETTER_MAX_LENGTH) {
    return `信最多 ${LETTER_MAX_LENGTH} 字，现在有 ${length} 字。可以删去一点，或者分成两封。`
  }
  return null
}

export function validateReplyInput(raw: string): string | null {
  const body = raw.replace(/\r\n/g, '\n').trim()
  const length = countLetterChars(body)
  if (length === 0) return '回信还没写字。'
  if (length > LETTER_REPLY_MAX_LENGTH) {
    return `回信最多 ${LETTER_REPLY_MAX_LENGTH} 字，现在有 ${length} 字。`
  }
  return null
}

export function letterStatusLabel(status: LetterStatus): string {
  return status === 'handled' ? '小荔枝已经看过' : '等待小荔枝看到'
}

export function formatLetterDate(iso: string): string {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  return new Intl.DateTimeFormat('zh-CN', {
    timeZone: 'Asia/Shanghai',
    month: 'long',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date)
}

export function sortRepliesByTime(
  replies: readonly LetterReplyRecord[],
): LetterReplyRecord[] {
  return [...replies].sort(
    (left, right) =>
      new Date(left.created_at).getTime() - new Date(right.created_at).getTime(),
  )
}
