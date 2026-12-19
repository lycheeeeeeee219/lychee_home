import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
import { LycheeMascot } from '../../components/mascot/LycheeMascot'
import { Button, Card } from '../../components/ui'
import { greetingCopy } from '../../content/greetings'
import {
  mascotPrompt,
  mascotReplies,
  type MascotReply,
} from '../../content/mascot'
import {
  isValidNickname,
  MAX_NICKNAME_LENGTH,
  normalizeNickname,
  readVisitorMemory,
  writeVisitorMemory,
  type VisitorMemory,
} from '../../lib/storage'
import { getGreetingPeriod } from '../../lib/time'
import { useNow } from '../../lib/useNow'
import { BookhouseExperience } from '../bookhouse/BookhouseExperience'
import './easter-eggs.css'

function NicknameSection({
  memory,
  onMemoryChange,
}: {
  memory: VisitorMemory
  onMemoryChange: (next: VisitorMemory) => void
}) {
  const inputId = useId()
  const hintId = useId()
  const errorId = useId()
  const inputRef = useRef<HTMLInputElement>(null)
  const summaryRef = useRef<HTMLDivElement>(null)
  const shouldFocusSummaryRef = useRef(false)

  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState('')
  const [error, setError] = useState('')
  const [storageNotice, setStorageNotice] = useState('')

  const hasChosen = memory.nickname !== null || memory.nicknameSkipped

  useEffect(() => {
    if (editing) inputRef.current?.focus()
  }, [editing])

  useEffect(() => {
    if (editing || !hasChosen || !shouldFocusSummaryRef.current) return
    shouldFocusSummaryRef.current = false
    summaryRef.current?.focus({ preventScroll: true })
  }, [editing, hasChosen])

  function startEditing() {
    setDraft(memory.nickname ?? '')
    setError('')
    setStorageNotice('')
    setEditing(true)
  }

  function commitMemory(next: VisitorMemory) {
    const persisted = writeVisitorMemory(next)
    shouldFocusSummaryRef.current = true
    onMemoryChange(next)
    setEditing(false)
    setDraft('')
    setError('')
    setStorageNotice(
      persisted ? '' : '这个浏览器暂时记不住选择，不过这一次会先按你的选择来。',
    )
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const nickname = normalizeNickname(draft)

    if (!isValidNickname(nickname)) {
      setError(
        nickname.length === 0
          ? '写一个称呼，或者点“先跳过”也可以。'
          : `称呼最多 ${MAX_NICKNAME_LENGTH} 个字，短一点也可以。`,
      )
      return
    }

    commitMemory({ nickname, nicknameSkipped: false })
  }

  function handleSkip() {
    commitMemory({ nickname: null, nicknameSkipped: true })
  }

  function handleCancel() {
    if (hasChosen) {
      shouldFocusSummaryRef.current = true
      setEditing(false)
      setDraft('')
      setError('')
      return
    }
    handleSkip()
  }

  return (
    <section
      id="nickname"
      aria-label="访客称呼"
      className="mt-6 w-full max-w-[34rem] rounded-card border border-line bg-paper p-4 shadow-paper sm:p-5"
    >
      {editing || !hasChosen ? (
        <>
          <div className="flex items-start gap-3">
            <span
              aria-hidden="true"
              className="mt-0.5 inline-flex size-10 shrink-0 items-center justify-center rounded-[14px] bg-honey-soft font-display text-lg font-semibold text-on-honey-soft"
            >
              签
            </span>
            <div className="min-w-0">
              <h3 className="font-display text-[1.08rem] leading-7 font-semibold text-ink">
                {memory.nickname ? '想换个称呼？' : '想让我怎么称呼你？'}
              </h3>
              <p id={hintId} className="mt-0.5 text-sm leading-6 text-muted">
                一个你喜欢的称呼就好，不用写真名。只留在这台设备上。
              </p>
            </div>
          </div>

          <form className="mt-4" onSubmit={handleSubmit} noValidate>
            <label htmlFor={inputId} className="mb-1.5 block text-sm font-medium text-ink">
              称呼
            </label>
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
              <input
                ref={inputRef}
                id={inputId}
                name="nickname"
                type="text"
                value={draft}
                onChange={(event) => {
                  setDraft(event.target.value)
                  if (error) setError('')
                }}
                maxLength={MAX_NICKNAME_LENGTH}
                autoComplete="off"
                spellCheck={false}
                enterKeyHint="done"
                placeholder="一个你喜欢的称呼"
                aria-invalid={error ? true : undefined}
                aria-describedby={error ? `${hintId} ${errorId}` : hintId}
                className="h-12 min-w-0 flex-1 rounded-button border border-line-strong bg-canvas px-4 text-base text-ink transition-colors duration-200 placeholder:text-muted focus:border-leaf"
              />
              <div className="flex shrink-0 flex-wrap items-center gap-1">
                <Button type="submit" variant="secondary">
                  记住
                </Button>
                <Button type="button" variant="quiet" onClick={handleCancel}>
                  {hasChosen ? '取消' : '先跳过'}
                </Button>
              </div>
            </div>
            {error ? (
              <p id={errorId} role="alert" className="mt-2 text-sm leading-6 text-danger">
                {error}
              </p>
            ) : null}
            {memory.nickname && hasChosen ? (
              <button
                type="button"
                onClick={handleSkip}
                className="mt-1 inline-flex min-h-11 items-center rounded-md px-1 text-sm text-muted underline decoration-line-strong underline-offset-4 transition-colors hover:text-ink"
              >
                不用称呼我了
              </button>
            ) : null}
          </form>
        </>
      ) : (
        <div
          ref={summaryRef}
          tabIndex={-1}
          className="flex flex-wrap items-center gap-x-3 gap-y-1 focus:outline-none"
        >
          <p className="flex items-center gap-2 text-sm leading-7 text-ink">
            <span
              aria-hidden="true"
              className="inline-flex size-5 shrink-0 items-center justify-center rounded-full bg-leaf-soft text-leaf"
            >
              <svg viewBox="0 0 16 16" className="size-3" fill="none">
                <path
                  d="M3.5 8.2l2.8 2.7 6.1-6"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </span>
            {memory.nickname ? (
              <span>好，记住了。只留在这台设备上。</span>
            ) : (
              <span>好，那就先不称呼你。想填的时候再填。</span>
            )}
          </p>
          <Button type="button" variant="quiet" size="sm" onClick={startEditing}>
            {memory.nickname ? '改个称呼' : '想留个称呼'}
          </Button>
        </div>
      )}

      {storageNotice ? (
        <p role="status" className="mt-2 text-sm leading-6 text-muted">
          {storageNotice}
        </p>
      ) : null}
    </section>
  )
}

export function HomePage() {
  const now = useNow()
  const period = getGreetingPeriod(now)
  const greeting = greetingCopy[period]
  const [memory, setMemory] = useState<VisitorMemory>(() => readVisitorMemory())
  const [reply, setReply] = useState<MascotReply>({ mood: 'calm', text: mascotPrompt })
  const [pulseKey, setPulseKey] = useState(0)
  const nextReplyRef = useRef(0)
  const mascotClicksRef = useRef(0)
  const mascotResetTimer = useRef<number | null>(null)
  const rainTimer = useRef<number | null>(null)
  const secretTimer = useRef<number | null>(null)
  const keyBufferRef = useRef('')
  const [rainVisible, setRainVisible] = useState(false)
  const [rainKey, setRainKey] = useState(0)
  const [secretVisible, setSecretVisible] = useState(false)

  const titleLead = memory.nickname
    ? `${memory.nickname}，${greeting.label}。`
    : `${greeting.label}，`

  function handleMascotInteract() {
    const next = mascotReplies[nextReplyRef.current % mascotReplies.length]
    nextReplyRef.current += 1
    setReply(next)
    setPulseKey((current) => current + 1)
    // 彩蛋一：连续点小荔枝七下，下一场轻飘的荔枝雨；停下或间隔太久会重新计数。
    mascotClicksRef.current += 1
    if (mascotResetTimer.current !== null) window.clearTimeout(mascotResetTimer.current)
    if (mascotClicksRef.current >= 7) {
      mascotClicksRef.current = 0
      setRainKey((value) => value + 1)
      setRainVisible(true)
      if (rainTimer.current !== null) window.clearTimeout(rainTimer.current)
      rainTimer.current = window.setTimeout(() => setRainVisible(false), 4500)
    } else {
      mascotResetTimer.current = window.setTimeout(() => {
        mascotClicksRef.current = 0
      }, 4500)
    }
  }

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      const target = event.target as HTMLElement | null
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return
      }
      if (event.ctrlKey || event.metaKey || event.altKey) return
      keyBufferRef.current = (keyBufferRef.current + event.key.toLowerCase()).slice(-16)
      // 彩蛋二：不在输入框里时，依次敲下 lizhi，会有人悄悄递来一张纸条。
      if (keyBufferRef.current.endsWith('lizhi')) {
        keyBufferRef.current = ''
        setSecretVisible(true)
        if (secretTimer.current !== null) window.clearTimeout(secretTimer.current)
        secretTimer.current = window.setTimeout(() => setSecretVisible(false), 6500)
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => {
      window.removeEventListener('keydown', handleKeyDown)
      if (mascotResetTimer.current !== null) window.clearTimeout(mascotResetTimer.current)
      if (rainTimer.current !== null) window.clearTimeout(rainTimer.current)
      if (secretTimer.current !== null) window.clearTimeout(secretTimer.current)
    }
  }, [])

  return (
    <>
      <BookhouseExperience titleLead={titleLead} greetingLine={greeting.line} />
      {rainVisible ? (
        <div className="lychee-rain" role="status" aria-live="polite">
          <span className="lychee-rain__label">下荔枝雨啦。接住一颗，今天也算有点甜。</span>
          {Array.from({ length: 18 }, (_, index) => (
            <span
              key={`${rainKey}-${index}`}
              className="lychee-rain__drop"
              aria-hidden="true"
              style={{
                left: `${6 + ((index * 37) % 88)}%`,
                animationDelay: `${(index % 6) * 0.18}s`,
                animationDuration: `${2.6 + (index % 4) * 0.35}s`,
              }}
            >
              荔
            </span>
          ))}
        </div>
      ) : null}
      {secretVisible ? (
        <div
          role="status"
          className="easter-secret fixed right-4 bottom-5 left-4 z-40 mx-auto max-w-sm rounded-card border border-line bg-paper p-4 text-sm leading-7 text-ink shadow-lifted sm:left-auto"
        >
          <span aria-hidden="true" className="mr-1.5">
            ✦
          </span>
          你找到小屋后面那盏小灯了。这里没有排行榜，只有一句悄悄话：慢一点，也算在好好生活。
        </div>
      ) : null}

      <section
        aria-labelledby="porch-title"
        className="border-t border-line py-14 sm:py-16 lg:py-20"
      >
        <div className="page-shell">
          <div className="grid gap-8 lg:grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)] lg:items-center lg:gap-12">
            <div>
              <p className="text-sm leading-6 font-medium text-leaf">门廊上的便签</p>
              <h2
                id="porch-title"
                className="mt-2 text-balance font-display text-3xl leading-tight font-semibold text-ink sm:text-[2.1rem]"
              >
                想留个称呼，或者和小荔枝坐一会儿。
              </h2>
              <p className="mt-3 max-w-xl text-[0.98rem] leading-8 text-muted">
                称呼只留在这台设备上；小荔枝的回应是本地预设，不联网。想跳过也没关系。
              </p>
              <NicknameSection memory={memory} onMemoryChange={setMemory} />
            </div>

            <Card className="p-6 sm:p-8">
              <div className="relative mx-auto flex max-w-[25rem] flex-col items-center">
                <div
                  aria-hidden="true"
                  className="hero-halo pointer-events-none absolute top-[43%] left-1/2 h-[19rem] w-[19rem] -translate-x-1/2 -translate-y-1/2 rounded-full sm:h-[23rem] sm:w-[23rem]"
                />
                <span
                  aria-hidden="true"
                  className="absolute top-[14%] left-[6%] size-2.5 rounded-full bg-honey opacity-80"
                />
                <span
                  aria-hidden="true"
                  className="absolute top-[62%] right-[3%] size-2 rounded-full bg-lychee opacity-30"
                />

                <LycheeMascot
                  mood={reply.mood}
                  pulseKey={pulseKey}
                  onInteract={handleMascotInteract}
                  className="relative z-10"
                />

                <div
                  role="status"
                  aria-live="polite"
                  aria-atomic="true"
                  className="relative z-10 mt-1 w-[min(100%,21rem)] rounded-card border border-line bg-canvas px-5 py-3 text-center text-[0.95rem] leading-7 text-ink"
                >
                  <span
                    aria-hidden="true"
                    className="absolute -top-1.5 left-1/2 size-3 -translate-x-1/2 rotate-45 border-t border-l border-line bg-canvas"
                  />
                  <p>
                    <span className="mr-2 font-display font-semibold text-leaf">小荔枝</span>
                    {reply.text}
                  </p>
                </div>
              </div>
            </Card>
          </div>
        </div>
      </section>

      <section aria-labelledby="house-notes-title" className="pb-16 sm:pb-20 lg:pb-24">
        <div className="page-shell">
          <Card className="grid gap-6 p-6 sm:p-8 lg:grid-cols-[0.82fr_1.18fr] lg:gap-12 lg:p-10">
            <div>
              <p className="text-sm leading-6 font-medium text-leaf">小屋的规矩</p>
              <h2
                id="house-notes-title"
                className="mt-2 text-balance font-display text-3xl leading-tight font-semibold text-ink"
              >
                慢慢来，也少留一点痕迹。
              </h2>
            </div>
            <div className="space-y-4 text-[0.95rem] leading-8 text-muted">
              <p>
                <strong className="font-semibold text-ink">
                  此刻，这里不会把你的称呼、心情或聊天发到服务器。
                </strong>
                称呼和心情只留在当前浏览器里；轻聊天不保存，换页就忘。以后需要真正寄出的功能，会在按钮旁说清楚，再请你点确认。
              </p>
              <p>
                这里不会要求你填写真实姓名、密码或身份证号，也不需要定位。想跳过任何一步都可以。
              </p>
            </div>
          </Card>
        </div>
      </section>
    </>
  )
}
