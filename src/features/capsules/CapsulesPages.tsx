import { BookhouseBackLink } from '../../components/layout/BookhouseBackLink.tsx'
import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { BackendUnavailable } from '../../components/backend/BackendUnavailable'
import { Button, buttonClassName, Dialog } from '../../components/ui'
import { readVisitorMemory } from '../../lib/storage'
import {
  CAPSULE_RECIPIENT_LABELS,
  TIME_CAPSULE_BODY_MAX_LENGTH,
  capsuleShareNickname,
  countCapsuleChars,
  formatCapsuleCountdown,
  formatShanghaiDateTime,
  getCapsuleRecipientLabel,
  getDefaultUnlockInput,
  getShanghaiDateTimeParts,
  isCapsuleUnlocked,
  normalizeCapsuleBody,
  shanghaiInputToUtcIso,
  splitCapsulesByServerTime,
  validateCapsuleBody,
  validateCapsuleShareNickname,
  validateUnlockIso,
  type CapsuleRecipient,
  type TimeCapsuleRecord,
} from '../../lib/capsules'
import {
  describeBackendError,
  ensureAnonymousSession,
  isBackendConfigured,
} from '../../lib/supabase'
import { usePageTitle } from '../../lib/usePageTitle'
import { useSupabaseSession } from '../../lib/useSupabaseSession'

const GHOST_BACK_LINK =
  'inline-flex min-h-11 items-center gap-1.5 rounded-md pr-2 text-sm text-muted transition-colors hover:text-ink'

function BackToCapsules() {
  return (
    <div className="flex flex-wrap items-center gap-x-4">
      <BookhouseBackLink />
      <Link to="/capsules" className={GHOST_BACK_LINK}>
        <span aria-hidden="true">←</span>
        回到我的糖罐
      </Link>
    </div>
  )
}

function CapsuleForm({
  mode,
  capsule,
  onSaved,
}: {
  mode: 'new' | 'edit'
  capsule?: TimeCapsuleRecord
  onSaved: (id: string) => void
}) {
  const { supabase } = useSupabaseSession()
  const initialParts = capsule ? getShanghaiDateTimeParts(capsule.unlock_at) : null
  const defaultParts = getDefaultUnlockInput()
  const [recipient, setRecipient] = useState<CapsuleRecipient>(
    () => capsule?.recipient ?? 'self',
  )
  const [date, setDate] = useState(() => initialParts?.date ?? defaultParts.date)
  const [time, setTime] = useState(() => initialParts?.time ?? defaultParts.time)
  const [body, setBody] = useState(() => capsule?.body ?? '')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const today = getShanghaiDateTimeParts(new Date().toISOString())?.date ?? ''
  const bodyCount = countCapsuleChars(normalizeCapsuleBody(body))

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!supabase || submitting) return
    setError('')
    setNotice('')
    const cleanBody = normalizeCapsuleBody(body)
    const bodyError = validateCapsuleBody(cleanBody)
    if (bodyError) {
      setError(bodyError)
      return
    }
    const utcIso = shanghaiInputToUtcIso(date, time)
    if (!utcIso) {
      setError('请选择有效的解锁日期和时间。')
      return
    }
    const timeError = validateUnlockIso(utcIso, Date.now())
    if (timeError) {
      setError(timeError)
      return
    }

    setSubmitting(true)
    try {
      const session = await ensureAnonymousSession(supabase)
      if (mode === 'edit') {
        if (!capsule) throw new Error('找不到要修改的这封信。')
        const updated = await supabase
          .from('time_capsules')
          .update({ recipient, body: cleanBody, unlock_at: utcIso })
          .eq('id', capsule.id)
          .eq('author_id', session.user.id)
          .select('id')
        if (updated.error) throw updated.error
        if (!updated.data || updated.data.length === 0) {
          throw new Error('这封信已经到解锁时间了，不能再修改正文或解锁时间。')
        }
        setNotice('已经保存修改。新的解锁时间也按北京时间重新记好了。')
        onSaved(capsule.id)
      } else {
        const inserted = await supabase
          .from('time_capsules')
          .insert({
            author_id: session.user.id,
            recipient,
            body: cleanBody,
            unlock_at: utcIso,
          })
          .select('id')
          .single()
        if (inserted.error || !inserted.data) throw inserted.error ?? new Error('封存没有成功。')
        setNotice('这封信已经封存进糖罐。到时间后，你自己回来打开就好。')
        onSaved(inserted.data.id)
      }
    } catch (submitError) {
      setError(describeBackendError(submitError))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate>
      <fieldset>
        <legend className="text-sm leading-6 font-medium text-ink">这封信写给谁？</legend>
        <div className="mt-2 grid gap-2 sm:grid-cols-2">
          {(['self', 'lychee'] as CapsuleRecipient[]).map((value) => (
            <label
              key={value}
              className={`block min-h-11 cursor-pointer rounded-[16px] border px-3.5 py-2.5 text-sm leading-6 font-medium transition-colors ${
                recipient === value
                  ? 'border-lychee bg-lychee-soft text-ink'
                  : 'border-line-strong bg-paper text-ink hover:border-lychee'
              }`}
            >
              <input
                type="radio"
                name="capsule-recipient"
                value={value}
                checked={recipient === value}
                onChange={() => setRecipient(value)}
                className="sr-only"
              />
              {CAPSULE_RECIPIENT_LABELS[value]}
              <span className="mt-0.5 block text-xs leading-5 font-normal text-muted">
                {value === 'self'
                  ? '只有你自己能读，小荔枝也永远看不到。'
                  : '到解锁时间后，小荔枝可以在后台读到。'}
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset className="mt-5">
        <legend className="text-sm leading-6 font-medium text-ink">
          什么时候可以打开？
        </legend>
        <p className="mt-1 text-xs leading-6 text-muted">
          下面按 <strong>北京时间（Asia/Shanghai）</strong> 填写；保存时会换算成 UTC。是否到时间以数据库服务器的时钟为准，改手机时间不会让它提前打开；这里也不发邮件提醒。
        </p>
        <div className="mt-2 grid gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="capsule-date" className="block text-sm leading-6 text-ink">
              解锁日期
            </label>
            <input
              id="capsule-date"
              type="date"
              value={date}
              min={today}
              onChange={(event) => setDate(event.target.value)}
              className="mt-1 min-h-11 w-full rounded-[14px] border border-line-strong bg-canvas px-3 text-base text-ink"
            />
          </div>
          <div>
            <label htmlFor="capsule-time" className="block text-sm leading-6 text-ink">
              解锁时间（北京时间）
            </label>
            <input
              id="capsule-time"
              type="time"
              value={time}
              onChange={(event) => setTime(event.target.value)}
              className="mt-1 min-h-11 w-full rounded-[14px] border border-line-strong bg-canvas px-3 text-base text-ink"
            />
          </div>
        </div>
        {shanghaiInputToUtcIso(date, time) ? (
          <p className="mt-2 text-xs leading-6 text-muted">
            会在这个时间解锁：{formatShanghaiDateTime(shanghaiInputToUtcIso(date, time) ?? '')}
          </p>
        ) : null}
      </fieldset>

      <div className="mt-5 flex items-end justify-between gap-2">
        <label htmlFor="capsule-body" className="text-sm leading-6 font-medium text-ink">
          信里的话
        </label>
        <span
          id="capsule-body-count"
          className={`text-xs leading-5 ${bodyCount > TIME_CAPSULE_BODY_MAX_LENGTH ? 'text-danger' : 'text-muted'}`}
        >
          {bodyCount} / {TIME_CAPSULE_BODY_MAX_LENGTH}
        </span>
      </div>
      <textarea
        id="capsule-body"
        value={body}
        onChange={(event) => setBody(event.target.value)}
        rows={7}
        aria-describedby="capsule-body-count"
        placeholder="想对未来的自己或小荔枝说什么？"
        className="mt-1.5 w-full rounded-[16px] border border-line-strong bg-canvas px-3.5 py-2.5 text-base leading-7 text-ink placeholder:text-muted"
      />
      <p className="mt-1 text-xs leading-6 text-muted">
        最多 {TIME_CAPSULE_BODY_MAX_LENGTH} 字。解锁前可以修改或删除；解锁后正文和解锁时间不能再改，作者仍可删除自己的信。请不要写密码、身份证号等敏感信息。
      </p>

      {error ? (
        <p role="alert" className="mt-3 text-sm leading-7 text-danger">
          {error}
        </p>
      ) : null}
      {notice ? (
        <p
          role="status"
          className="mt-3 rounded-[14px] border border-line bg-paper-deep px-3.5 py-2.5 text-sm leading-7 text-ink"
        >
          {notice}
        </p>
      ) : null}
      <button
        type="submit"
        disabled={submitting}
        className={buttonClassName({ variant: 'primary', className: 'mt-4 w-full sm:w-auto' })}
      >
        {submitting
          ? '正在封存…'
          : mode === 'edit'
            ? '保存这封还没到时间的信'
            : '封存进时空糖罐'}
      </button>
    </form>
  )
}

export function NewCapsulePage() {
  usePageTitle('写一封时空糖罐的信')
  const navigate = useNavigate()
  const { user, loading } = useSupabaseSession()

  if (!isBackendConfigured) {
    return (
      <BackendUnavailable
        eyebrow="时空糖罐"
        title="写一封给未来的信"
        description="可以写给未来的自己，也可以写给小荔枝，选一个未来的解锁日期。锁定期只有作者能读；给小荔枝的信解锁后主人才可以读到。"
      />
    )
  }

  return (
    <div className="page-shell pt-5 pb-16 sm:pt-7 sm:pb-20 lg:pt-8 lg:pb-24">
      <div className="mx-auto max-w-3xl">
        <BackToCapsules />
        <header className="mt-3 sm:mt-4">
          <p className="text-sm leading-6 font-medium text-leaf">时空糖罐</p>
          <h1 className="mt-2 font-display text-[clamp(2rem,7.5vw,3rem)] leading-[1.2] font-semibold text-ink">
            写一封给未来的信
          </h1>
          <p className="mt-4 text-[1.02rem] leading-8 text-muted">
            选好收信人和北京时间里的解锁时刻，再把想说的话封存起来。第一次写信时会创建匿名身份；没有邮箱提醒，到时间后记得自己回来打开。
          </p>
        </header>
        <section
          aria-label="写时空糖罐"
          className="mt-7 rounded-card border border-line bg-paper p-5 shadow-paper sm:p-8"
        >
          {loading ? (
            <p className="text-sm leading-7 text-muted">正在确认你的匿名会话…</p>
          ) : (
            <>
              {!user ? (
                <p className="mb-4 rounded-[16px] border border-line bg-paper-deep px-4 py-3 text-sm leading-7 text-muted">
                  你还没有匿名身份。点击保存时会自动创建；请尽量在同一个浏览器里回来找这封信。
                </p>
              ) : null}
              <CapsuleForm
                mode="new"
                onSaved={(id) => navigate(`/capsules/${id}`, { replace: true })}
              />
            </>
          )}
        </section>
      </div>
    </div>
  )
}

export function MyCapsulesPage() {
  usePageTitle('我的时空糖罐')
  const { supabase, user, loading } = useSupabaseSession()
  const [capsules, setCapsules] = useState<TimeCapsuleRecord[]>([])
  const [serverNowIso, setServerNowIso] = useState('')
  const [fetchState, setFetchState] = useState<'idle' | 'loading' | 'ready' | 'error'>('idle')
  const [error, setError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)
  const [nowMs, setNowMs] = useState(() => Date.now())

  useEffect(() => {
    if (!supabase || !user) {
      setCapsules([])
      setServerNowIso('')
      setFetchState('idle')
      return
    }
    let active = true
    setFetchState('loading')
    setError('')
    Promise.all([
      supabase
        .from('time_capsules')
        .select('*')
        .eq('author_id', user.id)
        .order('created_at', { ascending: false }),
      supabase.rpc('get_server_time'),
    ]).then(([capsuleResult, timeResult]) => {
      if (!active) return
      const firstError = capsuleResult.error ?? timeResult.error
      if (firstError) {
        setError(describeBackendError(firstError))
        setFetchState('error')
        return
      }
      setCapsules((capsuleResult.data ?? []) as TimeCapsuleRecord[])
      setServerNowIso(typeof timeResult.data === 'string' ? timeResult.data : '')
      setNowMs(Date.now())
      setFetchState('ready')
    })
    return () => {
      active = false
    }
  }, [reloadKey, supabase, user])

  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 1000)
    return () => window.clearInterval(timer)
  }, [])

  if (!isBackendConfigured) {
    return (
      <BackendUnavailable
        eyebrow="时空糖罐"
        title="我的时空糖罐"
        description="这里会分成“未到时间”和“已解锁”两组，显示你写给未来自己或小荔枝的信和倒计时。只有作者能读自己的糖罐，主人只能读解锁且写给小荔枝的信。"
      />
    )
  }

  const groups =
    serverNowIso.length > 0
      ? splitCapsulesByServerTime(capsules, serverNowIso)
      : { locked: [], unlocked: [] }

  return (
    <div className="page-shell pt-5 pb-16 sm:pt-7 sm:pb-20 lg:pt-8 lg:pb-24">
      <div className="mx-auto max-w-[60rem]">
        <BookhouseBackLink className={GHOST_BACK_LINK} />
        <header className="mt-3 flex flex-col gap-4 sm:mt-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-sm leading-6 font-medium text-leaf">时空糖罐</p>
            <h1 className="mt-2 font-display text-[clamp(2rem,7.5vw,3rem)] leading-[1.2] font-semibold text-ink">
              我的时空糖罐
            </h1>
            <p className="mt-4 max-w-xl text-[1.02rem] leading-8 text-muted">
              封存给未来的自己或小荔枝的话。只有你能读到自己的信；给小荔枝的信，到解锁时间后小荔枝才可以在后台读到。到时间后你可以自己决定要不要分享到留言墙。
            </p>
          </div>
          <Link to="/capsules/new" className={buttonClassName({ variant: 'primary' })}>
            写一封给未来的信
          </Link>
        </header>

        {loading ? (
          <p className="mt-8 text-sm leading-7 text-muted">正在确认你的匿名会话…</p>
        ) : !user ? (
          <section className="mt-7 rounded-card border border-line bg-paper p-5 shadow-paper sm:p-8">
            <h2 className="font-display text-2xl leading-snug font-semibold text-ink">
              还没封存过糖罐
            </h2>
            <p className="mt-2 text-sm leading-7 text-muted">
              匿名身份只存在当前浏览器；换设备或清除站点数据后，就找不回之前写的糖罐了。第一次保存时才会创建匿名身份。
            </p>
            <Link
              to="/capsules/new"
              className={buttonClassName({ variant: 'secondary', className: 'mt-4' })}
            >
              写第一封给未来的信
            </Link>
          </section>
        ) : fetchState === 'error' ? (
          <div role="alert" className="mt-7 rounded-card border border-line bg-paper p-5 shadow-paper">
            <p className="text-sm leading-7 text-danger">{error}</p>
            <button
              type="button"
              onClick={() => setReloadKey((value) => value + 1)}
              className={buttonClassName({ variant: 'secondary', size: 'sm', className: 'mt-3' })}
            >
              再试一次
            </button>
          </div>
        ) : fetchState === 'loading' || fetchState === 'idle' || !serverNowIso ? (
          <p className="mt-7 text-sm leading-7 text-muted">正在打开你的糖罐…</p>
        ) : (
          <>
            <div className="mt-7 flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs leading-6 text-muted">
                下面的“是否到时间”按数据库服务器的时间判断，不受手机时钟影响；倒计时只是显示。
              </p>
              <button
                type="button"
                onClick={() => setReloadKey((value) => value + 1)}
                className={buttonClassName({ variant: 'secondary', size: 'sm' })}
              >
                重新看看
              </button>
            </div>

            <section aria-labelledby="capsules-locked-title" className="mt-5">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 id="capsules-locked-title" className="font-display text-2xl font-semibold text-ink">
                  未到时间
                </h2>
                <p className="text-sm leading-7 text-muted">{groups.locked.length} 封</p>
              </div>
              {groups.locked.length === 0 ? (
                <p className="mt-3 rounded-card border border-line bg-paper p-5 text-sm leading-7 text-muted shadow-paper">
                  没有还在封存中的糖罐。{capsules.length === 0 ? '可以从上面的按钮写第一封。' : '已经到时间的在下一组。'}
                </p>
              ) : (
                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  {groups.locked.map((capsule) => (
                    <article
                      key={capsule.id}
                      className="rounded-card border border-line bg-paper p-5 shadow-paper"
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-tag bg-honey-soft px-2.5 py-1 text-xs leading-5 font-medium text-on-honey-soft">
                          封存中
                        </span>
                        <span className="text-sm leading-6 font-medium text-ink">
                          {getCapsuleRecipientLabel(capsule.recipient)}
                        </span>
                      </div>
                      <p className="mt-3 text-sm leading-7 text-ink">
                        将在 {formatShanghaiDateTime(capsule.unlock_at)} 解锁
                      </p>
                      <p className="mt-1 font-display text-lg leading-snug font-semibold text-lychee-deep">
                        {formatCapsuleCountdown(capsule.unlock_at, nowMs)}
                      </p>
                      <Link
                        to={`/capsules/${capsule.id}`}
                        className="mt-4 inline-flex min-h-11 items-center rounded-button border border-line-strong px-4 text-sm font-medium text-ink"
                      >
                        查看这封封存中的信
                      </Link>
                    </article>
                  ))}
                </div>
              )}
            </section>

            <section aria-labelledby="capsules-unlocked-title" className="mt-8">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 id="capsules-unlocked-title" className="font-display text-2xl font-semibold text-ink">
                  已解锁
                </h2>
                <p className="text-sm leading-7 text-muted">{groups.unlocked.length} 封</p>
              </div>
              {groups.unlocked.length === 0 ? (
                <p className="mt-3 rounded-card border border-line bg-paper p-5 text-sm leading-7 text-muted shadow-paper">
                  还没有到时间的糖罐。等到那一刻，再回来打开就好。
                </p>
              ) : (
                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  {groups.unlocked.map((capsule) => (
                    <article
                      key={capsule.id}
                      className="rounded-card border border-line bg-paper p-5 shadow-paper"
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-tag bg-leaf-soft px-2.5 py-1 text-xs leading-5 font-medium text-ink">
                          已解锁
                        </span>
                        <span className="text-sm leading-6 font-medium text-ink">
                          {getCapsuleRecipientLabel(capsule.recipient)}
                        </span>
                      </div>
                      <p className="mt-3 text-sm leading-7 text-ink">
                        解锁于 {formatShanghaiDateTime(capsule.unlock_at)}
                      </p>
                      <p className="mt-2 line-clamp-3 text-sm leading-7 break-words whitespace-pre-wrap text-muted">
                        {capsule.body}
                      </p>
                      <div className="mt-4 flex flex-wrap gap-2">
                        <Link
                          to={`/capsules/${capsule.id}`}
                          className="inline-flex min-h-11 items-center rounded-button border border-line-strong px-4 text-sm font-medium text-ink"
                        >
                          打开这封信
                        </Link>
                        {capsule.shared_post_id ? (
                          <Link
                            to="/wall"
                            className="inline-flex min-h-11 items-center px-2 text-sm text-muted underline underline-offset-4"
                          >
                            已送去留言墙审核
                          </Link>
                        ) : null}
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </section>
          </>
        )}
      </div>
    </div>
  )
}

export function CapsuleDetailPage() {
  usePageTitle('糖罐里的信')
  const { id } = useParams()
  const navigate = useNavigate()
  const { supabase, user, loading } = useSupabaseSession()
  const [capsule, setCapsule] = useState<TimeCapsuleRecord | null>(null)
  const [serverNowIso, setServerNowIso] = useState('')
  const [fetchState, setFetchState] = useState<'idle' | 'loading' | 'ready' | 'missing' | 'error'>('idle')
  const [error, setError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)
  const [nowMs, setNowMs] = useState(() => Date.now())
  const [editing, setEditing] = useState(false)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [shareNickname, setShareNickname] = useState(() => readVisitorMemory().nickname ?? '')
  const [sharing, setSharing] = useState(false)
  const [shareError, setShareError] = useState('')
  const [shareNotice, setShareNotice] = useState('')

  useEffect(() => {
    if (!supabase || !user || !id) {
      setCapsule(null)
      setFetchState('idle')
      return
    }
    let active = true
    setFetchState('loading')
    setError('')
    Promise.all([
      supabase.from('time_capsules').select('*').eq('id', id).maybeSingle(),
      supabase.rpc('get_server_time'),
    ]).then(([capsuleResult, timeResult]) => {
      if (!active) return
      const firstError = capsuleResult.error ?? timeResult.error
      if (firstError) {
        setError(describeBackendError(firstError))
        setFetchState('error')
        return
      }
      if (!capsuleResult.data) {
        setCapsule(null)
        setFetchState('missing')
        return
      }
      setCapsule(capsuleResult.data as TimeCapsuleRecord)
      setServerNowIso(typeof timeResult.data === 'string' ? timeResult.data : '')
      setNowMs(Date.now())
      setFetchState('ready')
    })
    return () => {
      active = false
    }
  }, [id, reloadKey, supabase, user])

  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 1000)
    return () => window.clearInterval(timer)
  }, [])

  async function deleteCapsule() {
    if (!supabase || !capsule || deleting) return
    setDeleting(true)
    const { error: deleteError } = await supabase
      .from('time_capsules')
      .delete()
      .eq('id', capsule.id)
      .eq('author_id', capsule.author_id)
    if (deleteError) {
      setDeleting(false)
      setDeleteOpen(false)
      setError(describeBackendError(deleteError))
      return
    }
    setDeleting(false)
    setDeleteOpen(false)
    navigate('/capsules')
  }

  async function shareCapsule() {
    if (!supabase || !capsule || sharing) return
    setShareError('')
    setShareNotice('')
    const nickname = capsuleShareNickname(shareNickname)
    const nicknameError = validateCapsuleShareNickname(nickname)
    if (nicknameError) {
      setShareError(nicknameError)
      return
    }
    setSharing(true)
    const result = await supabase.rpc('share_time_capsule', {
      p_capsule_id: capsule.id,
      p_nickname: nickname,
    })
    if (result.error) {
      setShareError(describeBackendError(result.error))
      setSharing(false)
      return
    }
    setShareNotice('已经送去留言墙审核了。要等小荔枝通过，大家才会看到。')
    setSharing(false)
    setReloadKey((value) => value + 1)
  }

  if (!isBackendConfigured) {
    return (
      <BackendUnavailable
        eyebrow="时空糖罐"
        title="糖罐里的信"
        description="这封信只属于写下它的匿名身份。给小荔枝的信，到解锁时间后小荔枝才可以通过后台读到；给未来的自己永远只属于你。"
      />
    )
  }

  const isUnlocked = capsule && serverNowIso ? isCapsuleUnlocked(capsule.unlock_at, serverNowIso) : false
  const countdown = capsule ? formatCapsuleCountdown(capsule.unlock_at, nowMs) : ''

  return (
    <div className="page-shell pt-5 pb-16 sm:pt-7 sm:pb-20 lg:pt-8 lg:pb-24">
      <div className="mx-auto max-w-3xl">
        <BackToCapsules />
        {loading ? (
          <p className="mt-8 text-sm leading-7 text-muted">正在确认你的匿名会话…</p>
        ) : !user ? (
          <section className="mt-7 rounded-card border border-line bg-paper p-5 shadow-paper sm:p-8">
            <h1 className="font-display text-2xl leading-snug font-semibold text-ink">
              这封信只属于写下它的人
            </h1>
            <p className="mt-2 text-sm leading-7 text-muted">
              匿名身份只存在当前浏览器里。换设备或清除站点数据后，就找不回自己的糖罐了。
            </p>
            <Link to="/capsules" className={buttonClassName({ variant: 'secondary', className: 'mt-4' })}>
              回到我的糖罐
            </Link>
          </section>
        ) : fetchState === 'loading' || fetchState === 'idle' ? (
          <p className="mt-8 text-sm leading-7 text-muted">正在打开糖罐…</p>
        ) : fetchState === 'missing' ? (
          <section className="mt-7 rounded-card border border-line bg-paper p-5 shadow-paper sm:p-8">
            <h1 className="font-display text-2xl leading-snug font-semibold text-ink">
              找不到这封属于你的信
            </h1>
            <p className="mt-2 text-sm leading-7 text-muted">
              只有写下它的匿名身份能打开。请确认你在同一个浏览器里，或者回到“我的糖罐”看看其他信。
            </p>
            <Link to="/capsules" className={buttonClassName({ variant: 'primary', className: 'mt-4' })}>
              回到我的糖罐
            </Link>
          </section>
        ) : fetchState === 'error' ? (
          <div role="alert" className="mt-7 rounded-card border border-line bg-paper p-5 shadow-paper">
            <p className="text-sm leading-7 text-danger">{error}</p>
            <button
              type="button"
              onClick={() => setReloadKey((value) => value + 1)}
              className={buttonClassName({ variant: 'secondary', size: 'sm', className: 'mt-3' })}
            >
              再试一次
            </button>
          </div>
        ) : capsule ? (
          <>
            <header className="mt-3 sm:mt-4">
              <p className="text-sm leading-6 font-medium text-leaf">时空糖罐</p>
              <h1 className="mt-2 font-display text-[clamp(2rem,7.5vw,2.9rem)] leading-[1.25] font-semibold text-ink">
                {getCapsuleRecipientLabel(capsule.recipient)}
              </h1>
              <p className="mt-3 text-sm leading-7 text-muted">
                解锁时间：{formatShanghaiDateTime(capsule.unlock_at)}
              </p>
            </header>

            <section
              aria-label="糖罐里的信"
              className="mt-6 rounded-card border border-line bg-paper p-5 shadow-paper sm:p-8"
            >
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={`rounded-tag px-2.5 py-1 text-xs leading-5 font-medium ${
                    isUnlocked ? 'bg-leaf-soft text-ink' : 'bg-honey-soft text-on-honey-soft'
                  }`}
                >
                  {isUnlocked ? '已解锁' : '未到时间'}
                </span>
                {capsule.recipient === 'lychee' ? (
                  <span className="text-xs leading-6 text-muted">
                    {isUnlocked ? '小荔枝现在可以在后台读到' : '到解锁时间后小荔枝才可以在后台读到'}
                  </span>
                ) : (
                  <span className="text-xs leading-6 text-muted">只有你能读，小荔枝永远看不到</span>
                )}
              </div>
              {!isUnlocked ? (
                <p className="mt-3 font-display text-xl leading-snug font-semibold text-lychee-deep">
                  {countdown}
                </p>
              ) : null}
              {serverNowIso ? (
                <p className="mt-1 text-xs leading-6 text-muted">
                  是否到时间以数据库服务器为准；倒计时只是显示。不会发邮件提醒。
                </p>
              ) : null}
              <p className="mt-5 border-t border-line pt-5 text-[1.05rem] leading-8 break-words whitespace-pre-wrap text-ink">
                {capsule.body}
              </p>
            </section>

            {capsule && !isUnlocked ? (
              <section className="mt-6 rounded-card border border-line bg-paper p-5 shadow-paper sm:p-8">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-sm leading-6 font-medium text-leaf">封存中</p>
                    <h2 className="mt-1 font-display text-2xl font-semibold text-ink">
                      这封信还能改
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => setEditing((value) => !value)}
                    className={buttonClassName({ variant: 'secondary', size: 'sm' })}
                  >
                    {editing ? '收起修改' : '修改这封信'}
                  </button>
                </div>
                <p className="mt-2 text-sm leading-7 text-muted">
                  到解锁时间前，你可以修改收信人、正文和解锁时间。解锁后正文和解锁时间就不能再改了；作者仍可取下自己的糖罐。
                </p>
                {editing ? (
                  <div className="mt-5 border-t border-line pt-5">
                    <CapsuleForm
                      mode="edit"
                      capsule={capsule}
                      onSaved={() => {
                        setEditing(false)
                        setReloadKey((value) => value + 1)
                      }}
                    />
                  </div>
                ) : null}
              </section>
            ) : null}

            {capsule && isUnlocked ? (
              <section className="mt-6 rounded-card border border-line bg-paper p-5 shadow-paper sm:p-8">
                <p className="text-sm leading-6 font-medium text-leaf">解锁之后</p>
                <h2 className="mt-1 font-display text-2xl font-semibold text-ink">
                  要把这封信分享到留言墙吗？
                </h2>
                <p className="mt-2 text-sm leading-7 text-muted">
                  分享由你自己决定，仍然会先进入待审核；小荔枝通过后才会出现在公开留言墙。不分享也完全可以。
                </p>
                {capsule.shared_post_id ? (
                  <p
                    role="status"
                    className="mt-4 rounded-[16px] border border-line bg-paper-deep px-4 py-3 text-sm leading-7 text-ink"
                  >
                    已经送去留言墙审核了。要等小荔枝通过，大家才会看到。<Link to="/wall" className="underline underline-offset-4">去留言墙看状态</Link>
                  </p>
                ) : (
                  <div className="mt-4">
                    <label htmlFor="capsule-share-nickname" className="block text-sm leading-6 font-medium text-ink">
                      分享时大家怎么称呼你？
                    </label>
                    <input
                      id="capsule-share-nickname"
                      value={shareNickname}
                      onChange={(event) => setShareNickname(event.target.value)}
                      placeholder="一位朋友"
                      autoComplete="nickname"
                      className="mt-1.5 min-h-11 w-full max-w-sm rounded-[14px] border border-line-strong bg-canvas px-3.5 text-base text-ink placeholder:text-muted"
                    />
                    <p className="mt-1 text-xs leading-5 text-muted">1～20 字，留空会用“一位朋友”。</p>
                    {shareError ? (
                      <p role="alert" className="mt-2 text-sm leading-7 text-danger">
                        {shareError}
                      </p>
                    ) : null}
                    {shareNotice ? (
                      <p role="status" className="mt-2 text-sm leading-7 text-ink">
                        {shareNotice}
                      </p>
                    ) : null}
                    <button
                      type="button"
                      onClick={() => void shareCapsule()}
                      disabled={sharing}
                      className={buttonClassName({ variant: 'secondary', className: 'mt-3' })}
                    >
                      {sharing ? '正在送去审核…' : '送去留言墙审核'}
                    </button>
                  </div>
                )}
              </section>
            ) : null}

            <div className="mt-6 flex flex-wrap items-center gap-3">
              <Button
                type="button"
                variant="danger"
                onClick={() => setDeleteOpen(true)}
                disabled={deleting}
              >
                取下这个糖罐
              </Button>
              <Link to="/capsules" className={buttonClassName({ variant: 'secondary' })}>
                回到我的糖罐
              </Link>
            </div>

            <Dialog
              open={deleteOpen}
              onClose={() => {
                if (!deleting) setDeleteOpen(false)
              }}
              title="取下这个糖罐？"
              description="这封信会从你的糖罐里永久消失，不能再打开。已经分享到留言墙的内容不受影响。"
              size="compact"
              footer={
                <>
                  <Button
                    type="button"
                    variant="secondary"
                    disabled={deleting}
                    onClick={() => setDeleteOpen(false)}
                  >
                    先留着
                  </Button>
                  <Button
                    type="button"
                    variant="danger"
                    loading={deleting}
                    onClick={() => void deleteCapsule()}
                  >
                    确认取下
                  </Button>
                </>
              }
            >
              <p className="text-sm leading-7 text-muted">这个操作不能恢复。</p>
            </Dialog>
          </>
        ) : null}
      </div>
    </div>
  )
}
