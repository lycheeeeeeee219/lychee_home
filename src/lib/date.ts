const DATE_KEY_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/
const DAY_IN_MS = 86_400_000

export interface DateParts {
  year: number
  month: number
  day: number
}

function padTwo(value: number): string {
  return String(value).padStart(2, '0')
}

export function formatDateKey(year: number, month: number, day: number): string {
  return `${String(year).padStart(4, '0')}-${padTwo(month)}-${padTwo(day)}`
}

/** 以设备本地日历取日期，不用 UTC 或 toISOString，避免跨时区时记错一天。 */
export function getLocalDateKey(date: Date): string {
  return formatDateKey(date.getFullYear(), date.getMonth() + 1, date.getDate())
}

export function parseDateKey(dateKey: string): DateParts | null {
  const match = DATE_KEY_PATTERN.exec(dateKey)
  if (!match) return null

  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  const check = new Date(0)
  check.setHours(12, 0, 0, 0)
  check.setFullYear(year, month - 1, day)

  if (
    check.getFullYear() !== year ||
    check.getMonth() !== month - 1 ||
    check.getDate() !== day
  ) {
    return null
  }

  return { year, month, day }
}

export function isValidDateKey(dateKey: string): boolean {
  return parseDateKey(dateKey) !== null
}

/** 以本地日历加减天数；用中午 12 点构造，减少夏令时切换造成跨日误差。 */
export function getDateKeyForOffset(base: Date, offsetDays: number): string {
  const shifted = new Date(
    base.getFullYear(),
    base.getMonth(),
    base.getDate() + offsetDays,
    12,
    0,
    0,
    0,
  )
  return getLocalDateKey(shifted)
}

export function getRecentDateKeys(base: Date, count = 7): string[] {
  const safeCount = Math.max(0, Math.floor(count))
  return Array.from({ length: safeCount }, (_, index) =>
    getDateKeyForOffset(base, index - (safeCount - 1)),
  )
}

/** 本地日历日的连续整数序号，用来做按天稳定轮换。 */
export function getLocalDayNumber(date: Date): number {
  const utcDate = new Date(0)
  utcDate.setUTCHours(0, 0, 0, 0)
  utcDate.setUTCFullYear(date.getFullYear(), date.getMonth(), date.getDate())
  return Math.floor(utcDate.getTime() / DAY_IN_MS)
}
