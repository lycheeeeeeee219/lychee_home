import {
  isPostcardIllustrationKey,
  type PostcardIllustrationKey,
} from '../content/postcards'
import { getBrowserStorage, isValidNickname, normalizeNickname } from './storage'

export const WALL_BODY_MAX_LENGTH = 240
export const POSTCARD_CITY_MAX_LENGTH = 30
export const POSTCARD_MESSAGE_MAX_LENGTH = 120
export const WALL_PAGE_SIZE = 6
export const POSTCARD_PAGE_SIZE = 6
export const WALL_DEFAULT_NICKNAME = '一位朋友'

export type WallKind = 'praise' | 'happy' | 'vent' | 'topic'
export type ModerationStatus = 'pending' | 'approved' | 'rejected' | 'hidden'

export interface WallPostRecord {
  id: string
  author_id: string
  nickname_snapshot: string
  kind: WallKind
  topic_slug: string | null
  body: string
  status: ModerationStatus
  reviewed_by: string | null
  reviewed_at: string | null
  client_token: string
  created_at: string
}

export interface PostcardRecord {
  id: string
  author_id: string
  nickname_snapshot: string
  city: string
  message: string
  illustration_key: PostcardIllustrationKey
  status: ModerationStatus
  reviewed_by: string | null
  reviewed_at: string | null
  client_token: string
  created_at: string
}

export interface WallKindMeta {
  kind: WallKind
  label: string
  glyph: string
  chipClass: string
  intro: string
}

export const WALL_KIND_META: Record<WallKind, WallKindMeta> = {
  praise: {
    kind: 'praise',
    label: '夸夸小荔枝',
    glyph: '夸',
    chipClass: 'bg-lychee-soft text-ink',
    intro: '有什么想夸夸小荔枝的？一件小事也可以。',
  },
  happy: {
    kind: 'happy',
    label: '分享开心事',
    glyph: '喜',
    chipClass: 'bg-honey-soft text-on-honey-soft',
    intro: '把今天让你嘴角上扬的事，放一颗在这里。',
  },
  vent: {
    kind: 'vent',
    label: '轻轻吐槽',
    glyph: '吐',
    chipClass: 'bg-dusk-soft text-ink',
    intro: '小小地吐个槽吧。不攻击别人，也别写敏感信息。',
  },
  topic: {
    kind: 'topic',
    label: '今日话题',
    glyph: '话',
    chipClass: 'bg-leaf-soft text-ink',
    intro: '今天的小话题，你的回答是什么？',
  },
}

export const wallKindOrder: readonly WallKind[] = ['praise', 'happy', 'vent', 'topic']

export function isWallKind(value: unknown): value is WallKind {
  return typeof value === 'string' && (wallKindOrder as readonly string[]).includes(value)
}

const statusMeta: Record<ModerationStatus, { label: string; chipClass: string }> = {
  pending: { label: '待审核', chipClass: 'bg-honey-soft text-on-honey-soft' },
  approved: { label: '已通过', chipClass: 'bg-leaf-soft text-ink' },
  rejected: { label: '未通过', chipClass: 'bg-line text-ink' },
  hidden: { label: '已隐藏', chipClass: 'bg-dusk-soft text-ink' },
}

export function wallStatusLabel(status: ModerationStatus): string {
  return statusMeta[status]?.label ?? '待审核'
}

export function wallStatusChipClass(status: ModerationStatus): string {
  return statusMeta[status]?.chipClass ?? 'bg-line text-ink'
}

export function wallStatusPriority(status: ModerationStatus): number {
  return { pending: 0, approved: 1, hidden: 2, rejected: 3 }[status] ?? 9
}

export function countWallChars(raw: string): number {
  return Array.from(raw).length
}

/** 只收掉首尾空白并统一换行；内容始终当纯文本渲染，不当 HTML。 */
export function normalizeWallText(raw: string): string {
  return raw.replace(/\r\n/g, '\n').trim()
}

export function wallNickname(raw: string): string {
  const normalized = normalizeNickname(raw)
  return normalized.length > 0 ? normalized : WALL_DEFAULT_NICKNAME
}

export function validateWallNickname(raw: string): string | null {
  const nickname = normalizeNickname(raw)
  if (!isValidNickname(nickname)) return '请留下一个 1～20 字的称呼，或者用“一位朋友”。'
  return null
}

export function validateWallBody(raw: string): string | null {
  const body = normalizeWallText(raw)
  const length = countWallChars(body)
  if (length === 0) return '还没写内容。写一点点也可以。'
  if (length > WALL_BODY_MAX_LENGTH) {
    return `留言最多 ${WALL_BODY_MAX_LENGTH} 字，现在有 ${length} 字。可以删去一点再发。`
  }
  return null
}

export function validateWallTopicSlug(kind: WallKind, slug: string | null): string | null {
  if (kind === 'topic' && (!slug || !slug.trim())) return '请先打开今天的今日话题，再选择回答。'
  if (kind !== 'topic' && slug) return '只有今日话题的回答可以带上话题编号。'
  return null
}

export function validatePostcardNickname(raw: string): string | null {
  return validateWallNickname(raw)
}

export function validatePostcardCity(raw: string): string | null {
  const city = normalizeWallText(raw)
  const length = countWallChars(city)
  if (length === 0) return '写下你所在或想念的城市吧。'
  if (length > POSTCARD_CITY_MAX_LENGTH) {
    return `城市名最多 ${POSTCARD_CITY_MAX_LENGTH} 字，现在有 ${length} 字。`
  }
  return null
}

export function validatePostcardMessage(raw: string): string | null {
  const message = normalizeWallText(raw)
  const length = countWallChars(message)
  if (length === 0) return '写一句短问候吧。'
  if (length > POSTCARD_MESSAGE_MAX_LENGTH) {
    return `问候最多 ${POSTCARD_MESSAGE_MAX_LENGTH} 字，现在有 ${length} 字。`
  }
  return null
}

export function validatePostcardIllustration(raw: string): string | null {
  return isPostcardIllustrationKey(raw) ? null : '请从内置的原创插画里选一张。'
}

export function formatWallDate(iso: string): string {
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

export function normalizeCity(raw: string): string {
  return normalizeWallText(raw)
}

export function normalizeMessage(raw: string): string {
  return normalizeWallText(raw)
}

export function newClientToken(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (char) => {
    const random = Math.floor(Math.random() * 16)
    const value = char === 'x' ? random : (random & 0x3) | 0x8
    return value.toString(16)
  })
}

export const WALL_DRAFT_KEY = 'xlz-house:wall-draft'
export const TOPIC_DRAFT_KEY = 'xlz-house:topic-draft'
export const POSTCARD_DRAFT_KEY = 'xlz-house:postcard-draft'

export interface WallDraft {
  version: 1
  kind: WallKind
  nickname: string
  body: string
}

export interface TopicDraft {
  version: 1
  topicSlug: string
  nickname: string
  body: string
}

export interface PostcardDraft {
  version: 1
  nickname: string
  city: string
  illustrationKey: PostcardIllustrationKey
  message: string
}

function readDraftObject(key: string): Record<string, unknown> | null {
  const storage = getBrowserStorage()
  if (!storage) return null
  try {
    const raw = storage.getItem(key)
    if (!raw) return null
    const parsed: unknown = JSON.parse(raw)
    if (typeof parsed !== 'object' || parsed === null) return null
    const draft = parsed as Record<string, unknown>
    return draft.version === 1 ? draft : null
  } catch {
    return null
  }
}

function writeDraftObject(key: string, draft: Record<string, unknown>, body: string): void {
  const storage = getBrowserStorage()
  if (!storage) return
  try {
    if (body.trim().length === 0) storage.removeItem(key)
    else storage.setItem(key, JSON.stringify(draft))
  } catch {
    // 本地存储不可用或已满时，表单本身仍可用；不为了草稿卡住提交。
  }
}

/** 刷新前没寄出的留言草稿；只存草稿，不是已提交记录。 */
export function readWallDraft(): WallDraft | null {
  const draft = readDraftObject(WALL_DRAFT_KEY)
  if (!draft) return null
  return {
    version: 1,
    kind: isWallKind(draft.kind) && draft.kind !== 'topic' ? draft.kind : 'praise',
    nickname: typeof draft.nickname === 'string' ? draft.nickname : '',
    body: typeof draft.body === 'string' ? draft.body : '',
  }
}

export function writeWallDraft(draft: Omit<WallDraft, 'version'>): void {
  writeDraftObject(WALL_DRAFT_KEY, { version: 1, ...draft }, draft.body)
}

export function readTopicDraft(topicSlug: string): TopicDraft | null {
  const draft = readDraftObject(TOPIC_DRAFT_KEY)
  if (!draft || draft.topicSlug !== topicSlug) return null
  return {
    version: 1,
    topicSlug,
    nickname: typeof draft.nickname === 'string' ? draft.nickname : '',
    body: typeof draft.body === 'string' ? draft.body : '',
  }
}

export function writeTopicDraft(draft: Omit<TopicDraft, 'version'>): void {
  writeDraftObject(TOPIC_DRAFT_KEY, { version: 1, ...draft }, draft.body)
}

export function readPostcardDraft(): PostcardDraft | null {
  const draft = readDraftObject(POSTCARD_DRAFT_KEY)
  if (!draft) return null
  return {
    version: 1,
    nickname: typeof draft.nickname === 'string' ? draft.nickname : '',
    city: typeof draft.city === 'string' ? draft.city : '',
    illustrationKey: isPostcardIllustrationKey(draft.illustrationKey)
      ? draft.illustrationKey
      : 'orchard_morning',
    message: typeof draft.message === 'string' ? draft.message : '',
  }
}

export function writePostcardDraft(draft: Omit<PostcardDraft, 'version'>): void {
  writeDraftObject(POSTCARD_DRAFT_KEY, { version: 1, ...draft }, draft.message)
}
