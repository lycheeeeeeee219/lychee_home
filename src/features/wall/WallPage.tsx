import { BookhouseBackLink } from '../../components/layout/BookhouseBackLink.tsx'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { BackendUnavailable } from '../../components/backend/BackendUnavailable'
import { buttonClassName } from '../../components/ui'
import { readVisitorMemory } from '../../lib/storage'
import { describeBackendError, isBackendConfigured } from '../../lib/supabase'
import { usePageTitle } from '../../lib/usePageTitle'
import { useSupabaseSession } from '../../lib/useSupabaseSession'
import {
  WALL_BODY_MAX_LENGTH,
  WALL_KIND_META,
  WALL_PAGE_SIZE,
  countWallChars,
  newClientToken,
  normalizeWallText,
  readWallDraft,
  validateWallBody,
  validateWallNickname,
  wallKindOrder,
  wallNickname,
  writeWallDraft,
  type WallKind,
  type WallPostRecord,
} from '../../lib/wall'
import { ensureAnonymousSession } from '../../lib/supabase'
import { OwnWallPosts, WallPostItem } from './OwnWallPosts'

type SubmitKind = Exclude<WallKind, 'topic'>
type FilterKind = 'all' | WallKind

const submitKinds: readonly SubmitKind[] = ['praise', 'happy', 'vent']

export function WallPage() {
  usePageTitle('夸夸与话题留言墙')
  const { supabase } = useSupabaseSession()
  const [filter, setFilter] = useState<FilterKind>('all')
  const [posts, setPosts] = useState<WallPostRecord[]>([])
  const [feedState, setFeedState] = useState<'loading' | 'ready' | 'error'>('loading')
  const [feedError, setFeedError] = useState('')
  const [hasMore, setHasMore] = useState(false)
  const [loadingMore, setLoadingMore] = useState(false)
  const [moreError, setMoreError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)

  const [draftSeed] = useState(() => readWallDraft())
  const [kind, setKind] = useState<SubmitKind>(() =>
    draftSeed && draftSeed.kind !== 'topic' ? draftSeed.kind : 'praise',
  )
  const [nickname, setNickname] = useState(
    () => draftSeed?.nickname ?? readVisitorMemory().nickname ?? '',
  )
  const [body, setBody] = useState(() => draftSeed?.body ?? '')
  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState('')
  const [submitNotice, setSubmitNotice] = useState('')
  const [ownRefreshKey, setOwnRefreshKey] = useState(0)
  const requestRef = useRef<{ body: string; kind: SubmitKind; nickname: string; token: string } | null>(
    null,
  )

  useEffect(() => {
    writeWallDraft({ kind, nickname, body })
  }, [body, kind, nickname])

  useEffect(() => {
    if (!supabase) return
    let active = true
    setFeedState('loading')
    setFeedError('')
    setMoreError('')
    let query = supabase.from('wall_posts').select('*').eq('status', 'approved')
    if (filter !== 'all') query = query.eq('kind', filter)
    query
      .order('created_at', { ascending: false })
      .range(0, WALL_PAGE_SIZE)
      .then(({ data, error }) => {
        if (!active) return
        if (error) {
          setFeedError(describeBackendError(error))
          setFeedState('error')
          return
        }
        const rows = (data ?? []) as WallPostRecord[]
        setPosts(rows.slice(0, WALL_PAGE_SIZE))
        setHasMore(rows.length > WALL_PAGE_SIZE)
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
    let query = supabase.from('wall_posts').select('*').eq('status', 'approved')
    if (filter !== 'all') query = query.eq('kind', filter)
    const from = posts.length
    const { data, error } = await query
      .order('created_at', { ascending: false })
      .range(from, from + WALL_PAGE_SIZE)
    if (error) {
      setMoreError(describeBackendError(error))
      setLoadingMore(false)
      return
    }
    const rows = (data ?? []) as WallPostRecord[]
    setPosts((previous) => {
      const seen = new Set(previous.map((post) => post.id))
      return [...previous, ...rows.filter((post) => !seen.has(post.id)).slice(0, WALL_PAGE_SIZE)]
    })
    setHasMore(rows.length > WALL_PAGE_SIZE)
    setLoadingMore(false)
  }

  async function submitPost(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!supabase || submitting) return
    setSubmitError('')
    setSubmitNotice('')

    const cleanNickname = wallNickname(nickname)
    const nicknameError = validateWallNickname(cleanNickname)
    if (nicknameError) {
      setSubmitError(nicknameError)
      return
    }
    const cleanBody = normalizeWallText(body)
    const bodyError = validateWallBody(cleanBody)
    if (bodyError) {
      setSubmitError(bodyError)
      return
    }

    setSubmitting(true)
    try {
      const session = await ensureAnonymousSession(supabase)
      const previous = requestRef.current
      const request =
        previous &&
        previous.body === cleanBody &&
        previous.kind === kind &&
        previous.nickname === cleanNickname
          ? previous
          : { body: cleanBody, kind, nickname: cleanNickname, token: newClientToken() }
      requestRef.current = request

      const inserted = await supabase
        .from('wall_posts')
        .insert({
          author_id: session.user.id,
          nickname_snapshot: cleanNickname,
          kind,
          topic_slug: null,
          body: cleanBody,
          status: 'pending',
          client_token: request.token,
        })
        .select('id')
        .single()
      let saveError = inserted.error
      if (saveError?.code === '23505') {
        // 上一次请求其实已经成功、只是响应丢了：用同一个 client_token 找回那条记录，不重复提交。
        const existing = await supabase
          .from('wall_posts')
          .select('id')
          .eq('author_id', session.user.id)
          .eq('client_token', request.token)
          .maybeSingle()
        if (existing.data) saveError = null
      }
      if (saveError) throw saveError
      requestRef.current = null
      setBody('')
      setSubmitNotice('已经放进待审核的小篮子。等小荔枝看到后，就会挂出来。')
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
        eyebrow="夸夸 / 话题留言墙"
        title="夸夸与话题留言墙"
        description="想夸夸小荔枝、分享开心事或轻轻吐槽，可以在这里留一句。公开的内容都会先经过小荔枝审核。"
      />
    )
  }

  const activeMeta = WALL_KIND_META[kind]
  const bodyCount = countWallChars(normalizeWallText(body))

  return (
    <div className="page-shell pt-5 pb-16 sm:pt-7 sm:pb-20 lg:pt-8 lg:pb-24">
      <div className="mx-auto max-w-[60rem]">
        <BookhouseBackLink />

        <header className="mt-3 sm:mt-4">
          <p className="text-sm leading-6 font-medium text-leaf">夸夸 / 话题留言墙</p>
          <h1 className="mt-2 font-display text-[clamp(2rem,7.5vw,3rem)] leading-[1.2] font-semibold tracking-[0.01em] text-ink">
            把想说的话，轻轻挂在这里。
          </h1>
          <p className="mt-4 max-w-2xl text-[1.02rem] leading-8 text-muted">
            公开墙上只展示小荔枝审核通过的内容。新留言会先待审核，朋友可以在下面看到自己的记录和状态。这里不提供图片上传，文字都会当纯文本显示。
          </p>
          <div className="mt-4 flex flex-wrap gap-3">
            <Link to="/topics" className={buttonClassName({ variant: 'secondary', size: 'sm' })}>
              看看今天的今日话题
            </Link>
          </div>
        </header>

        <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,1.08fr)_minmax(22rem,0.92fr)] lg:items-start">
          <section aria-label="公开留言墙">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <p className="text-sm leading-6 font-medium text-leaf">已经挂出来的</p>
                <h2 className="mt-1 font-display text-2xl leading-snug font-semibold text-ink">
                  公开留言墙
                </h2>
              </div>
              <div role="group" aria-label="按留言类型筛选" className="flex flex-wrap gap-2">
                {(['all', ...wallKindOrder] as FilterKind[]).map((value) => (
                  <button
                    key={value}
                    type="button"
                    aria-pressed={filter === value}
                    onClick={() => setFilter(value)}
                    className={`inline-flex min-h-11 items-center rounded-button border px-3.5 text-sm font-medium transition-colors ${
                      filter === value
                        ? 'border-lychee bg-lychee text-on-lychee'
                        : 'border-line-strong bg-paper text-ink hover:border-lychee'
                    }`}
                  >
                    {value === 'all' ? '全部' : WALL_KIND_META[value].label}
                  </button>
                ))}
              </div>
            </div>

            {feedState === 'loading' ? (
              <p className="mt-5 rounded-card border border-line bg-paper p-5 text-sm leading-7 text-muted shadow-paper">
                正在看看墙上有哪些话…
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
            ) : posts.length === 0 ? (
              <div className="mt-5 rounded-card border border-line bg-paper p-5 shadow-paper sm:p-8">
                <h3 className="font-display text-2xl leading-snug font-semibold text-ink">
                  这里还很安静。
                </h3>
                <p className="mt-2 text-sm leading-7 text-muted">
                  {filter === 'all'
                    ? '等第一条通过审核的留言挂上来。也可以先从右边写下你的那一句。'
                    : `还没有通过审核的“${WALL_KIND_META[filter].label}”。换一种类型看看，或者先写一条。`}
                </p>
              </div>
            ) : (
              <>
                <div className="mt-5 grid gap-3">
                  {posts.map((post) => (
                    <WallPostItem key={post.id} post={post} />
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
                    {loadingMore ? '正在拿下一页…' : '再拿一些留言'}
                  </button>
                ) : (
                  <p className="mt-4 text-sm leading-7 text-muted">已经看到这里了。</p>
                )}
              </>
            )}
          </section>

          <section
            aria-label="写一条留言"
            className="rounded-card border border-line bg-paper p-5 shadow-paper sm:p-7"
          >
            <p className="text-sm leading-6 font-medium text-leaf">写给公开墙</p>
            <h2 className="mt-1 font-display text-2xl leading-snug font-semibold text-ink">
              留一句轻轻的话
            </h2>
            <p className="mt-2 text-sm leading-7 text-muted">
              提交后先进入审核，不会立刻公开；小荔枝通过后，大家才会在左边看到。
            </p>

            <form onSubmit={submitPost} noValidate className="mt-5">
              <fieldset>
                <legend className="text-sm leading-6 font-medium text-ink">
                  想放进哪一格？
                </legend>
                <div className="mt-2 grid gap-2 sm:grid-cols-3">
                  {submitKinds.map((value) => {
                    const meta = WALL_KIND_META[value]
                    return (
                      <label
                        key={value}
                        className={`flex min-h-11 cursor-pointer items-center justify-center gap-1.5 rounded-button border px-3 text-center text-sm leading-5 font-medium transition-colors ${
                          kind === value
                            ? 'border-lychee bg-lychee-soft text-ink'
                            : 'border-line-strong bg-paper text-ink'
                        }`}
                      >
                        <input
                          type="radio"
                          name="wall-kind"
                          value={value}
                          checked={kind === value}
                          onChange={() => setKind(value)}
                          className="sr-only"
                        />
                        <span aria-hidden="true" className="font-display">
                          {meta.glyph}
                        </span>
                        {meta.label}
                      </label>
                    )
                  })}
                </div>
              </fieldset>
              <p className="mt-2 text-sm leading-7 text-muted">{activeMeta.intro}</p>

              <label htmlFor="wall-nickname" className="mt-4 block text-sm leading-6 font-medium text-ink">
                大家怎么称呼你？
              </label>
              <input
                id="wall-nickname"
                value={nickname}
                onChange={(event) => setNickname(event.target.value)}
                autoComplete="nickname"
                placeholder="一位朋友"
                className="mt-1.5 min-h-11 w-full rounded-[14px] border border-line-strong bg-canvas px-3.5 text-base text-ink placeholder:text-muted"
              />
              <p className="mt-1 text-xs leading-5 text-muted">1～20 字，留空会用“一位朋友”。</p>

              <div className="mt-4 flex items-end justify-between gap-2">
                <label htmlFor="wall-body" className="text-sm leading-6 font-medium text-ink">
                  想说的话
                </label>
                <span
                  id="wall-body-count"
                  className={`text-xs leading-5 ${bodyCount > WALL_BODY_MAX_LENGTH ? 'text-danger' : 'text-muted'}`}
                >
                  {bodyCount} / {WALL_BODY_MAX_LENGTH}
                </span>
              </div>
              <textarea
                id="wall-body"
                value={body}
                onChange={(event) => setBody(event.target.value)}
                rows={4}
                aria-describedby="wall-body-count"
                placeholder="一句也行，几行也可以。不要写密码、身份证号等敏感信息。"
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
                {submitting ? '正在放进小篮子…' : '把留言送去审核'}
              </button>
            </form>

            <p className="mt-4 text-xs leading-6 text-muted">
              留言会公开显示你的昵称、正文、类型和北京时间。请不要写能认出你或别人的敏感信息。
            </p>
          </section>
        </div>

        <OwnWallPosts refreshKey={ownRefreshKey} />
      </div>
    </div>
  )
}
