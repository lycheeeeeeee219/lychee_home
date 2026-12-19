import { BookhouseBackLink } from '../../components/layout/BookhouseBackLink.tsx'
import { useRef, useState } from 'react'
import { Button, buttonClassName } from '../../components/ui'
import { isBackendConfigured } from '../../lib/backendConfig'
import { usePageTitle } from '../../lib/usePageTitle'
import './quiet.css'

type ComfortKind = 'hug' | 'lychee'

interface PocketItem {
  id: number
  kind: ComfortKind
}

const comfortCopy: Record<ComfortKind, { label: string; message: string; detail: string }> = {
  hug: {
    label: '一个抱抱',
    message: '一个抱抱，先装进你的口袋。',
    detail: '它还没有发给小荔枝，只在这里陪你。',
  },
  lychee: {
    label: '一颗小荔枝',
    message: '给自己一颗小荔枝，先放进你的口袋。',
    detail: '它还没有送到小荔枝那里，只在这里陪你。',
  },
}

function systemPrefersReducedMotion(): boolean {
  return (
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  )
}

function ComfortToken({ kind, className = 'size-8' }: { kind: ComfortKind; className?: string }) {
  if (kind === 'hug') {
    return (
      <svg viewBox="0 0 40 40" className={className} aria-hidden="true" focusable="false">
        <path
          d="M20 31C10 24 6 18 8 13c2-5 9-5 12 1 3-6 10-6 12-1 2 5-2 11-12 18Z"
          fill="var(--xlz-color-primary-soft)"
          stroke="var(--xlz-color-primary)"
          strokeWidth="2.4"
          strokeLinejoin="round"
        />
        <path
          d="M14 20c2-3 5-4 8-2"
          fill="none"
          stroke="var(--xlz-color-primary)"
          strokeWidth="2"
          strokeLinecap="round"
          opacity="0.55"
        />
      </svg>
    )
  }

  return (
    <svg viewBox="0 0 40 40" className={className} aria-hidden="true" focusable="false">
      <path
        d="M21 13c2-4 6-6 10-6-1 4-4 7-8 7Z"
        fill="var(--xlz-mascot-leaf)"
        stroke="var(--xlz-mascot-leaf-vein)"
        strokeWidth="1.8"
        strokeLinejoin="round"
      />
      <path
        d="M20 11v4"
        fill="none"
        stroke="var(--xlz-mascot-outline)"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      <circle
        cx="20"
        cy="24"
        r="11"
        fill="var(--xlz-mascot-shell-mid)"
        stroke="var(--xlz-mascot-outline)"
        strokeWidth="2.4"
      />
      <circle cx="16" cy="24" r="1.5" fill="var(--xlz-mascot-face)" />
      <circle cx="24" cy="24" r="1.5" fill="var(--xlz-mascot-face)" />
      <path
        d="M17.5 28q2.5 2 5 0"
        fill="none"
        stroke="var(--xlz-mascot-face)"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  )
}

export function QuietPage() {
  usePageTitle('安静模式')
  const [systemReduced] = useState(() => systemPrefersReducedMotion())
  const [breathingOn, setBreathingOn] = useState(() => !systemPrefersReducedMotion())
  const [items, setItems] = useState<PocketItem[]>([])
  const nextIdRef = useRef(0)
  const [sending, setSending] = useState<ComfortKind | null>(null)
  const [sendNotice, setSendNotice] = useState('')
  const [sendError, setSendError] = useState('')

  const latest = items[items.length - 1] ?? null
  const isBreathing = breathingOn && !systemReduced

  function receive(kind: ComfortKind) {
    nextIdRef.current += 1
    setItems((current) => [...current.slice(-5), { id: nextIdRef.current, kind }])
  }

  async function sendComfort(kind: ComfortKind) {
    if (!isBackendConfigured || sending) return
    setSending(kind)
    setSendNotice('')
    setSendError('')
    try {
      const { ensureAnonymousSession, getSupabaseClient } = await import('../../lib/supabase')
      const supabase = getSupabaseClient()
      if (!supabase) throw new Error('backend not configured')
      const session = await ensureAnonymousSession(supabase)
      const { error } = await supabase.from('hugs').insert({
        author_id: session.user.id,
        kind,
      })
      if (error) throw error
      setSendNotice(
        kind === 'hug'
          ? '一个抱抱已经送到小荔枝的收件箱。她下次打开后台时就能看到。'
          : '一颗小荔枝已经送到小荔枝的收件箱。她下次打开后台时就能看到。',
      )
    } catch (error) {
      const { describeBackendError } = await import('../../lib/supabase')
      setSendError(describeBackendError(error))
    } finally {
      setSending(null)
    }
  }

  return (
    <div className="page-shell pt-5 pb-16 sm:pt-7 sm:pb-20 lg:pt-8 lg:pb-24">
      <BookhouseBackLink />

      <header className="mt-3 max-w-2xl sm:mt-4">
        <p className="text-sm leading-6 font-medium text-leaf">安静模式</p>
        <h1 className="mt-2 font-display text-[clamp(2rem,7.5vw,3rem)] leading-[1.2] font-semibold tracking-[0.01em] text-ink">
          不想说话，也没关系。
        </h1>
        <p className="mt-4 text-[1.02rem] leading-8 text-muted">
          这里不用解释，也不用马上好起来。可以只坐一会儿，或者领一点小小的安慰。
        </p>
      </header>

      <div className="mt-8 grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(20rem,0.88fr)] lg:items-stretch">
        <section
          aria-labelledby="quiet-breath-title"
          className="flex flex-col rounded-card border border-line bg-paper p-6 text-center shadow-paper sm:p-8"
        >
          <p className="text-sm leading-6 font-medium text-leaf">先把呼吸放慢</p>
          <h2
            id="quiet-breath-title"
            className="mt-1 font-display text-2xl leading-snug font-semibold text-ink"
          >
            把这一小会儿，留给自己
          </h2>

          <div className="flex flex-1 items-center justify-center py-7 sm:py-9">
            <div
              className={`quiet-breath ${isBreathing ? 'quiet-breath--active' : ''}`}
              aria-hidden="true"
            >
              <span className="quiet-breath__ring quiet-breath__ring--outer" />
              <span className="quiet-breath__ring quiet-breath__ring--middle" />
              <span className="quiet-breath__orb" />
            </div>
          </div>

          <p className="mx-auto max-w-md text-[0.98rem] leading-8 text-muted">
            跟着圆，慢慢吸气，再慢慢呼气。不用数得很准，走神了也没关系。
          </p>
          <div className="mt-4 flex min-h-11 flex-col items-center justify-center gap-2">
            {systemReduced ? (
              <p className="text-sm leading-6 text-muted">
                系统已开启“减少动效”，画面会保持静止。
              </p>
            ) : (
              <Button
                type="button"
                variant="quiet"
                size="sm"
                onClick={() => setBreathingOn((current) => !current)}
              >
                {breathingOn ? '暂停呼吸动效' : '打开呼吸动效'}
              </Button>
            )}
          </div>
        </section>

        <section
          aria-labelledby="quiet-pocket-title"
          className="flex flex-col rounded-card border border-line bg-paper p-6 shadow-paper sm:p-8"
        >
          <p className="text-sm leading-6 font-medium text-leaf">
            {isBackendConfigured ? '送给小荔枝' : '不用发给谁'}
          </p>
          <h2
            id="quiet-pocket-title"
            className="mt-1 font-display text-2xl leading-snug font-semibold text-ink"
          >
            {isBackendConfigured ? '把一点安慰送到她那里' : '口袋里的安慰'}
          </h2>
          {isBackendConfigured ? (
            <>
              <p className="mt-2 text-[0.98rem] leading-8 text-muted">
                想要的时候，就送一个。一次点击就是一条小心意，会真实进入小荔枝的收件箱；它不附带自由文字，也不用有理由。
              </p>
              <div className="mt-5 flex flex-col gap-2.5 sm:flex-row">
                <Button
                  type="button"
                  variant="secondary"
                  fullWidth
                  className="flex-1"
                  loading={sending === 'hug'}
                  disabled={Boolean(sending)}
                  onClick={() => void sendComfort('hug')}
                >
                  <ComfortToken kind="hug" className="size-6" />
                  送一个抱抱
                </Button>
                <Button
                  type="button"
                  variant="secondary"
                  fullWidth
                  className="flex-1"
                  loading={sending === 'lychee'}
                  disabled={Boolean(sending)}
                  onClick={() => void sendComfort('lychee')}
                >
                  <ComfortToken kind="lychee" className="size-6" />
                  送一颗小荔枝
                </Button>
              </div>
              <p
                role="status"
                aria-live="polite"
                aria-atomic="true"
                className={`mt-4 min-h-[4.5rem] rounded-[18px] border border-line bg-canvas px-4 py-3 text-[0.95rem] leading-7 ${
                  sendError ? 'text-danger' : 'text-ink'
                }`}
              >
                {sendNotice || sendError || '还没有送出。只在你点击之后才会发送。'}
              </p>
              <p className="mt-3 text-sm leading-7 text-muted">
                此刻，送出的抱抱或小荔枝会真实进入小荔枝的收件箱；它只带匿名身份、种类和时间，不附带文字。
              </p>
            </>
          ) : (
            <>
              <p className="mt-2 text-[0.98rem] leading-8 text-muted">
                想要的时候，就领一个。不是为了完成任务，也不用有理由。
              </p>

              <div className="mt-5 flex flex-col gap-2.5 sm:flex-row">
                <button
                  type="button"
                  onClick={() => receive('hug')}
                  className={buttonClassName({
                    variant: 'secondary',
                    size: 'md',
                    fullWidth: true,
                    className: 'flex-1',
                  })}
                >
                  <ComfortToken kind="hug" className="size-6" />
                  领一个抱抱
                </button>
                <button
                  type="button"
                  onClick={() => receive('lychee')}
                  className={buttonClassName({
                    variant: 'secondary',
                    size: 'md',
                    fullWidth: true,
                    className: 'flex-1',
                  })}
                >
                  <ComfortToken kind="lychee" className="size-6" />
                  给自己一颗小荔枝
                </button>
              </div>

              <div className="quiet-pocket mt-5" aria-hidden="true">
                <span className="quiet-pocket__stitch" />
                <div className="flex min-h-[5.5rem] flex-wrap items-center justify-center gap-2 px-4 pt-7 pb-4">
                  {items.length > 0 ? (
                    items.map((item) => (
                      <span key={item.id} className="quiet-token">
                        <ComfortToken kind={item.kind} className="size-10" />
                      </span>
                    ))
                  ) : (
                    <span className="text-sm text-muted">口袋还空着</span>
                  )}
                </div>
              </div>

              <p
                role="status"
                aria-live="polite"
                aria-atomic="true"
                className="mt-4 min-h-[4.5rem] rounded-[18px] border border-line bg-canvas px-4 py-3 text-[0.95rem] leading-7 text-ink"
              >
                {latest ? (
                  <>
                    <strong className="font-semibold">
                      {comfortCopy[latest.kind].message}
                    </strong>
                    {comfortCopy[latest.kind].detail}
                  </>
                ) : (
                  '口袋里还空着。想领的时候，点一下就好。'
                )}
              </p>

              <p className="mt-3 text-sm leading-7 text-muted">
                此刻，抱抱和小荔枝都只留在这台设备上，没有发给小荔枝。后端配置好后，这里会换成真正送给小荔枝的按钮。
              </p>
            </>
          )}
        </section>
      </div>
    </div>
  )
}
