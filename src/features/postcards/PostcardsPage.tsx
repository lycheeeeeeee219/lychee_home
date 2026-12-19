import { BookhouseBackLink } from '../../components/layout/BookhouseBackLink.tsx'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { BackendUnavailable } from '../../components/backend/BackendUnavailable'
import { buttonClassName } from '../../components/ui'
import {
  isPostcardIllustrationKey,
  postcardIllustrations,
  type PostcardIllustrationKey,
} from '../../content/postcards'
import { readVisitorMemory } from '../../lib/storage'
import {
  describeBackendError,
  ensureAnonymousSession,
  isBackendConfigured,
} from '../../lib/supabase'
import { usePageTitle } from '../../lib/usePageTitle'
import { useSupabaseSession } from '../../lib/useSupabaseSession'
import {
  POSTCARD_CITY_MAX_LENGTH,
  POSTCARD_MESSAGE_MAX_LENGTH,
  POSTCARD_PAGE_SIZE,
  countWallChars,
  formatWallDate,
  newClientToken,
  normalizeCity,
  normalizeMessage,
  readPostcardDraft,
  validatePostcardCity,
  validatePostcardIllustration,
  validatePostcardMessage,
  validatePostcardNickname,
  wallNickname,
  wallStatusChipClass,
  wallStatusLabel,
  writePostcardDraft,
  type PostcardRecord,
} from '../../lib/wall'
import { PostcardArt } from './PostcardArt'

type PostcardFilter = 'all' | PostcardIllustrationKey

export function PostcardsPage() {
  usePageTitle('明信片墙')
  const { supabase } = useSupabaseSession()
  const [filter, setFilter] = useState<PostcardFilter>('all')
  const [postcards, setPostcards] = useState<PostcardRecord[]>([])
  const [feedState, setFeedState] = useState<'loading' | 'ready' | 'error'>('loading')
  const [feedError, setFeedError] = useState('')
  const [hasMore, setHasMore] = useState(false)
  const [loadingMore, setLoadingMore] = useState(false)
  const [moreError, setMoreError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)
  const [ownRefreshKey, setOwnRefreshKey] = useState(0)

  const [draftSeed] = useState(() => readPostcardDraft())
  const [nickname, setNickname] = useState(
    () => draftSeed?.nickname ?? readVisitorMemory().nickname ?? '',
  )
  const [city, setCity] = useState(() => draftSeed?.city ?? '')
  const [illustrationKey, setIllustrationKey] = useState<PostcardIllustrationKey>(
    () => draftSeed?.illustrationKey ?? 'orchard_morning',
  )
  const [message, setMessage] = useState(() => draftSeed?.message ?? '')
  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState('')
  const [submitNotice, setSubmitNotice] = useState('')
  const requestRef = useRef<{
    nickname: string
    city: string
    illustrationKey: PostcardIllustrationKey
    message: string
    token: string
  } | null>(null)

  useEffect(() => {
    writePostcardDraft({ nickname, city, illustrationKey, message })
  }, [city, illustrationKey, message, nickname])

  useEffect(() => {
    if (!supabase) return
    let active = true
    setFeedState('loading')
    setFeedError('')
    setMoreError('')
    let query = supabase.from('postcards').select('*').eq('status', 'approved')
    if (filter !== 'all') query = query.eq('illustration_key', filter)
    query
      .order('created_at', { ascending: false })
      .range(0, POSTCARD_PAGE_SIZE)
      .then(({ data, error }) => {
        if (!active) return
        if (error) {
          setFeedError(describeBackendError(error))
          setFeedState('error')
          return
        }
        const rows = (data ?? []) as PostcardRecord[]
        setPostcards(rows.slice(0, POSTCARD_PAGE_SIZE))
        setHasMore(rows.length > POSTCARD_PAGE_SIZE)
        setFeedState('ready')
      })
    return () => {
      active = false
    }
  }, [filter, reloadKey, supabase])

  async function loadMore() {
    if (!supabase || loadingMore || !hasMore) return
    setLoadingMore(true)
    setMoreError('')
    let query = supabase.from('postcards').select('*').eq('status', 'approved')
    if (filter !== 'all') query = query.eq('illustration_key', filter)
    const from = postcards.length
    const { data, error } = await query
      .order('created_at', { ascending: false })
      .range(from, from + POSTCARD_PAGE_SIZE)
    if (error) {
      setMoreError(describeBackendError(error))
      setLoadingMore(false)
      return
    }
    const rows = (data ?? []) as PostcardRecord[]
    setPostcards((previous) => {
      const seen = new Set(previous.map((postcard) => postcard.id))
      return [
        ...previous,
        ...rows.filter((postcard) => !seen.has(postcard.id)).slice(0, POSTCARD_PAGE_SIZE),
      ]
    })
    setHasMore(rows.length > POSTCARD_PAGE_SIZE)
    setLoadingMore(false)
  }

  async function submitPostcard(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!supabase || submitting) return
    setSubmitError('')
    setSubmitNotice('')

    const cleanNickname = wallNickname(nickname)
    const nicknameError = validatePostcardNickname(cleanNickname)
    const cleanCity = normalizeCity(city)
    const cityError = validatePostcardCity(cleanCity)
    const cleanMessage = normalizeMessage(message)
    const messageError = validatePostcardMessage(cleanMessage)
    const illustrationError = validatePostcardIllustration(illustrationKey)
    const firstError = nicknameError ?? cityError ?? messageError ?? illustrationError
    if (firstError) {
      setSubmitError(firstError)
      return
    }

    setSubmitting(true)
    try {
      const session = await ensureAnonymousSession(supabase)
      const previous = requestRef.current
      const request =
        previous &&
        previous.nickname === cleanNickname &&
        previous.city === cleanCity &&
        previous.illustrationKey === illustrationKey &&
        previous.message === cleanMessage
          ? previous
          : {
              nickname: cleanNickname,
              city: cleanCity,
              illustrationKey,
              message: cleanMessage,
              token: newClientToken(),
            }
      requestRef.current = request
      const inserted = await supabase
        .from('postcards')
        .insert({
          author_id: session.user.id,
          nickname_snapshot: cleanNickname,
          city: cleanCity,
          message: cleanMessage,
          illustration_key: illustrationKey,
          status: 'pending',
          client_token: request.token,
        })
        .select('id')
        .single()
      let saveError = inserted.error
      if (saveError?.code === '23505') {
        const existing = await supabase
          .from('postcards')
          .select('id')
          .eq('author_id', session.user.id)
          .eq('client_token', request.token)
          .maybeSingle()
        if (existing.data) saveError = null
      }
      if (saveError) throw saveError
      requestRef.current = null
      setMessage('')
      setSubmitNotice('已经放进待审核的明信片叠。等小荔枝看到后，就会挂出来。')
      setOwnRefreshKey((value) => value + 1)
    } catch (error) {
      setSubmitError(describeBackendError(error))
    } finally {
      setSubmitting(false)
    }
  }

  if (!isBackendConfigured) {
    return (
      <BackendUnavailable
        eyebrow="明信片墙"
        title="明信片墙"
        description="选一张小屋里的原创插画，写下你所在或想念的城市，再寄来一句短问候。明信片同样要经过小荔枝审核才会挂出来。"
      />
    )
  }

  const messageCount = countWallChars(normalizeMessage(message))

  return (
    <div className="page-shell pt-5 pb-16 sm:pt-7 sm:pb-20 lg:pt-8 lg:pb-24">
      <div className="mx-auto max-w-[68rem]">
        <BookhouseBackLink />

        <header className="mt-3 sm:mt-4">
          <p className="text-sm leading-6 font-medium text-leaf">明信片墙</p>
          <h1 className="mt-2 font-display text-[clamp(2rem,7.5vw,3rem)] leading-[1.2] font-semibold tracking-[0.01em] text-ink">
            从你的城市，寄来一句问候。
          </h1>
          <p className="mt-4 max-w-2xl text-[1.02rem] leading-8 text-muted">
            手动写下城市和昵称，从四张小屋原创插画里挑一张。不用定位、不上传图片；每张明信片都会先经过小荔枝审核，通过后才会挂到公开墙上。
          </p>
        </header>

        <div className="mt-8 grid gap-8 xl:grid-cols-[minmax(0,1.05fr)_minmax(23rem,0.95fr)] xl:items-start">
          <section aria-label="公开明信片墙">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <p className="text-sm leading-6 font-medium text-leaf">已经寄到的</p>
                <h2 className="mt-1 font-display text-2xl leading-snug font-semibold text-ink">
                  公开明信片墙
                </h2>
              </div>
              <div role="group" aria-label="按明信片插画筛选" className="flex flex-wrap gap-2">
                <button
                  type="button"
                  aria-pressed={filter === 'all'}
                  onClick={() => setFilter('all')}
                  className={`inline-flex min-h-11 items-center rounded-button border px-3.5 text-sm font-medium transition-colors ${
                    filter === 'all'
                      ? 'border-lychee bg-lychee text-on-lychee'
                      : 'border-line-strong bg-paper text-ink hover:border-lychee'
                  }`}
                >
                  全部
                </button>
                {postcardIllustrations.map((illustration) => (
                  <button
                    key={illustration.key}
                    type="button"
                    aria-pressed={filter === illustration.key}
                    onClick={() => setFilter(illustration.key)}
                    className={`inline-flex min-h-11 items-center rounded-button border px-3.5 text-sm font-medium transition-colors ${
                      filter === illustration.key
                        ? 'border-lychee bg-lychee text-on-lychee'
                        : 'border-line-strong bg-paper text-ink hover:border-lychee'
                    }`}
                  >
                    {illustration.label}
                  </button>
                ))}
              </div>
            </div>

            {feedState === 'loading' ? (
              <p className="mt-5 rounded-card border border-line bg-paper p-5 text-sm leading-7 text-muted shadow-paper">
                正在看看邮筒里有哪些明信片…
              </p>
            ) : feedState === 'error' ? (
              <div
                role="alert"
                className="mt-5 rounded-card border border-line bg-paper p-5 shadow-paper"
              >
                <p className="text-sm leading-7 text-danger">{feedError}</p>
                <button
                  type="button"
                  onClick={() => setReloadKey((value) => value + 1)}
                  className={buttonClassName({ variant: 'secondary', size: 'sm', className: 'mt-3' })}
                >
                  再试一次
                </button>
              </div>
            ) : postcards.length === 0 ? (
              <div className="mt-5 rounded-card border border-line bg-paper p-5 shadow-paper sm:p-8">
                <h3 className="font-display text-2xl leading-snug font-semibold text-ink">
                  这里还很安静。
                </h3>
                <p className="mt-2 text-sm leading-7 text-muted">
                  {filter === 'all'
                    ? '等第一张通过审核的明信片挂上来。也可以先从右边寄出一张。'
                    : `还没有通过审核的“${postcardIllustrations.find((item) => item.key === filter)?.label ?? '这张插画'}”。换一种插画看看，或者先寄一张。`}
                </p>
              </div>
            ) : (
              <>
                <div className="mt-5 grid gap-4 sm:grid-cols-2">
                  {postcards.map((postcard) => (
                    <article
                      key={postcard.id}
                      aria-label={`${postcard.nickname_snapshot} 从${postcard.city}寄来的明信片`}
                      className="overflow-hidden rounded-card border border-line bg-paper shadow-paper"
                    >
                      <PostcardArt
                        illustrationKey={postcard.illustration_key}
                        className="h-auto w-full"
                      />
                      <div className="p-4 sm:p-5">
                        <div className="flex flex-wrap items-baseline justify-between gap-2">
                          <h3 className="font-display text-xl leading-snug font-semibold text-ink">
                            {postcard.nickname_snapshot}
                          </h3>
                          <p className="text-xs leading-5 text-muted">
                            来自 {postcard.city}
                          </p>
                        </div>
                        <p className="mt-2 text-[1.02rem] leading-8 break-words whitespace-pre-wrap text-ink">
                          {postcard.message}
                        </p>
                        <p className="mt-3 text-xs leading-5 text-muted">
                          {formatWallDate(postcard.created_at)}
                        </p>
                      </div>
                    </article>
                  ))}
                </div>
                {moreError ? (
                  <div role="alert" className="mt-4 rounded-card border border-line bg-paper p-4">
                    <p className="text-sm leading-7 text-danger">{moreError}</p>
                    <button
                      type="button"
                      onClick={() => void loadMore()}
                      className={buttonClassName({ variant: 'secondary', size: 'sm', className: 'mt-3' })}
                    >
                      再试一次
                    </button>
                  </div>
                ) : null}
                {hasMore ? (
                  <button
                    type="button"
                    onClick={() => void loadMore()}
                    disabled={loadingMore}
                    className={buttonClassName({ variant: 'secondary', className: 'mt-4' })}
                  >
                    {loadingMore ? '正在拿下一叠…' : '再拿一些明信片'}
                  </button>
                ) : (
                  <p className="mt-4 text-sm leading-7 text-muted">已经看到这里了。</p>
                )}
              </>
            )}
          </section>

          <section
            aria-label="寄一张明信片"
            className="rounded-card border border-line bg-paper p-5 shadow-paper sm:p-7"
          >
            <p className="text-sm leading-6 font-medium text-leaf">寄给公开墙</p>
            <h2 className="mt-1 font-display text-2xl leading-snug font-semibold text-ink">
              写一张小荔枝明信片
            </h2>
            <p className="mt-2 text-sm leading-7 text-muted">
              提交后先进入审核，不会立刻公开；通过后，大家才能在左边看到。
            </p>

            <form onSubmit={submitPostcard} noValidate className="mt-5">
              <label htmlFor="postcard-nickname" className="block text-sm leading-6 font-medium text-ink">
                称呼
              </label>
              <input
                id="postcard-nickname"
                value={nickname}
                onChange={(event) => setNickname(event.target.value)}
                autoComplete="nickname"
                placeholder="一位朋友"
                className="mt-1.5 min-h-11 w-full rounded-[14px] border border-line-strong bg-canvas px-3.5 text-base text-ink placeholder:text-muted"
              />
              <p className="mt-1 text-xs leading-5 text-muted">1～20 字，留空会用“一位朋友”。</p>

              <label htmlFor="postcard-city" className="mt-4 block text-sm leading-6 font-medium text-ink">
                你所在或想念的城市
              </label>
              <input
                id="postcard-city"
                value={city}
                onChange={(event) => setCity(event.target.value)}
                autoComplete="address-level2"
                placeholder="比如：杭州"
                maxLength={POSTCARD_CITY_MAX_LENGTH}
                className="mt-1.5 min-h-11 w-full rounded-[14px] border border-line-strong bg-canvas px-3.5 text-base text-ink placeholder:text-muted"
              />
              <p className="mt-1 text-xs leading-5 text-muted">
                手动写就好，不需要位置权限或精确地址。最多 {POSTCARD_CITY_MAX_LENGTH} 字。
              </p>

              <fieldset className="mt-4">
                <legend className="text-sm leading-6 font-medium text-ink">
                  选一张原创插画
                </legend>
                <div className="mt-2 grid grid-cols-2 gap-2.5">
                  {postcardIllustrations.map((illustration) => (
                    <label
                      key={illustration.key}
                      className={`block cursor-pointer overflow-hidden rounded-[16px] border transition-colors ${
                        illustrationKey === illustration.key
                          ? 'border-lychee bg-lychee-soft'
                          : 'border-line-strong bg-paper hover:border-lychee'
                      }`}
                    >
                      <input
                        type="radio"
                        name="postcard-illustration"
                        value={illustration.key}
                        checked={illustrationKey === illustration.key}
                        onChange={() => setIllustrationKey(illustration.key)}
                        className="sr-only"
                      />
                      <PostcardArt
                        illustrationKey={illustration.key}
                        decorative
                        className="h-auto w-full"
                      />
                      <span className="block px-3 pt-2 text-sm leading-6 font-medium text-ink">
                        {illustration.label}
                      </span>
                      <span className="block px-3 pb-2.5 text-xs leading-5 text-muted">
                        {illustration.description}
                      </span>
                    </label>
                  ))}
                </div>
              </fieldset>

              <div className="mt-4 flex items-end justify-between gap-2">
                <label htmlFor="postcard-message" className="text-sm leading-6 font-medium text-ink">
                  一句短问候
                </label>
                <span
                  id="postcard-message-count"
                  className={`text-xs leading-5 ${messageCount > POSTCARD_MESSAGE_MAX_LENGTH ? 'text-danger' : 'text-muted'}`}
                >
                  {messageCount} / {POSTCARD_MESSAGE_MAX_LENGTH}
                </span>
              </div>
              <textarea
                id="postcard-message"
                value={message}
                onChange={(event) => setMessage(event.target.value)}
                rows={3}
                aria-describedby="postcard-message-count"
                placeholder="愿你今天也有一点点开心。"
                className="mt-1.5 w-full rounded-[16px] border border-line-strong bg-canvas px-3.5 py-2.5 text-base leading-7 text-ink placeholder:text-muted"
              />

              {submitError ? (
                <p role="alert" className="mt-3 text-sm leading-7 text-danger">
                  {submitError}
                </p>
              ) : null}
              {submitNotice ? (
                <p
                  role="status"
                  className="mt-3 rounded-[14px] border border-line bg-paper-deep px-3.5 py-2.5 text-sm leading-7 text-ink"
                >
                  {submitNotice}
                </p>
              ) : null}
              <button
                type="submit"
                disabled={submitting}
                className={buttonClassName({ variant: 'primary', className: 'mt-4 w-full sm:w-auto' })}
              >
                {submitting ? '正在放进明信片叠…' : '把明信片送去审核'}
              </button>
            </form>

            <p className="mt-4 text-xs leading-6 text-muted">
              明信片会公开显示你的昵称、城市、内置插画、问候和北京时间。请不要写能认出你或别人的敏感信息。
            </p>
          </section>
        </div>

        <OwnPostcards refreshKey={ownRefreshKey} />
      </div>
    </div>
  )
}

function OwnPostcards({ refreshKey }: { refreshKey: number }) {
  const { supabase, user, loading } = useSupabaseSession()
  const [postcards, setPostcards] = useState<PostcardRecord[]>([])
  const [fetchState, setFetchState] = useState<'idle' | 'loading' | 'ready' | 'error'>('idle')
  const [error, setError] = useState('')
  const [retryKey, setRetryKey] = useState(0)

  useEffect(() => {
    if (!supabase || !user) {
      setPostcards([])
      setFetchState('idle')
      setError('')
      return
    }
    let active = true
    setFetchState('loading')
    setError('')
    supabase
      .from('postcards')
      .select('*')
      .eq('author_id', user.id)
      .order('created_at', { ascending: false })
      .limit(50)
      .then(({ data, error: fetchError }) => {
        if (!active) return
        if (fetchError) {
          setError(describeBackendError(fetchError))
          setFetchState('error')
          return
        }
        setPostcards((data ?? []) as PostcardRecord[])
        setFetchState('ready')
      })
    return () => {
      active = false
    }
  }, [refreshKey, retryKey, supabase, user])

  return (
    <section
      aria-label="我寄出的明信片与审核状态"
      className="mt-8 rounded-card border border-line bg-paper p-5 shadow-paper sm:p-8"
    >
      <p className="text-sm leading-6 font-medium text-leaf">只有你看得到自己的这一份</p>
      <h2 className="mt-1 font-display text-2xl leading-snug font-semibold text-ink">
        我寄出的明信片
      </h2>
      <p className="mt-2 max-w-2xl text-sm leading-7 text-muted">
        待审核、已通过、未通过和被隐藏的记录都会留在这里。只有你和小荔枝能看到待审核或未通过的那一张。
      </p>

      {loading ? (
        <p className="mt-5 text-sm leading-7 text-muted">正在翻看你的明信片…</p>
      ) : !user ? (
        <p className="mt-5 text-sm leading-7 text-muted">
          寄出第一张明信片后，这里会显示你的待审核、已通过和未通过记录。
        </p>
      ) : fetchState === 'error' ? (
        <div role="alert" className="mt-5 rounded-[18px] border border-line bg-paper-deep p-4">
          <p className="text-sm leading-7 text-danger">{error}</p>
          <button
            type="button"
            onClick={() => setRetryKey((value) => value + 1)}
            className="mt-3 inline-flex min-h-11 items-center rounded-button border border-line-strong px-4 text-sm font-medium text-ink"
          >
            再试一次
          </button>
        </div>
      ) : fetchState === 'loading' ? (
        <p className="mt-5 text-sm leading-7 text-muted">正在翻看你的明信片…</p>
      ) : postcards.length === 0 ? (
        <p className="mt-5 text-sm leading-7 text-muted">
          还没寄出过明信片。选一张喜欢的插画，写一句问候吧。
        </p>
      ) : (
        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          {postcards.map((postcard) => (
            <article
              key={postcard.id}
              className="rounded-[18px] border border-line bg-paper-deep p-4"
              aria-label={`我寄出的明信片：${postcard.city}`}
            >
              <div className="flex items-start gap-3">
                <PostcardArt
                  illustrationKey={illustrationKeyOrDefault(postcard.illustration_key)}
                  decorative
                  className="h-20 w-32 shrink-0 rounded-[10px]"
                />
                <div className="min-w-0 flex-1">
                  <span
                    className={`inline-flex rounded-tag px-2.5 py-1 text-xs leading-5 font-medium ${wallStatusChipClass(postcard.status)}`}
                  >
                    {wallStatusLabel(postcard.status)}
                  </span>
                  <p className="mt-1.5 text-sm leading-6 font-medium text-ink">
                    来自 {postcard.city}
                  </p>
                  <p className="mt-0.5 text-xs leading-5 text-muted">
                    {formatWallDate(postcard.created_at)}
                  </p>
                </div>
              </div>
              <p className="mt-3 text-sm leading-7 break-words whitespace-pre-wrap text-ink">
                {postcard.message}
              </p>
            </article>
          ))}
        </div>
      )}
    </section>
  )
}

function illustrationKeyOrDefault(value: string): PostcardIllustrationKey {
  return isPostcardIllustrationKey(value) ? value : 'orchard_morning'
}
