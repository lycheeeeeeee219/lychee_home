import { BookhouseBackLink } from '../../components/layout/BookhouseBackLink.tsx'
import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { BackendUnavailable } from '../../components/backend/BackendUnavailable'
import { buttonClassName } from '../../components/ui'
import { TOPIC_ANSWER_MARKER, getDailyTopic } from '../../content/topics'
import { readVisitorMemory } from '../../lib/storage'
import { describeBackendError, ensureAnonymousSession, isBackendConfigured } from '../../lib/supabase'
import { usePageTitle } from '../../lib/usePageTitle'
import { useSupabaseSession } from '../../lib/useSupabaseSession'
import {
  WALL_BODY_MAX_LENGTH,
  countWallChars,
  newClientToken,
  normalizeWallText,
  readTopicDraft,
  validateWallBody,
  validateWallNickname,
  wallNickname,
  writeTopicDraft,
} from '../../lib/wall'
import { OwnWallPosts } from './OwnWallPosts'

export function TodayTopicPage() {
  usePageTitle('今日话题')
  const { supabase } = useSupabaseSession()
  const topic = getDailyTopic()
  const [draftSeed] = useState(() => readTopicDraft(topic.slug))
  const [nickname, setNickname] = useState(
    () => draftSeed?.nickname ?? readVisitorMemory().nickname ?? '',
  )
  const [body, setBody] = useState(() => draftSeed?.body ?? '')
  const [selectedPreset, setSelectedPreset] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState('')
  const [submitNotice, setSubmitNotice] = useState('')
  const [ownRefreshKey, setOwnRefreshKey] = useState(0)
  const requestRef = useRef<{ body: string; nickname: string; token: string } | null>(null)

  useEffect(() => {
    writeTopicDraft({ topicSlug: topic.slug, nickname, body })
  }, [body, nickname, topic.slug])

  async function submitAnswer(rawBody: string, fromPreset: boolean) {
    if (!supabase || submitting) return
    setSubmitError('')
    setSubmitNotice('')

    const cleanNickname = wallNickname(nickname)
    const nicknameError = validateWallNickname(cleanNickname)
    if (nicknameError) {
      setSubmitError(nicknameError)
      return
    }
    const cleanBody = normalizeWallText(rawBody)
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
        previous && previous.body === cleanBody && previous.nickname === cleanNickname
          ? previous
          : { body: cleanBody, nickname: cleanNickname, token: newClientToken() }
      requestRef.current = request
      const inserted = await supabase
        .from('wall_posts')
        .insert({
          author_id: session.user.id,
          nickname_snapshot: cleanNickname,
          kind: 'topic',
          topic_slug: topic.slug,
          body: cleanBody,
          status: 'pending',
          client_token: request.token,
        })
        .select('id')
        .single()
      let saveError = inserted.error
      if (saveError?.code === '23505') {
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
      setSelectedPreset(null)
      setSubmitNotice(
        fromPreset
          ? '这个预设回答已经放进待审核的小篮子。等小荔枝看到后，就会挂出来。'
          : '你的回答已经放进待审核的小篮子。等小荔枝看到后，就会挂出来。',
      )
      setOwnRefreshKey((value) => value + 1)
    } catch (error) {
      setSubmitError(describeBackendError(error))
    } finally {
      setSubmitting(false)
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    void submitAnswer(body, false)
  }

  if (!isBackendConfigured) {
    return (
      <BackendUnavailable
        eyebrow="今日话题"
        title="今日话题"
        description="每天一个小话题，可以选一个预设回答，也可以写一小段自己的话。回答会先进入留言墙审核，不会直接公开。"
      />
    )
  }

  const bodyCount = countWallChars(normalizeWallText(body))

  return (
    <div className="page-shell pt-5 pb-16 sm:pt-7 sm:pb-20 lg:pt-8 lg:pb-24">
      <div className="mx-auto max-w-[54rem]">
        <BookhouseBackLink />

        <header className="mt-3 sm:mt-4">
          <p className="text-sm leading-6 font-medium text-leaf">今日话题 · {TOPIC_ANSWER_MARKER}</p>
          <h1 className="mt-2 font-display text-[clamp(2rem,7.5vw,3rem)] leading-[1.2] font-semibold tracking-[0.01em] text-ink">
            今天，想聊点什么？
          </h1>
          <p className="mt-4 max-w-2xl text-[1.02rem] leading-8 text-muted">
            每天一个小话题，按北京时间的日期稳定轮换。选一个预设回答，或者写一小段自己的话；提交后会进入留言墙待审核队列，不会直接公开。
          </p>
        </header>

        <section
          aria-labelledby="today-topic-title"
          className="mt-7 rounded-card border border-line bg-paper p-5 shadow-paper sm:p-8"
        >
          <p className="text-sm leading-6 font-medium text-leaf">今天的小话题</p>
          <h2
            id="today-topic-title"
            className="mt-2 font-display text-[clamp(1.55rem,5.5vw,2.2rem)] leading-[1.4] font-semibold text-ink"
          >
            {topic.title}
          </h2>
          <p className="mt-3 text-[1.02rem] leading-8 text-muted">{topic.intro}</p>

          <label htmlFor="topic-nickname" className="mt-6 block text-sm leading-6 font-medium text-ink">
            大家怎么称呼你？
          </label>
          <input
            id="topic-nickname"
            value={nickname}
            onChange={(event) => setNickname(event.target.value)}
            autoComplete="nickname"
            placeholder="一位朋友"
            className="mt-1.5 min-h-11 w-full max-w-sm rounded-[14px] border border-line-strong bg-canvas px-3.5 text-base text-ink placeholder:text-muted"
          />
          <p className="mt-1 text-xs leading-5 text-muted">1～20 字，留空会用“一位朋友”。</p>

          <fieldset className="mt-6">
            <legend className="text-sm leading-6 font-medium text-ink">
              预设回答（点一个，就会把它送去审核）
            </legend>
            <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
              {topic.answers.map((answer) => (
                <button
                  key={answer}
                  type="button"
                  disabled={submitting}
                  aria-pressed={selectedPreset === answer}
                  onClick={() => {
                    setSelectedPreset(answer)
                    setSubmitError('')
                    setSubmitNotice('')
                    void submitAnswer(answer, true)
                  }}
                  className={`min-h-12 rounded-[16px] border px-4 py-2.5 text-left text-sm leading-6 font-medium transition-colors ${
                    selectedPreset === answer
                      ? 'border-lychee bg-lychee-soft text-ink'
                      : 'border-line-strong bg-paper text-ink hover:border-lychee'
                  }`}
                >
                  {answer}
                </button>
              ))}
            </div>
          </fieldset>

          <div className="my-6 flex items-center gap-3 text-xs text-muted" aria-hidden="true">
            <span className="h-px flex-1 bg-line" />
            或者自己写一小段
            <span className="h-px flex-1 bg-line" />
          </div>

          <form onSubmit={handleSubmit} noValidate>
            <div className="flex items-end justify-between gap-2">
              <label htmlFor="topic-body" className="text-sm leading-6 font-medium text-ink">
                我的回答
              </label>
              <span
                id="topic-body-count"
                className={`text-xs leading-5 ${bodyCount > WALL_BODY_MAX_LENGTH ? 'text-danger' : 'text-muted'}`}
              >
                {bodyCount} / {WALL_BODY_MAX_LENGTH}
              </span>
            </div>
            <textarea
              id="topic-body"
              value={body}
              onChange={(event) => {
                setBody(event.target.value)
                setSelectedPreset(null)
              }}
              rows={4}
              aria-describedby="topic-body-count"
              placeholder="写一小段自己的话也可以。不要写密码、身份证号等敏感信息。"
              className="mt-1.5 w-full rounded-[16px] border border-line-strong bg-canvas px-3.5 py-2.5 text-base leading-7 text-ink placeholder:text-muted"
            />
            <button
              type="submit"
              disabled={submitting}
              className={buttonClassName({ variant: 'primary', className: 'mt-4 w-full sm:w-auto' })}
            >
              {submitting ? '正在放进小篮子…' : '把回答送去审核'}
            </button>
          </form>

          {submitError ? (
            <div
              role="alert"
              className="mt-4 rounded-[16px] border border-line bg-paper-deep px-4 py-3"
            >
              <p className="text-sm leading-7 text-danger">{submitError}</p>
              {selectedPreset ? (
                <p className="mt-1 text-xs leading-6 text-muted">
                  刚才选的回答还在，再点一次就能重试。
                </p>
              ) : null}
            </div>
          ) : null}
          {submitNotice ? (
            <p
              role="status"
              className="mt-4 rounded-[16px] border border-line bg-paper-deep px-4 py-3 text-sm leading-7 text-ink"
            >
              {submitNotice}
            </p>
          ) : null}

          <p className="mt-5 text-xs leading-6 text-muted">
            回答会以“今日话题”的类型进入公开留言墙审核；通过后会显示你的昵称、回答和北京时间。
          </p>
        </section>

        <div className="mt-4 flex flex-wrap gap-3">
          <Link to="/wall" className={buttonClassName({ variant: 'secondary', size: 'sm' })}>
            去公开留言墙看看
          </Link>
        </div>

        <OwnWallPosts refreshKey={ownRefreshKey} topicOnly />
      </div>
    </div>
  )
}
