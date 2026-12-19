import { BookhouseBackLink } from '../../components/layout/BookhouseBackLink.tsx'
import { useEffect, useRef, useState } from 'react'
import { Button } from '../../components/ui'
import {
  MAX_QUIZ_SCORE,
  quizIntro,
  quizQuestions,
  quizTiers,
  type QuizTier,
} from '../../content/quiz'
import {
  buildQuizResultText,
  calculateQuizScore,
  getQuizTier,
  readQuizProgress,
  recordQuizAttempt,
  writeQuizProgress,
  type QuizProgress,
} from '../../lib/quiz'
import { usePageTitle } from '../../lib/usePageTitle'

interface QuizResult {
  score: number
  tier: QuizTier
  isNewTier: boolean
}

type FocusTarget = 'question' | 'result' | null

function copyWithTextarea(text: string): boolean {
  const textarea = document.createElement('textarea')
  textarea.value = text
  textarea.setAttribute('readonly', '')
  textarea.style.position = 'fixed'
  textarea.style.opacity = '0'
  textarea.style.pointerEvents = 'none'
  document.body.appendChild(textarea)
  textarea.select()

  let copied = false
  try {
    copied =
      typeof document.execCommand === 'function' && document.execCommand('copy')
  } catch {
    copied = false
  }
  textarea.remove()
  return copied
}

export function QuizPage() {
  usePageTitle('默契测验')
  const [answers, setAnswers] = useState<Record<string, string>>({})
  const [currentIndex, setCurrentIndex] = useState(0)
  const [finished, setFinished] = useState<QuizResult | null>(null)
  const [progress, setProgress] = useState<QuizProgress>(() => readQuizProgress())
  const [storageNotice, setStorageNotice] = useState('')
  const [copyNotice, setCopyNotice] = useState('')
  const questionHeadingRef = useRef<HTMLHeadingElement>(null)
  const resultHeadingRef = useRef<HTMLHeadingElement>(null)
  const focusTargetRef = useRef<FocusTarget>(null)

  const currentQuestion = quizQuestions[currentIndex] ?? quizQuestions[0]
  const selectedOptionId = answers[currentQuestion.id]
  const isLastQuestion = currentIndex === quizQuestions.length - 1
  const isAnswered = typeof selectedOptionId === 'string' && selectedOptionId.length > 0
  const answeredCount = quizQuestions.filter(
    (question) => typeof answers[question.id] === 'string' && answers[question.id].length > 0,
  ).length

  useEffect(() => {
    const target = focusTargetRef.current
    if (!target) return
    focusTargetRef.current = null
    if (target === 'question') {
      questionHeadingRef.current?.focus()
    } else {
      resultHeadingRef.current?.focus()
    }
  }, [currentIndex, finished])

  function chooseOption(optionId: string) {
    setAnswers((current) => ({ ...current, [currentQuestion.id]: optionId }))
  }

  function goToPreviousQuestion() {
    if (currentIndex === 0) return
    focusTargetRef.current = 'question'
    setCurrentIndex((index) => Math.max(0, index - 1))
  }

  function goToNextQuestionOrFinish() {
    if (!isAnswered) return

    if (!isLastQuestion) {
      focusTargetRef.current = 'question'
      setCurrentIndex((index) => Math.min(quizQuestions.length - 1, index + 1))
      return
    }

    const score = calculateQuizScore(answers)
    const tier = getQuizTier(score)
    const isNewTier = !progress.unlockedTierIds.includes(tier.id)
    const nextProgress = recordQuizAttempt(progress, score)
    const persisted = writeQuizProgress(nextProgress)

    setProgress(nextProgress)
    setStorageNotice(
      persisted ? '' : '这个浏览器暂时记不住成绩，不过这一轮已经完成了。',
    )
    setCopyNotice('')
    focusTargetRef.current = 'result'
    setFinished({ score, tier, isNewTier })
  }

  function restartQuiz() {
    focusTargetRef.current = 'question'
    setAnswers({})
    setCurrentIndex(0)
    setFinished(null)
    setCopyNotice('')
    setStorageNotice('')
  }

  async function handleCopyResult() {
    if (!finished) return
    const resultText = buildQuizResultText(finished.score, finished.tier, answers)
    let copied = false

    try {
      if (typeof navigator.clipboard?.writeText === 'function') {
        await navigator.clipboard.writeText(resultText)
        copied = true
      }
    } catch {
      copied = false
    }

    if (!copied) copied = copyWithTextarea(resultText)

    setCopyNotice(
      copied
        ? '已复制纯文字结果，可以贴到你想贴的地方。'
        : '没能自动复制。下面有纯文字版，可以展开后手动选中复制。',
    )
  }

  const resultText = finished
    ? buildQuizResultText(finished.score, finished.tier, answers)
    : ''

  return (
    <div className="page-shell pt-5 pb-16 sm:pt-7 sm:pb-20 lg:pt-8 lg:pb-24">
      <div className="mx-auto max-w-[56rem]">
        <BookhouseBackLink />

        <header className="mt-3 sm:mt-4">
          <p className="text-sm leading-6 font-medium text-leaf">默契测验</p>
          <h1 className="mt-2 font-display text-[clamp(2rem,7.5vw,3rem)] leading-[1.2] font-semibold tracking-[0.01em] text-ink">
            来猜猜小荔枝的小习惯。
          </h1>
          <p className="mt-4 max-w-2xl text-[1.02rem] leading-8 text-muted">{quizIntro}</p>
        </header>

        <div
          role="note"
          className="mt-6 flex items-start gap-3 rounded-card border border-line bg-leaf-soft px-4 py-3 text-sm leading-7 text-ink sm:px-5"
        >
          <span
            aria-hidden="true"
            className="mt-1.5 inline-flex size-6 shrink-0 items-center justify-center rounded-full bg-paper font-display text-sm font-semibold text-leaf"
          >
            题
          </span>
          <p>
            <strong className="font-semibold">题目、解析和“小荔枝的悄悄话”都是示例，待小荔枝替换。</strong>
            这是纯本地的小游戏，不计时、不上传，也不冒充真实经历；分数只说明这一轮的贴近程度。
          </p>
        </div>

        <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1.12fr)_minmax(19rem,0.88fr)] lg:items-start lg:gap-8">
          {finished ? (
            <section
              aria-labelledby="quiz-result-title"
              className="rounded-card border border-line bg-paper p-5 shadow-paper sm:p-8"
            >
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="text-sm leading-6 font-medium text-leaf">这一轮的小结果</p>
                  <p className="mt-0.5 text-xs leading-5 text-muted">示例悄悄话 · 待替换</p>
                </div>
                <span className="rounded-tag bg-honey-soft px-2.5 py-1 text-xs leading-5 font-medium text-on-honey-soft">
                  已记进小屋记分牌
                </span>
              </div>

              <h2
                ref={resultHeadingRef}
                id="quiz-result-title"
                tabIndex={-1}
                className="mt-3 scroll-mt-28 font-display text-[clamp(1.8rem,5vw,2.5rem)] leading-tight font-semibold text-ink focus:outline-none"
              >
                这一轮，{finished.tier.title}。
              </h2>

              <div className="mt-5 flex flex-col gap-5 sm:flex-row sm:items-stretch">
                <div className="flex min-w-[10.5rem] shrink-0 flex-col items-center justify-center rounded-[24px] border border-line bg-honey-soft p-5 text-center text-on-honey-soft">
                  <p className="text-sm leading-6 font-medium">这一轮的默契分</p>
                  <p className="mt-1 font-display text-[3.3rem] leading-none font-semibold">
                    {finished.score}
                    <span className="text-xl font-normal"> / {MAX_QUIZ_SCORE}</span>
                  </p>
                  <p className="mt-2 text-xs leading-5">
                    最高 {progress.bestScore} / {MAX_QUIZ_SCORE}
                  </p>
                  <p className="mt-2 rounded-tag bg-paper/70 px-2.5 py-0.5 text-xs leading-5 font-medium">
                    {finished.isNewTier ? '新解锁了一种默契' : '这个称号已经在小本子里'}
                  </p>
                </div>

                <div className="min-w-0 flex-1">
                  <p className="text-[0.98rem] leading-8 text-muted">{finished.tier.summary}</p>
                  <div className="mt-4 rounded-[20px] border border-line bg-paper-deep p-4 sm:p-5">
                    <p className="text-xs leading-5 font-semibold tracking-[0.04em] text-leaf">
                      小荔枝的悄悄话 · 示例，待小荔枝替换
                    </p>
                    <p className="mt-1.5 font-display text-[1.08rem] leading-8 text-ink">
                      “{finished.tier.whisper}”
                    </p>
                  </div>
                </div>
              </div>

              {storageNotice ? (
                <p role="status" className="mt-3 text-sm leading-6 text-danger">
                  {storageNotice}
                </p>
              ) : null}

              <div className="mt-5 flex flex-col gap-2.5 sm:flex-row">
                <Button type="button" variant="primary" onClick={handleCopyResult}>
                  复制结果文字
                  <span aria-hidden="true">⧉</span>
                </Button>
                <Button type="button" variant="secondary" onClick={restartQuiz}>
                  再玩一次
                </Button>
              </div>

              <p
                role="status"
                aria-live="polite"
                className="mt-2 min-h-6 text-sm leading-6 text-muted"
              >
                {copyNotice}
              </p>

              <details className="mt-3 rounded-[18px] border border-line bg-canvas">
                <summary className="flex min-h-11 cursor-pointer items-center rounded-[18px] px-4 text-sm leading-6 font-medium text-muted">
                  纯文字版（也可以手动复制）
                </summary>
                <textarea
                  readOnly
                  aria-label="纯文字测验结果"
                  value={resultText}
                  rows={6}
                  onFocus={(event) => event.currentTarget.select()}
                  className="block w-full resize-y rounded-b-[18px] border-t border-line bg-canvas p-4 text-sm leading-7 text-ink"
                />
              </details>

              <p className="mt-4 text-sm leading-7 text-muted">
                不分享也没关系。分数只记录在这台设备上；重玩不会丢掉最高分和已经解锁的称号。
              </p>
            </section>
          ) : (
            <section
              aria-labelledby="quiz-question-title"
              className="rounded-card border border-line bg-paper p-5 shadow-paper sm:p-8"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm leading-6 font-semibold text-leaf">
                  第 <span className="text-ink">{currentIndex + 1}</span> / {quizQuestions.length} 题
                </p>
                <p className="text-xs leading-5 text-muted">
                  已选 {answeredCount} / {quizQuestions.length}
                </p>
              </div>

              <div
                role="progressbar"
                aria-label="答题进度"
                aria-valuemin={1}
                aria-valuemax={quizQuestions.length}
                aria-valuenow={currentIndex + 1}
                aria-valuetext={`第 ${currentIndex + 1} 题，共 ${quizQuestions.length} 题`}
                className="mt-3 h-2 overflow-hidden rounded-full bg-paper-deep"
              >
                <span
                  aria-hidden="true"
                  className="block h-full rounded-full bg-leaf"
                  style={{
                    width: `${((currentIndex + 1) / quizQuestions.length) * 100}%`,
                  }}
                />
              </div>

              <h2
                ref={questionHeadingRef}
                id="quiz-question-title"
                tabIndex={-1}
                className="mt-6 scroll-mt-28 font-display text-[clamp(1.45rem,4.8vw,2rem)] leading-snug font-semibold text-ink focus:outline-none"
              >
                {currentQuestion.prompt}
              </h2>
              <p className="mt-2 text-sm leading-7 text-muted">
                不用翻书，也不用想太久。选一个第一眼觉得像的。
              </p>

              <div
                role="group"
                aria-label="这道题的选择"
                className="mt-4 grid gap-2.5"
              >
                {currentQuestion.options.map((option, index) => {
                  const selected = selectedOptionId === option.id
                  return (
                    <button
                      key={option.id}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => chooseOption(option.id)}
                      className={`flex min-h-12 w-full items-start gap-3 rounded-button border px-4 py-3 text-left text-[0.95rem] leading-6 text-ink transition-colors duration-200 ${
                        selected
                          ? 'border-leaf bg-leaf-soft ring-2 ring-leaf'
                          : 'border-line-strong bg-canvas hover:border-leaf hover:bg-leaf-soft'
                      }`}
                    >
                      <span
                        aria-hidden="true"
                        className={`mt-0.5 inline-flex size-6 shrink-0 items-center justify-center rounded-full font-display text-xs font-semibold ${
                          selected ? 'bg-leaf text-on-leaf' : 'bg-paper-deep text-muted'
                        }`}
                      >
                        {String.fromCharCode(65 + index)}
                      </span>
                      <span className="min-w-0 flex-1">{option.label}</span>
                      <span
                        aria-hidden="true"
                        className={`mt-0.5 shrink-0 text-sm font-medium ${
                          selected ? 'text-leaf' : 'text-muted'
                        }`}
                      >
                        {selected ? '已选' : '→'}
                      </span>
                    </button>
                  )
                })}
              </div>

              {isAnswered ? (
                <div
                  role="note"
                  className="mt-4 rounded-[18px] border border-line bg-paper-deep p-4 text-sm leading-7 text-ink sm:p-5"
                >
                  <p className="text-xs leading-5 font-semibold tracking-[0.04em] text-leaf">
                    小荔枝的小纸条 · 示例解析，待替换
                  </p>
                  <p className="mt-1.5">{currentQuestion.note}</p>
                  <p className="mt-1 text-xs leading-5 text-muted">没有红叉，也不改你已经选下的答案。</p>
                </div>
              ) : (
                <p className="mt-4 text-sm leading-7 text-muted">
                  选好以后，会有一张小纸条。没有标准人生答案，选你想选的就好。
                </p>
              )}

              <div className="mt-5 flex flex-col-reverse gap-2.5 sm:flex-row sm:justify-between">
                <Button
                  type="button"
                  variant="secondary"
                  onClick={goToPreviousQuestion}
                  disabled={currentIndex === 0}
                >
                  <span aria-hidden="true">←</span>
                  上一题
                </Button>
                <Button
                  type="button"
                  variant="primary"
                  onClick={goToNextQuestionOrFinish}
                  disabled={!isAnswered}
                >
                  {isLastQuestion ? '看看结果' : '下一题'}
                  <span aria-hidden="true">→</span>
                </Button>
              </div>
              {!isAnswered ? (
                <p className="mt-2 text-sm leading-7 text-muted">
                  先选一个，再继续。没有计时，也不用赶。
                </p>
              ) : null}
            </section>
          )}

          <aside
            aria-labelledby="quiz-score-title"
            className="rounded-card border border-line bg-paper p-5 shadow-paper sm:p-6"
          >
            <p className="text-sm leading-6 font-medium text-leaf">小屋记分牌</p>
            <h2
              id="quiz-score-title"
              className="mt-1 font-display text-2xl leading-snug font-semibold text-ink"
            >
              留住每一次默契
            </h2>

            <dl className="mt-4 grid grid-cols-2 gap-3">
              <div className="rounded-[18px] bg-paper-deep p-3">
                <dt className="text-xs leading-5 text-muted">最高默契分</dt>
                <dd className="mt-0.5 font-display text-2xl leading-tight font-semibold text-ink">
                  {progress.attempts > 0 ? (
                    <>
                      {progress.bestScore}
                      <span className="text-sm font-normal text-muted"> / {MAX_QUIZ_SCORE}</span>
                    </>
                  ) : (
                    <span className="text-base font-normal text-muted">还没有</span>
                  )}
                </dd>
              </div>
              <div className="rounded-[18px] bg-paper-deep p-3">
                <dt className="text-xs leading-5 text-muted">玩过几轮</dt>
                <dd className="mt-0.5 font-display text-2xl leading-tight font-semibold text-ink">
                  {progress.attempts}
                  <span className="text-sm font-normal text-muted"> 轮</span>
                </dd>
              </div>
            </dl>

            <p className="mt-4 text-sm leading-7 text-muted">
              已解锁 <strong className="text-ink">{progress.unlockedTierIds.length}</strong> / {quizTiers.length} 种称号
            </p>
            <ul aria-label="称号解锁记录" className="mt-2 flex flex-wrap gap-2">
              {quizTiers.map((tier) => {
                const unlocked = progress.unlockedTierIds.includes(tier.id)
                return (
                  <li key={tier.id}>
                    <span
                      className={`inline-flex items-center gap-1 rounded-tag px-2.5 py-1 text-xs leading-5 ${
                        unlocked
                          ? 'bg-leaf-soft font-medium text-leaf'
                          : 'border border-dashed border-line-strong text-muted'
                      }`}
                    >
                      <span aria-hidden="true">{unlocked ? '✓' : '·'}</span>
                      {tier.title}
                      {unlocked ? '' : ' · 未解锁'}
                    </span>
                  </li>
                )
              })}
            </ul>

            <p className="mt-4 text-sm leading-7 text-muted">
              这六道题、四档称号和悄悄话都只是示例。成绩只留在这台设备上，刷新后还在；重玩只刷新最高分和新称号，不会把已经解锁的收回去。
            </p>
            <p className="mt-3 text-xs leading-5 text-muted">
              当前进度：最高 {progress.attempts > 0 ? progress.bestScore : 0} 分，已玩 {progress.attempts} 轮。
            </p>
          </aside>
        </div>
      </div>
    </div>
  )
}
