import { BookhouseBackLink } from '../../components/layout/BookhouseBackLink.tsx'
import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Button } from '../../components/ui'
import {
  lightChatTopics,
  type LightChatEnding,
  type LightChatOption,
} from '../../content/lightChat'
import { getDailyTopicIndex } from '../../lib/chat'
import { usePageTitle } from '../../lib/usePageTitle'

type ChatStage = 'start' | 'followup' | 'done'

interface ChatTurn {
  id: string
  speaker: 'you' | 'cabin'
  label: string
  text: string
}

function getStage(
  selectedOption: LightChatOption | null,
  selectedEnding: LightChatEnding | null,
): ChatStage {
  if (!selectedOption) return 'start'
  if (selectedOption.followUp && !selectedEnding) return 'followup'
  return 'done'
}

export function ChatPage() {
  usePageTitle('轻聊天')
  const [topicIndex, setTopicIndex] = useState(() =>
    getDailyTopicIndex(new Date(), lightChatTopics.length),
  )
  const [selectedOption, setSelectedOption] = useState<LightChatOption | null>(null)
  const [selectedEnding, setSelectedEnding] = useState<LightChatEnding | null>(null)
  const topicHeadingRef = useRef<HTMLHeadingElement>(null)
  const optionsRef = useRef<HTMLDivElement>(null)
  const doneRef = useRef<HTMLDivElement>(null)
  const moveFocusAfterTurnRef = useRef(false)

  const topic = lightChatTopics[topicIndex] ?? lightChatTopics[0]
  const stage = getStage(selectedOption, selectedEnding)

  const turns: ChatTurn[] = []
  if (selectedOption) {
    turns.push({
      id: 'first-choice',
      speaker: 'you',
      label: '你选的',
      text: selectedOption.label,
    })
    turns.push({
      id: 'first-reply',
      speaker: 'cabin',
      label: '小屋的预设回复',
      text: selectedOption.response,
    })
    if (selectedOption.followUp && !selectedEnding) {
      turns.push({
        id: 'followup-prompt',
        speaker: 'cabin',
        label: '小屋的预设回复',
        text: selectedOption.followUp.prompt,
      })
    }
    if (selectedEnding) {
      turns.push({
        id: 'second-choice',
        speaker: 'you',
        label: '你选的',
        text: selectedEnding.label,
      })
      turns.push({
        id: 'closing-reply',
        speaker: 'cabin',
        label: '小屋的预设回复',
        text: selectedEnding.response,
      })
    }
  }

  useEffect(() => {
    if (!moveFocusAfterTurnRef.current) return
    moveFocusAfterTurnRef.current = false

    if (stage === 'followup') {
      optionsRef.current?.querySelector<HTMLButtonElement>('button')?.focus()
    } else if (stage === 'done') {
      doneRef.current?.querySelector<HTMLButtonElement>('button')?.focus()
    }
  }, [stage])

  function chooseInitialOption(option: LightChatOption) {
    moveFocusAfterTurnRef.current = true
    setSelectedOption(option)
    setSelectedEnding(null)
  }

  function chooseEnding(ending: LightChatEnding) {
    moveFocusAfterTurnRef.current = true
    setSelectedEnding(ending)
  }

  function focusTopicHeading() {
    const focus = () => {
      topicHeadingRef.current?.focus({ preventScroll: false })
    }
    if (typeof window.requestAnimationFrame === 'function') {
      window.requestAnimationFrame(focus)
    } else {
      focus()
    }
  }

  function restartTopic() {
    moveFocusAfterTurnRef.current = false
    setSelectedOption(null)
    setSelectedEnding(null)
    focusTopicHeading()
  }

  function nextTopic() {
    moveFocusAfterTurnRef.current = false
    setSelectedOption(null)
    setSelectedEnding(null)
    setTopicIndex((current) => (current + 1) % lightChatTopics.length)
    focusTopicHeading()
  }

  const activeOptions =
    stage === 'start'
      ? topic.options
      : stage === 'followup' && selectedOption?.followUp
        ? selectedOption.followUp.options
        : []

  return (
    <div className="page-shell pt-5 pb-16 sm:pt-7 sm:pb-20 lg:pt-8 lg:pb-24">
      <div className="mx-auto max-w-[50rem]">
        <BookhouseBackLink />

        <header className="mt-3 sm:mt-4">
          <p className="text-sm leading-6 font-medium text-leaf">轻聊天</p>
          <h1 className="mt-2 font-display text-[clamp(2rem,7.5vw,3rem)] leading-[1.2] font-semibold tracking-[0.01em] text-ink">
            聊两句，不用想太多。
          </h1>
          <p className="mt-4 max-w-2xl text-[1.02rem] leading-8 text-muted">
            每次只聊一个小话题，没有标准答案，也不用把话说得漂亮。
          </p>
        </header>

        <div
          role="note"
          className="mt-6 flex items-start gap-3 rounded-card border border-line bg-leaf-soft px-4 py-3 text-sm leading-7 text-ink sm:px-5"
        >
          <span
            aria-hidden="true"
            className="mt-1.5 inline-flex size-6 shrink-0 items-center justify-center rounded-full bg-paper font-display text-sm font-semibold text-leaf"
          >
            屋
          </span>
          <p>
            <strong className="font-semibold">这是小屋里的预设回复：</strong>
            不联网，不是真人，也不是通用 AI。换页后不会记得这次聊天。
          </p>
        </div>

        <section
          aria-labelledby="chat-topic-prompt"
          className="mt-5 rounded-card border border-line bg-paper p-5 shadow-paper sm:p-8"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <p className="text-xs leading-5 font-semibold tracking-[0.16em] text-leaf">
                今日话题卡
              </p>
              <span className="rounded-tag bg-honey-soft px-2.5 py-1 text-xs leading-5 font-medium text-on-honey-soft">
                示例脚本 · 待小荔枝替换
              </span>
            </div>
            <Button type="button" variant="quiet" size="sm" onClick={nextTopic}>
              换一张话题
              <span aria-hidden="true">↻</span>
            </Button>
          </div>

          <p className="mt-4 text-sm leading-6 font-medium text-muted">{topic.title}</p>
          <h2
            ref={topicHeadingRef}
            id="chat-topic-prompt"
            tabIndex={-1}
            className="mt-1.5 scroll-mt-28 font-display text-[1.65rem] leading-snug font-semibold text-ink focus:outline-none sm:text-[1.9rem]"
          >
            {topic.prompt}
          </h2>

          <div
            role="log"
            aria-live="polite"
            aria-relevant="additions text"
            aria-label="预设对话记录"
            className="mt-5 space-y-3 empty:mt-0"
          >
            {turns.map((turn) => (
              <div
                key={turn.id}
                className={`flex ${turn.speaker === 'you' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[92%] rounded-[20px] px-4 py-3 text-[0.95rem] leading-7 sm:max-w-[82%] ${
                    turn.speaker === 'you'
                      ? 'rounded-br-[6px] bg-lychee-soft text-ink'
                      : 'rounded-bl-[6px] border border-line bg-canvas text-ink'
                  }`}
                >
                  <p
                    className={`mb-1 text-xs leading-5 font-medium ${
                      turn.speaker === 'you' ? 'text-lychee-deep' : 'text-leaf'
                    }`}
                  >
                    {turn.label}：
                  </p>
                  <p>{turn.text}</p>
                </div>
              </div>
            ))}
          </div>

          {activeOptions.length > 0 ? (
            <div
              ref={optionsRef}
              role="group"
              aria-label="可选回答"
              className="mt-5 grid gap-2.5"
            >
              <p className="text-sm leading-6 text-muted">
                {stage === 'followup' ? '再选一句靠近的，或者看到这里就停下也可以。' : '选一个靠近的，没有标准答案。'}
              </p>
              {activeOptions.map((option) => (
                <button
                  key={option.id}
                  type="button"
                  onClick={() =>
                    stage === 'start'
                      ? chooseInitialOption(option as LightChatOption)
                      : chooseEnding(option as LightChatEnding)
                  }
                  className="group flex min-h-12 w-full items-center justify-between gap-3 rounded-button border border-line-strong bg-canvas px-4 py-3 text-left text-[0.95rem] leading-6 text-ink transition-colors duration-200 hover:border-leaf hover:bg-leaf-soft"
                >
                  <span>{option.label}</span>
                  <span
                    aria-hidden="true"
                    className="shrink-0 text-leaf transition-transform duration-200 group-hover:translate-x-0.5"
                  >
                    →
                  </span>
                </button>
              ))}
            </div>
          ) : null}

          {stage === 'done' ? (
            <div
              ref={doneRef}
              className="mt-6 rounded-[18px] border border-line bg-paper-deep p-4 sm:p-5"
            >
              <p className="text-sm leading-6 font-medium text-leaf">聊到这儿</p>
              <p className="mt-1 text-[0.95rem] leading-7 text-muted">
                不用接着想。能说出来一点，已经很好。想继续时，可以再选一次，或者换一张话题卡。
              </p>
              <div className="mt-4 flex flex-col gap-2.5 sm:flex-row">
                <Button type="button" variant="primary" onClick={restartTopic}>
                  再聊一次
                </Button>
                <Button type="button" variant="secondary" onClick={nextTopic}>
                  下一张话题
                </Button>
              </div>
            </div>
          ) : null}

          <p className="mt-6 border-t border-line pt-4 text-sm leading-7 text-muted">
            想安静一会儿？可以去
            <Link
              to="/quiet"
              className="mx-1 inline-flex min-h-11 items-center rounded-md px-1 font-medium text-leaf underline decoration-line-strong underline-offset-4 transition-colors hover:text-ink"
            >
              安静模式
            </Link>
            坐会儿，不用继续回答。
          </p>
        </section>
      </div>
    </div>
  )
}
