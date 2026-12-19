import { useEffect, useId, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { BookhouseBackLink } from '../../components/layout/BookhouseBackLink.tsx'
import { BackendUnavailable } from '../../components/backend/BackendUnavailable'
import { MoodMark } from '../../components/mood/MoodMark'
import { Button, buttonClassName } from '../../components/ui'
import { moods, type MoodId } from '../../content/moods'
import {
  countLetterChars,
  LETTER_MAX_LENGTH,
  normalizeLetterBody,
  normalizeLetterNickname,
  validateLetterInput,
} from '../../lib/letters'
import { readVisitorMemory, MAX_NICKNAME_LENGTH } from '../../lib/storage'
import { ensureAnonymousSession, describeBackendError, isBackendConfigured } from '../../lib/supabase'
import { usePageTitle } from '../../lib/usePageTitle'
import { useSupabaseSession } from '../../lib/useSupabaseSession'

export function NewLetterPage() {
  usePageTitle('写一封信')
  const navigate = useNavigate()
  const { supabase, loading } = useSupabaseSession()
  const nicknameId = useId()
  const nicknameHintId = useId()
  const [nickname, setNickname] = useState(() => readVisitorMemory().nickname ?? '')
  const [mood, setMood] = useState<MoodId>('calm')
  const [body, setBody] = useState('')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [cooldown, setCooldown] = useState(0)

  const trimmedBody = normalizeLetterBody(body)
  const bodyLength = countLetterChars(trimmedBody)

  useEffect(() => {
    if (cooldown <= 0) return
    const timer = window.setTimeout(() => setCooldown((current) => Math.max(0, current - 1)), 1000)
    return () => window.clearTimeout(timer)
  }, [cooldown])

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (submitting || cooldown > 0 || !supabase) return

    const problem = validateLetterInput({
      body,
      moodTag: mood,
      nickname: normalizeLetterNickname(nickname),
    })
    if (problem) {
      setError(problem)
      return
    }

    setSubmitting(true)
    setError('')
    try {
      const session = await ensureAnonymousSession(supabase)
      const { data, error: insertError } = await supabase
        .from('letters')
        .insert({
          author_id: session.user.id,
          nickname_snapshot: normalizeLetterNickname(nickname),
          body: trimmedBody,
          mood_tag: mood,
        })
        .select('id')
        .single()
      if (insertError || !data) throw insertError ?? new Error('insert failed')
      navigate(`/letters/${(data as { id: string }).id}`, {
        replace: true,
        state: { justSent: true },
      })
    } catch (submitError) {
      setError(describeBackendError(submitError))
      setCooldown(4)
    } finally {
      setSubmitting(false)
    }
  }

  if (!isBackendConfigured) {
    return (
      <BackendUnavailable
        eyebrow="写一封信"
        title="写一封信"
        description="把想认真说的话放在这里。等后端配置好，这封信会只属于你和小荔枝。"
      />
    )
  }

  return (
    <div className="page-shell pt-5 pb-16 sm:pt-7 sm:pb-20 lg:pt-8 lg:pb-24">
      <div className="mx-auto max-w-[46rem]">
        <div className="flex flex-wrap items-center gap-x-4">
          <BookhouseBackLink />
          <Link
            to="/letters"
            className="inline-flex min-h-11 items-center gap-1.5 rounded-md pr-2 text-sm text-muted transition-colors hover:text-ink"
          >
            <span aria-hidden="true">←</span>
            回到信箱
          </Link>
        </div>

        <header className="mt-3 sm:mt-4">
          <p className="text-sm leading-6 font-medium text-leaf">小荔枝信箱</p>
          <h1 className="mt-2 font-display text-[clamp(2rem,7.5vw,3rem)] leading-[1.2] font-semibold tracking-[0.01em] text-ink">
            写一封信
          </h1>
          <p className="mt-4 max-w-2xl text-[1.02rem] leading-8 text-muted">
            不用写得漂亮，也不用一次说完。最多 500 字，写好之后可以再读一遍，只有你和小荔枝能看到。
          </p>
        </header>

        <form
          onSubmit={handleSubmit}
          noValidate
          aria-label="写一封信给小荔枝"
          className="mt-7 rounded-card border border-line bg-paper p-5 shadow-paper sm:p-8"
        >
          <div>
            <label htmlFor={nicknameId} className="text-sm font-medium text-ink">
              信里怎么称呼你
            </label>
            <p id={nicknameHintId} className="mt-0.5 text-sm leading-6 text-muted">
              最多 {MAX_NICKNAME_LENGTH} 字，可以写昵称，也可以只写“一位朋友”。
            </p>
            <input
              id={nicknameId}
              name="nickname"
              type="text"
              value={nickname}
              onChange={(event) => {
                setNickname(event.target.value)
                if (error) setError('')
              }}
              maxLength={MAX_NICKNAME_LENGTH}
              autoComplete="nickname"
              placeholder="一位朋友"
              aria-describedby={nicknameHintId}
              className="mt-2 h-12 w-full rounded-button border border-line-strong bg-canvas px-4 text-base text-ink placeholder:text-muted focus:border-leaf"
            />
          </div>

          <fieldset className="mt-6">
            <legend className="text-sm font-medium text-ink">选一个此刻的心情标签</legend>
            <div className="mt-2 grid gap-2.5 sm:grid-cols-2">
              {moods.map((item) => {
                const selected = mood === item.id
                return (
                  <label
                    key={item.id}
                    className={`flex min-h-14 cursor-pointer items-center gap-3 rounded-[18px] border px-3 py-2.5 text-left transition-colors ${
                      selected
                        ? 'border-leaf bg-leaf-soft ring-2 ring-leaf'
                        : 'border-line-strong bg-canvas hover:border-leaf hover:bg-leaf-soft/50'
                    }`}
                  >
                    <input
                      type="radio"
                      name="letter-mood"
                      value={item.id}
                      checked={selected}
                      onChange={() => setMood(item.id)}
                      className="size-4 accent-[var(--xlz-color-accent)]"
                    />
                    <MoodMark mood={item.id} className="size-7 shrink-0" />
                    <span>
                      <span className="block font-display text-lg leading-snug font-semibold text-ink">
                        {item.label}
                      </span>
                      <span className="block text-xs leading-5 text-muted">{item.subline}</span>
                    </span>
                  </label>
                )
              })}
            </div>
          </fieldset>

          <div className="mt-6">
            <div className="flex items-end justify-between gap-3">
              <label htmlFor="letter-body" className="text-sm font-medium text-ink">
                信的内容
              </label>
              <span
                className={`text-xs leading-5 ${
                  bodyLength > LETTER_MAX_LENGTH ? 'font-semibold text-danger' : 'text-muted'
                }`}
              >
                {bodyLength} / {LETTER_MAX_LENGTH} 字
              </span>
            </div>
            <textarea
              id="letter-body"
              name="letter-body"
              value={body}
              onChange={(event) => {
                setBody(event.target.value)
                if (error) setError('')
              }}
              rows={9}
              placeholder="想说什么都可以。可以是一句没来得及说的话，也可以只是今天的一个小片段。"
              aria-describedby="letter-body-hint"
              className="mt-2 min-h-48 w-full resize-y rounded-button border border-line-strong bg-canvas px-4 py-3 text-base leading-8 text-ink placeholder:text-muted focus:border-leaf"
            />
            <p id="letter-body-hint" className="mt-1 text-xs leading-5 text-muted">
              这里按纯文字保存和显示，不会把写的内容当成 HTML。请不要写密码、身份证号等敏感信息。
            </p>
          </div>

          {error ? (
            <p role="alert" className="mt-3 rounded-[16px] border border-line bg-paper-deep px-3 py-2 text-sm leading-7 text-danger">
              {error}
            </p>
          ) : null}

          <div className="mt-5 flex flex-col gap-2.5 sm:flex-row sm:items-center">
            <Button type="submit" variant="primary" loading={submitting} disabled={cooldown > 0 || loading}>
              {submitting ? '正在放进信箱…' : cooldown > 0 ? `稍等 ${cooldown} 秒再试` : '寄出这封信'}
            </Button>
            <Link to="/letters" className={buttonClassName({ variant: 'secondary' })}>
              先不寄了
            </Link>
          </div>
          <p className="mt-3 text-sm leading-7 text-muted">
            寄出时会自动创建一枚随机匿名身份，不需要邮箱或手机号。寄出成功后，小荔枝会在后台看到它。
          </p>
        </form>
      </div>
    </div>
  )
}
