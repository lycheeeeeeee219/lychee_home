import { normalizeNickname, isValidNickname } from './storage'

export const TIME_CAPSULE_BODY_MAX_LENGTH = 800
export const CAPSULE_DEFAULT_NICKNAME = '一位朋友'

export type CapsuleRecipient = 'self' | 'lychee'

export interface TimeCapsuleRecord {
  id: string
  author_id: string
  recipient: CapsuleRecipient
  body: string
  unlock_at: string
  shared_post_id: string | null
  created_at: string
  updated_at: string
}

export interface UnlockedCapsuleAdminRecord {
  id: string
  author_id: string
  recipient: CapsuleRecipient
  body: string
  unlock_at: string
  created_at: string
  shared_post_id: string | null
}

export const CAPSULE_RECIPIENT_LABELS: Record<CapsuleRecipient, string> = {
  self: '给未来的自己',
  lychee: '给小荔枝',
}

export function isCapsuleRecipient(value: unknown): value is CapsuleRecipient {
  return value === 'self' || value === 'lychee'
}

export function getCapsuleRecipientLabel(value: string): string {
  return isCapsuleRecipient(value) ? CAPSULE_RECIPIENT_LABELS[value] : '时空糖罐'
}

export function normalizeCapsuleBody(raw: string): string {
  return raw.replace(/\r\n/g, '\n').trim()
}

export function countCapsuleChars(raw: string): number {
  return Array.from(raw).length
}

export function validateCapsuleBody(raw: string): string | null {
  const body = normalizeCapsuleBody(raw)
  const length = countCapsuleChars(body)
  if (length === 0) return '信里还没写字。写给未来的自己，一句话也可以。'
  if (length > TIME_CAPSULE_BODY_MAX_LENGTH) {
    return `信最多 ${TIME_CAPSULE_BODY_MAX_LENGTH} 字，现在有 ${length} 字。可以删短一点再封存。`
  }
  return null
}

export interface ShanghaiDateTimeParts {
  date: string
  time: string
  text: string
}

/** 用 Intl 的 Asia/Shanghai 时区取年月日时分；格式固定为 en-CA 的 YYYY-MM-DD。 */
export function getShanghaiDateTimeParts(iso: string): ShanghaiDateTimeParts | null {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return null
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Shanghai',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date)
  const get = (type: string) => parts.find((part) => part.type === type)?.value ?? ''
  const year = get('year')
  const month = get('month')
  const day = get('day')
  const hour = get('hour')
  const minute = get('minute')
  const dateKey = `${year}-${month}-${day}`
  const timeValue = `${hour}:${minute}`
  return {
    date: dateKey,
    time: timeValue,
    text: `${year}年${Number(month)}月${Number(day)}日 ${hour}:${minute}（北京时间）`,
  }
}

export function formatShanghaiDateTime(iso: string): string {
  return getShanghaiDateTimeParts(iso)?.text ?? ''
}

/**
 * 把用户按北京时间填的日期和时间换成 UTC ISO。
 * 不读取设备本地时区，避免设备时区不同或缺省错误。
 */
export function shanghaiInputToUtcIso(dateKey: string, timeValue: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey) || !/^\d{2}:\d{2}$/.test(timeValue)) return null
  const date = new Date(`${dateKey}T${timeValue}:00+08:00`)
  if (Number.isNaN(date.getTime())) return null
  const roundTrip = getShanghaiDateTimeParts(date.toISOString())
  if (!roundTrip || roundTrip.date !== dateKey || roundTrip.time !== timeValue) return null
  return date.toISOString()
}

export function getDefaultUnlockInput(now: Date = new Date()): { date: string; time: string } {
  const tomorrow = new Date(now.getTime() + 24 * 60 * 60 * 1000)
  const parts = getShanghaiDateTimeParts(tomorrow.toISOString())
  return { date: parts?.date ?? '', time: '20:00' }
}

export function validateUnlockIso(utcIso: string, nowMs: number = Date.now()): string | null {
  const date = new Date(utcIso)
  if (Number.isNaN(date.getTime())) return '请选择有效的解锁日期和时间。'
  if (date.getTime() <= nowMs) return '解锁时间必须晚于现在，选一个未来的日子吧。'
  return null
}

/** 以数据库返回的时间为准，不用浏览器时钟决定状态。 */
export function isCapsuleUnlocked(unlockAtIso: string, serverNowIso: string): boolean {
  const unlock = new Date(unlockAtIso).getTime()
  const now = new Date(serverNowIso).getTime()
  return Number.isFinite(unlock) && Number.isFinite(now) && unlock <= now
}

export function splitCapsulesByServerTime(records: readonly TimeCapsuleRecord[], serverNowIso: string) {
  const locked: TimeCapsuleRecord[] = []
  const unlocked: TimeCapsuleRecord[] = []
  for (const record of records) {
    ;(isCapsuleUnlocked(record.unlock_at, serverNowIso) ? unlocked : locked).push(record)
  }
  locked.sort(
    (left, right) => new Date(left.unlock_at).getTime() - new Date(right.unlock_at).getTime(),
  )
  unlocked.sort(
    (left, right) => new Date(right.unlock_at).getTime() - new Date(left.unlock_at).getTime(),
  )
  return { locked, unlocked }
}

/** 只用于显示倒计时；解锁状态和能否分享由数据库的 now() 决定。 */
export function formatCapsuleCountdown(unlockAtIso: string, nowMs: number): string {
  const unlock = new Date(unlockAtIso).getTime()
  if (!Number.isFinite(unlock)) return ''
  const diff = unlock - nowMs
  if (diff <= 0) return '已经到时间了'
  const days = Math.floor(diff / 86_400_000)
  const hours = Math.floor((diff % 86_400_000) / 3_600_000)
  const minutes = Math.floor((diff % 3_600_000) / 60_000)
  const seconds = Math.floor((diff % 60_000) / 1000)
  if (days > 0) return `还有 ${days} 天 ${hours} 小时`
  if (hours > 0) return `还有 ${hours} 小时 ${minutes} 分`
  if (minutes > 0) return `还有 ${minutes} 分 ${seconds} 秒`
  return `还有 ${seconds} 秒`
}

export function capsuleShareNickname(raw: string): string {
  const nickname = normalizeNickname(raw)
  return nickname.length > 0 ? nickname : CAPSULE_DEFAULT_NICKNAME
}

export function validateCapsuleShareNickname(raw: string): string | null {
  return isValidNickname(normalizeNickname(raw)) ? null : '请留下一个 1～20 字的称呼，或者用“一位朋友”。'
}
