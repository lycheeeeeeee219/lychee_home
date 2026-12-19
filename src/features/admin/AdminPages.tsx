import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { BackendUnavailable } from '../../components/backend/BackendUnavailable'
import { Button, buttonClassName, Dialog } from '../../components/ui'
import { moodById } from '../../content/moods'
import {
  formatLetterDate,
  letterStatusLabel,
  LETTER_REPLY_MAX_LENGTH,
  validateReplyInput,
  type LetterRecord,
  type LetterReplyRecord,
} from '../../lib/letters'
import { describeBackendError, isBackendConfigured } from '../../lib/supabase'
import { usePageTitle } from '../../lib/usePageTitle'
import { useAdminStatus, type AdminCheckState } from './useAdminStatus'

interface HugRecord {
  id: string
  author_id: string
  kind: 'hug' | 'lychee'
  created_at: string
  handled_by: string | null
  handled_at: string | null
}

function BackLink({ to, children }: { to: string; children: string }) {
  return (
    <Link
      to={to}
      className="inline-flex min-h-11 items-center gap-1.5 rounded-md pr-2 text-sm text-muted transition-colors hover:text-ink"
    >
      <span aria-hidden="true">←</span>
      {children}
    </Link>
  )
}

function AdminGate({ state, error }: { state: AdminCheckState; error: string }) {
  if (state === 'checking' || state === 'idle') {
    return <p className="mt-8 text-sm leading-7 text-muted">正在确认主人身份…</p>
  }
  if (state === 'error') {
    return (
      <div role="alert" className="mt-6 rounded-card border border-line bg-paper p-5 shadow-paper">
        <p className="text-sm leading-7 text-danger">{error || '暂时无法确认管理员身份。'}</p>
        <Link to="/admin/login" className={buttonClassName({ variant: 'secondary', className: 'mt-4' })}>
          重新登录
        </Link>
      </div>
    )
  }
  return null
}

export function AdminLoginPage() {
  usePageTitle('主人登录')
  const { supabase, user, loading, adminState } = useAdminStatus()
  const [email, setEmail] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (submitting || !supabase) return
    const clean = email.trim()
    if (!/^\S+@\S+\.\S+$/.test(clean)) {
      setError('请写一个可以收信的邮箱。')
      return
    }
    setSubmitting(true)
    setError('')
    setNotice('')
    try {
      const { error: signInError } = await supabase.auth.signInWithOtp({
        email: clean,
        options: { emailRedirectTo: `${window.location.origin}/admin` },
      })
      if (signInError) {
        setError(describeBackendError(signInError))
        return
      }
      setNotice('如果这个邮箱在主人白名单里，登录链接就会寄到它。请检查收件箱和垃圾邮件。')
    } catch (loginError) {
      setError(describeBackendError(loginError))
    } finally {
      setSubmitting(false)
    }
  }

  if (!isBackendConfigured) {
    return (
      <BackendUnavailable
        eyebrow="主人后台"
        title="主人登录"
        description="这里只给小荔枝本人。朋友使用的匿名身份不需要邮箱，也进不来主人后台。"
      />
    )
  }

  return (
    <div className="page-shell pt-5 pb-16 sm:pt-7 sm:pb-20 lg:pt-8 lg:pb-24">
      <div className="mx-auto max-w-2xl">
        <BackLink to="/">回到小屋</BackLink>
        <header className="mt-3 sm:mt-4">
          <p className="text-sm leading-6 font-medium text-leaf">主人后台 · 仅小荔枝本人</p>
          <h1 className="mt-2 font-display text-[clamp(2rem,7.5vw,3rem)] leading-[1.2] font-semibold text-ink">
            主人登录
          </h1>
          <p className="mt-4 text-[1.02rem] leading-8 text-muted">
            用邮箱收一封登录链接。管理员身份会由数据库白名单检查，前端填写谁的邮箱都不算数。
          </p>
        </header>

        <section className="mt-7 rounded-card border border-line bg-paper p-5 shadow-paper sm:p-8">
          {loading ? (
            <p className="text-sm leading-7 text-muted">正在检查登录状态…</p>
          ) : user && adminState === 'admin' ? (
            <div>
              <p className="text-sm leading-7 text-ink">已经以小荔枝主人身份登录。</p>
              <Link to="/admin" className={buttonClassName({ variant: 'primary', className: 'mt-3' })}>
                进入后台
              </Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit} noValidate aria-label="主人邮箱登录">
              <label htmlFor="admin-email" className="text-sm font-medium text-ink">
                小荔枝的邮箱
              </label>
              <p className="mt-0.5 text-sm leading-6 text-muted">
                建议用只属于主人的浏览器或单独配置文件登录，别把匿名朋友身份和主人身份混在一起。
              </p>
              <div className="mt-2 flex flex-col gap-2.5 sm:flex-row">
                <input
                  id="admin-email"
                  type="email"
                  value={email}
                  onChange={(event) => {
                    setEmail(event.target.value)
                    if (error) setError('')
                  }}
                  autoComplete="email"
                  inputMode="email"
                  placeholder="name@example.com"
                  aria-invalid={error ? true : undefined}
                  className="h-12 min-w-0 flex-1 rounded-button border border-line-strong bg-canvas px-4 text-base text-ink placeholder:text-muted focus:border-leaf"
                />
                <Button type="submit" variant="primary" loading={submitting}>
                  发送登录链接
                </Button>
              </div>
              {error ? (
                <p role="alert" className="mt-2 text-sm leading-7 text-danger">
                  {error}
                </p>
              ) : null}
              {notice ? (
                <p role="status" className="mt-2 text-sm leading-7 text-ink">
                  {notice}
                </p>
              ) : null}
              <p className="mt-4 text-sm leading-7 text-muted">
                登录链接会回到本页的 /admin。若已经登录，但数据库提示你还不在白名单里，需要使用 SETUP.md 里的管理员 UUID 步骤，将这一步交给有 SQL 权限的人完成。
              </p>
            </form>
          )}
        </section>
      </div>
    </div>
  )
}

function AdminBoundary({
  title,
  eyebrow,
  description,
}: {
  title: string
  eyebrow: string
  description: string
}) {
  return (
    <BackendUnavailable eyebrow={eyebrow} title={title} description={description} />
  )
}

export function AdminHomePage() {
  usePageTitle('主人后台')
  const { user, loading, adminState, adminError } = useAdminStatus()

  if (!isBackendConfigured) {
    return (
      <AdminBoundary
        eyebrow="主人后台"
        title="主人后台"
        description="后台可以查看小荔枝信箱、抱抱和后续的审核内容。它只对数据库白名单里的主人开放。"
      />
    )
  }

  return (
    <div className="page-shell pt-5 pb-16 sm:pt-7 sm:pb-20 lg:pt-8 lg:pb-24">
      <div className="mx-auto max-w-[52rem]">
        <BackLink to="/">回到小屋</BackLink>
        <header className="mt-3 sm:mt-4">
          <p className="text-sm leading-6 font-medium text-leaf">主人后台</p>
          <h1 className="mt-2 font-display text-[clamp(2rem,7.5vw,3rem)] leading-[1.2] font-semibold text-ink">
            主人后台
          </h1>
          <p className="mt-4 text-[1.02rem] leading-8 text-muted">
            这里不是普通朋友能进来的地方。每个查询和操作都会再经过数据库的 RLS 与管理员函数检查。
          </p>
        </header>

        {loading || (user && adminState === 'checking') ? (
          <p className="mt-8 text-sm leading-7 text-muted">正在确认主人身份…</p>
        ) : !user ? (
          <section className="mt-7 rounded-card border border-line bg-paper p-5 shadow-paper sm:p-8">
            <h2 className="font-display text-2xl font-semibold text-ink">需要先登录</h2>
            <p className="mt-2 text-sm leading-7 text-muted">请用主人邮箱接收登录链接。</p>
            <Link to="/admin/login" className={buttonClassName({ variant: 'primary', className: 'mt-4' })}>
              去主人登录
            </Link>
          </section>
        ) : adminState === 'error' ? (
          <AdminGate state={adminState} error={adminError} />
        ) : adminState === 'not-admin' ? (
          <section className="mt-7 rounded-card border border-line bg-paper p-5 shadow-paper sm:p-8">
            <p className="rounded-tag inline-flex bg-honey-soft px-2.5 py-1 text-xs leading-5 font-medium text-on-honey-soft">
              还不是主人账号
            </p>
            <h2 className="mt-3 font-display text-2xl font-semibold text-ink">
              这个账号不在主人白名单里
            </h2>
            <p className="mt-2 text-sm leading-7 text-muted">
              请把下面这串用户 UUID 交给有数据库权限的人，在 Supabase 的 SQL Editor 里按 SETUP.md 加进 admin_users。不要发送密码或 service_role key。
            </p>
            <code className="mt-3 block rounded-[14px] border border-line bg-canvas p-3 text-xs leading-6 break-all text-ink">
              {user.id}
            </code>
            <Link to="/admin/login" className={buttonClassName({ variant: 'secondary', className: 'mt-4' })}>
              换一个邮箱登录
            </Link>
          </section>
        ) : adminState === 'admin' ? (
          <div className="mt-7 grid gap-4 sm:grid-cols-2">
            <Link
              to="/admin/inbox"
              className="block rounded-card border border-line bg-paper p-5 no-underline shadow-paper transition-colors hover:border-line-strong sm:p-6"
            >
              <p className="text-sm leading-6 font-medium text-leaf">信件与小心意</p>
              <h2 className="mt-1 font-display text-2xl font-semibold text-ink">去收件箱</h2>
              <p className="mt-2 text-sm leading-7 text-muted">
                看朋友寄来的信、回信、标记已看过，也收下安静模式送来的抱抱。
              </p>
            </Link>
            <Link
              to="/admin/wall"
              className="block rounded-card border border-line bg-paper p-5 no-underline shadow-paper transition-colors hover:border-line-strong sm:p-6"
            >
              <p className="text-sm leading-6 font-medium text-leaf">公开内容</p>
              <h2 className="mt-1 font-display text-2xl font-semibold text-ink">审核留言与明信片</h2>
              <p className="mt-2 text-sm leading-7 text-muted">
                逐条通过、驳回或隐藏留言、今日话题回答和明信片。待审核的内容在公开墙上还看不到。
              </p>
            </Link>
            <Link
              to="/admin/tree"
              className="block rounded-card border border-line bg-paper p-5 no-underline shadow-paper transition-colors hover:border-line-strong sm:p-6"
            >
              <p className="text-sm leading-6 font-medium text-leaf">共同荔枝树</p>
              <h2 className="mt-1 font-display text-2xl font-semibold text-ink">管理树上的愿望</h2>
              <p className="mt-2 text-sm leading-7 text-muted">
                查看所有果子，隐藏或删除不合适的愿望；作者仍可修改或取下自己的那颗。
              </p>
            </Link>
            <Link
              to="/admin/capsules"
              className="block rounded-card border border-line bg-paper p-5 no-underline shadow-paper transition-colors hover:border-line-strong sm:p-6"
            >
              <p className="text-sm leading-6 font-medium text-leaf">时空糖罐</p>
              <h2 className="mt-1 font-display text-2xl font-semibold text-ink">已解锁的小荔枝糖罐</h2>
              <p className="mt-2 text-sm leading-7 text-muted">
                只通过数据库受控函数读取到了时间、且写给小荔枝的信。没有偷看未解锁糖罐的入口。
              </p>
            </Link>
            <Link
              to="/admin/content"
              className="block rounded-card border border-line bg-paper p-5 no-underline shadow-paper transition-colors hover:border-line-strong sm:p-6"
            >
              <p className="text-sm leading-6 font-medium text-leaf">内容维护</p>
              <h2 className="mt-1 font-display text-2xl font-semibold text-ink">维护盲盒与声音文字</h2>
              <p className="mt-2 text-sm leading-7 text-muted">
                修改盲盒 9 条显示文字，以及声音角落的雨声 / 主人声音展示位文案；不新增图片、不上传音频。
              </p>
            </Link>
            <Link
              to="/admin/games"
              className="block rounded-card border border-line bg-paper p-5 no-underline shadow-paper transition-colors hover:border-line-strong sm:p-6"
            >
              <p className="text-sm leading-6 font-medium text-leaf">游戏角</p>
              <h2 className="mt-1 font-display text-2xl font-semibold text-ink">小屋榜管理</h2>
              <p className="mt-2 text-sm leading-7 text-muted">
                查看全部成绩（含隐藏），按游戏 / 难度筛选，隐藏、恢复或删除不合适的记录。
              </p>
            </Link>
          </div>
        ) : null}
      </div>
    </div>
  )
}

export function AdminInboxPage() {
  usePageTitle('信箱与小心意')
  const navigate = useNavigate()
  const { supabase, user, loading, adminState, adminError } = useAdminStatus()
  const [letters, setLetters] = useState<LetterRecord[]>([])
  const [replies, setReplies] = useState<LetterReplyRecord[]>([])
  const [hugs, setHugs] = useState<HugRecord[]>([])
  const [fetchState, setFetchState] = useState<'idle' | 'loading' | 'ready' | 'error'>('idle')
  const [fetchError, setFetchError] = useState('')
  const [actionNotice, setActionNotice] = useState('')
  const [actionError, setActionError] = useState('')
  const [actionBusy, setActionBusy] = useState('')
  const [replyingTo, setReplyingTo] = useState<string | null>(null)
  const [replyDraft, setReplyDraft] = useState('')
  const [deleteTarget, setDeleteTarget] = useState<{ type: 'letter' | 'hug'; id: string } | null>(null)

  const loadInbox = useCallback(async () => {
    if (!supabase || !user || adminState !== 'admin') return
    setFetchState('loading')
    setFetchError('')
    const [letterResult, replyResult, hugResult] = await Promise.all([
      supabase.from('letters').select('*').order('created_at', { ascending: false }),
      supabase.from('letter_replies').select('*').order('created_at', { ascending: true }),
      supabase.from('hugs').select('*').order('created_at', { ascending: false }),
    ])
    const firstError = letterResult.error ?? replyResult.error ?? hugResult.error
    if (firstError) {
      setFetchError(describeBackendError(firstError))
      setFetchState('error')
      return
    }
    setLetters((letterResult.data ?? []) as LetterRecord[])
    setReplies((replyResult.data ?? []) as LetterReplyRecord[])
    setHugs((hugResult.data ?? []) as HugRecord[])
    setFetchState('ready')
  }, [adminState, supabase, user])

  useEffect(() => {
    if (adminState === 'admin') void loadInbox()
  }, [adminState, loadInbox])

  function clearActions() {
    setActionError('')
    setActionNotice('')
  }

  async function markLetterHandled(letterId: string) {
    if (!supabase || actionBusy) return
    setActionBusy(`letter-status-${letterId}`)
    clearActions()
    const { error } = await supabase.rpc('admin_set_letter_status', {
      p_letter_id: letterId,
      p_status: 'handled',
    })
    setActionBusy('')
    if (error) {
      setActionError(describeBackendError(error))
      return
    }
    setActionNotice('已把这封信标为看过。')
    await loadInbox()
  }

  async function submitReply(letterId: string) {
    if (!supabase || actionBusy) return
    const problem = validateReplyInput(replyDraft)
    if (problem) {
      setActionError(problem)
      return
    }
    setActionBusy(`letter-reply-${letterId}`)
    clearActions()
    const { error } = await supabase.rpc('admin_reply_to_letter', {
      p_letter_id: letterId,
      p_body: replyDraft.replace(/\r\n/g, '\n').trim(),
    })
    setActionBusy('')
    if (error) {
      setActionError(describeBackendError(error))
      return
    }
    setReplyingTo(null)
    setReplyDraft('')
    setActionNotice('回信已经放进信封。朋友下次打开这封信时就能看到。')
    await loadInbox()
  }

  async function markHugHandled(hugId: string) {
    if (!supabase || actionBusy) return
    setActionBusy(`hug-${hugId}`)
    clearActions()
    const { error } = await supabase.rpc('admin_mark_hug_handled', { p_hug_id: hugId })
    setActionBusy('')
    if (error) {
      setActionError(describeBackendError(error))
      return
    }
    setActionNotice('已经收下这份小心意，并标为处理过。')
    await loadInbox()
  }

  async function confirmDelete() {
    if (!supabase || !deleteTarget || actionBusy) return
    setActionBusy('delete')
    clearActions()
    const table = deleteTarget.type === 'letter' ? 'letters' : 'hugs'
    const { data, error } = await supabase.from(table).delete().eq('id', deleteTarget.id).select('id')
    setActionBusy('')
    if (error) {
      setActionError(describeBackendError(error))
      return
    }
    if (!data || data.length === 0) {
      setActionError('没有删掉任何东西。可能它已经不在数据库里，或者当前账号没有权限。')
      return
    }
    const wasLetter = deleteTarget.type === 'letter'
    setDeleteTarget(null)
    setActionNotice(wasLetter ? '信和回信已经删掉。' : '这条小心意已经删掉。')
    await loadInbox()
  }

  if (!isBackendConfigured) {
    return (
      <AdminBoundary
        eyebrow="主人后台 · 收件箱"
        title="信箱与小心意"
        description="这里会显示朋友寄来的信、回信和安静模式送来的抱抱。没有配置好后端之前不会显示假数据。"
      />
    )
  }

  return (
    <div className="page-shell pt-5 pb-16 sm:pt-7 sm:pb-20 lg:pt-8 lg:pb-24">
      <div className="mx-auto max-w-[58rem]">
        <BackLink to="/admin">回到后台总览</BackLink>
        <header className="mt-3 sm:mt-4">
          <p className="text-sm leading-6 font-medium text-leaf">主人后台 · 收件箱</p>
          <h1 className="mt-2 font-display text-[clamp(2rem,7.5vw,3rem)] leading-[1.2] font-semibold text-ink">
            信箱与小心意
          </h1>
          <p className="mt-4 max-w-2xl text-[1.02rem] leading-8 text-muted">
            信和抱抱只有你与写它的朋友能看到。回复会存在信的回信里；标记已处理和删除都会立刻影响朋友端。
          </p>
        </header>

        {loading || (user && adminState === 'checking') ? (
          <p className="mt-8 text-sm leading-7 text-muted">正在确认主人身份…</p>
        ) : !user ? (
          <section className="mt-7 rounded-card border border-line bg-paper p-5 shadow-paper sm:p-8">
            <h2 className="font-display text-2xl font-semibold text-ink">需要先登录主人账号</h2>
            <p className="mt-2 text-sm leading-7 text-muted">朋友不需要登录邮箱；这个入口只给主人。</p>
            <Link to="/admin/login" className={buttonClassName({ variant: 'primary', className: 'mt-4' })}>
              去主人登录
            </Link>
          </section>
        ) : adminState === 'error' ? (
          <AdminGate state={adminState} error={adminError} />
        ) : adminState === 'not-admin' ? (
          <section className="mt-7 rounded-card border border-line bg-paper p-5 shadow-paper sm:p-8">
            <h2 className="font-display text-2xl font-semibold text-ink">这个账号不在主人白名单里</h2>
            <p className="mt-2 text-sm leading-7 text-muted">
              请把后台总览里显示的用户 UUID 加进数据库的 admin_users，再回来。这里不会显示任何信件。
            </p>
            <button
              type="button"
              className={buttonClassName({ variant: 'secondary', className: 'mt-4' })}
              onClick={() => navigate('/admin')}
            >
              回到后台总览
            </button>
          </section>
        ) : adminState === 'admin' ? (
          <>
            <p role="status" aria-live="polite" className="mt-4 min-h-6 text-sm leading-7 text-ink">
              {actionNotice}
            </p>
            {actionError ? (
              <p role="alert" className="mt-2 rounded-[16px] border border-line bg-paper-deep px-3 py-2 text-sm leading-7 text-danger">
                {actionError}
              </p>
            ) : null}

            {fetchState === 'loading' && letters.length === 0 && hugs.length === 0 ? (
              <p className="mt-4 text-sm leading-7 text-muted">正在收好这些信和小心意…</p>
            ) : fetchState === 'error' ? (
              <div className="mt-4 rounded-card border border-line bg-paper p-5 shadow-paper">
                <p role="alert" className="text-sm leading-7 text-danger">{fetchError}</p>
                <button
                  type="button"
                  className={buttonClassName({ variant: 'secondary', className: 'mt-3' })}
                  onClick={() => void loadInbox()}
                >
                  再试一次
                </button>
              </div>
            ) : (
              <div className="mt-4 grid gap-6">
                <section aria-labelledby="admin-letters-title" className="rounded-card border border-line bg-paper p-5 shadow-paper sm:p-7">
                  <div className="flex flex-wrap items-end justify-between gap-2">
                    <div>
                      <p className="text-sm leading-6 font-medium text-leaf">朋友的来信</p>
                      <h2 id="admin-letters-title" className="mt-1 font-display text-2xl font-semibold text-ink">
                        {letters.length} 封信
                      </h2>
                    </div>
                    <button
                      type="button"
                      className={buttonClassName({ variant: 'quiet', size: 'sm' })}
                      onClick={() => void loadInbox()}
                      disabled={fetchState === 'loading'}
                    >
                      刷新
                    </button>
                  </div>
                  {letters.length === 0 ? (
                    <p className="mt-4 text-sm leading-7 text-muted">还没有朋友来信。这里不会用假信填满。</p>
                  ) : (
                    <ol className="mt-4 grid gap-4">
                      {letters.map((letter) => {
                        const letterReplies = replies.filter((reply) => reply.letter_id === letter.id)
                        const isNew = letter.status === 'new'
                        const draftOpen = replyingTo === letter.id
                        return (
                          <li key={letter.id} className="rounded-[20px] border border-line bg-canvas p-4 sm:p-5">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-display text-lg font-semibold text-ink">
                                {letter.nickname_snapshot || '一位朋友'}
                              </span>
                              <span className="rounded-tag bg-honey-soft px-2.5 py-1 text-xs leading-5 font-medium text-on-honey-soft">
                                {moodById[letter.mood_tag]?.label ?? '心情'}
                              </span>
                              <span className={`rounded-tag px-2.5 py-1 text-xs leading-5 font-medium ${isNew ? 'bg-paper-deep text-muted' : 'bg-leaf-soft text-leaf'}`}>
                                {letterStatusLabel(letter.status)}
                              </span>
                              <span className="ml-auto text-xs leading-5 text-muted">
                                {formatLetterDate(letter.created_at)}（北京时间）
                              </span>
                            </div>
                            <p className="mt-3 text-[0.98rem] leading-8 break-words whitespace-pre-wrap text-ink">
                              {letter.body}
                            </p>
                            {letterReplies.length > 0 ? (
                              <div className="mt-3 border-l-2 border-line pl-3">
                                {letterReplies.map((reply) => (
                                  <div key={reply.id} className="mb-2 last:mb-0">
                                    <p className="text-xs leading-5 text-muted">
                                      回信 · {formatLetterDate(reply.created_at)}（北京时间）
                                    </p>
                                    <p className="mt-0.5 text-sm leading-7 break-words whitespace-pre-wrap text-ink">
                                      {reply.body}
                                    </p>
                                  </div>
                                ))}
                              </div>
                            ) : null}

                            {draftOpen ? (
                              <div className="mt-3 rounded-[16px] border border-line bg-paper p-3">
                                <label htmlFor={`reply-${letter.id}`} className="text-sm font-medium text-ink">
                                  给小荔枝回信
                                </label>
                                <textarea
                                  id={`reply-${letter.id}`}
                                  value={replyDraft}
                                  onChange={(event) => setReplyDraft(event.target.value)}
                                  rows={4}
                                  maxLength={LETTER_REPLY_MAX_LENGTH}
                                  placeholder="回一两句就好。"
                                  className="mt-2 w-full resize-y rounded-button border border-line-strong bg-canvas px-3 py-2 text-base leading-7 text-ink placeholder:text-muted focus:border-leaf"
                                />
                                <p className="mt-1 text-right text-xs text-muted">
                                  {replyDraft.length} / {LETTER_REPLY_MAX_LENGTH} 字
                                </p>
                                <div className="mt-2 flex flex-col gap-2 sm:flex-row">
                                  <Button
                                    type="button"
                                    variant="primary"
                                    size="sm"
                                    loading={actionBusy === `letter-reply-${letter.id}`}
                                    disabled={Boolean(actionBusy)}
                                    onClick={() => void submitReply(letter.id)}
                                  >
                                    寄出回信
                                  </Button>
                                  <Button
                                    type="button"
                                    variant="secondary"
                                    size="sm"
                                    disabled={Boolean(actionBusy)}
                                    onClick={() => {
                                      setReplyingTo(null)
                                      setReplyDraft('')
                                      clearActions()
                                    }}
                                  >
                                    先不写
                                  </Button>
                                </div>
                              </div>
                            ) : null}

                            <div className="mt-3 flex flex-wrap items-center gap-2">
                              {!draftOpen ? (
                                <Button
                                  type="button"
                                  variant="secondary"
                                  size="sm"
                                  disabled={Boolean(actionBusy)}
                                  onClick={() => {
                                    setReplyingTo(letter.id)
                                    setReplyDraft('')
                                    clearActions()
                                  }}
                                >
                                  {letterReplies.length > 0 ? '再写一封回信' : '写回信'}
                                </Button>
                              ) : null}
                              {isNew ? (
                                <Button
                                  type="button"
                                  variant="quiet"
                                  size="sm"
                                  loading={actionBusy === `letter-status-${letter.id}`}
                                  disabled={Boolean(actionBusy)}
                                  onClick={() => void markLetterHandled(letter.id)}
                                >
                                  标为已看过
                                </Button>
                              ) : null}
                              <Button
                                type="button"
                                variant="danger"
                                size="sm"
                                disabled={Boolean(actionBusy)}
                                onClick={() => {
                                  clearActions()
                                  setDeleteTarget({ type: 'letter', id: letter.id })
                                }}
                              >
                                删除信
                              </Button>
                            </div>
                          </li>
                        )
                      })}
                    </ol>
                  )}
                </section>

                <section aria-labelledby="admin-hugs-title" className="rounded-card border border-line bg-paper p-5 shadow-paper sm:p-7">
                  <p className="text-sm leading-6 font-medium text-leaf">安静模式送来的小心意</p>
                  <h2 id="admin-hugs-title" className="mt-1 font-display text-2xl font-semibold text-ink">
                    {hugs.length} 份抱抱 / 小荔枝
                  </h2>
                  <p className="mt-2 text-sm leading-7 text-muted">
                    一次点击一条，不附带自由文字。这里只会显示朋友确实送出的记录，不把本地口袋里的东西算进来。
                  </p>
                  {hugs.length === 0 ? (
                    <p className="mt-4 text-sm leading-7 text-muted">还没有小心意。这里不会编造假记录。</p>
                  ) : (
                    <ul className="mt-4 grid gap-2.5">
                      {hugs.map((hug) => (
                        <li key={hug.id} className="flex flex-col gap-2 rounded-[18px] border border-line bg-canvas p-3 sm:flex-row sm:items-center">
                          <span aria-hidden="true" className="text-xl text-lychee">
                            {hug.kind === 'hug' ? '♡' : '●'}
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="text-sm font-medium text-ink">
                              {hug.kind === 'hug' ? '一个抱抱' : '一颗小荔枝'}
                              <span className="ml-2 text-xs font-normal text-muted">
                                {formatLetterDate(hug.created_at)}（北京时间）
                              </span>
                            </p>
                            <p className="text-xs leading-5 text-muted">
                              {hug.handled_at ? '已经处理过' : '还没处理'} · 来自一位匿名朋友
                            </p>
                          </div>
                          <div className="flex flex-wrap gap-2">
                            {!hug.handled_at ? (
                              <Button
                                type="button"
                                variant="secondary"
                                size="sm"
                                loading={actionBusy === `hug-${hug.id}`}
                                disabled={Boolean(actionBusy)}
                                onClick={() => void markHugHandled(hug.id)}
                              >
                                标为已处理
                              </Button>
                            ) : null}
                            <Button
                              type="button"
                              variant="danger"
                              size="sm"
                              disabled={Boolean(actionBusy)}
                              onClick={() => {
                                clearActions()
                                setDeleteTarget({ type: 'hug', id: hug.id })
                              }}
                            >
                              删除
                            </Button>
                          </div>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>
              </div>
            )}
          </>
        ) : null}

        <Dialog
          open={deleteTarget !== null}
          onClose={() => {
            if (!actionBusy) setDeleteTarget(null)
          }}
          title={deleteTarget?.type === 'letter' ? '删掉这封信？' : '删掉这份小心意？'}
          description={
            deleteTarget?.type === 'letter'
              ? '信和回信都会一起消失，朋友端也不会再看到。不能恢复。'
              : '这条抱抱或小荔枝的记录会被删掉，不能恢复。'
          }
          size="compact"
          footer={
            <>
              <Button
                type="button"
                variant="secondary"
                onClick={() => setDeleteTarget(null)}
                disabled={Boolean(actionBusy)}
              >
                先留着
              </Button>
              <Button
                type="button"
                variant="danger"
                loading={actionBusy === 'delete'}
                onClick={() => void confirmDelete()}
              >
                确认删除
              </Button>
            </>
          }
        >
          <p className="text-sm leading-7 text-muted">这是不可恢复的删除。请只删该删的内容。</p>
        </Dialog>
      </div>
    </div>
  )
}
