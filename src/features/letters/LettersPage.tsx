import { BookhouseBackLink } from '../../components/layout/BookhouseBackLink.tsx'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { BackendUnavailable } from '../../components/backend/BackendUnavailable'
import { buttonClassName } from '../../components/ui'
import { moodById } from '../../content/moods'
import { usePageTitle } from '../../lib/usePageTitle'
import { formatLetterDate, letterStatusLabel, type LetterRecord } from '../../lib/letters'
import { useSupabaseSession } from '../../lib/useSupabaseSession'
import { describeBackendError, isBackendConfigured } from '../../lib/supabase'

export function LettersPage() {
  usePageTitle('小荔枝信箱')
  const { supabase, user, loading } = useSupabaseSession()
  const [letters, setLetters] = useState<LetterRecord[]>([])
  const [fetchState, setFetchState] = useState<'idle' | 'loading' | 'ready' | 'error'>('idle')
  const [error, setError] = useState('')

  useEffect(() => {
    if (!supabase || !user) {
      setLetters([])
      setFetchState('idle')
      return
    }
    let active = true
    setFetchState('loading')
    setError('')
    supabase
      .from('letters')
      .select(
        'id,author_id,nickname_snapshot,body,mood_tag,status,handled_at,handled_by,created_at',
      )
      .eq('author_id', user.id)
      .order('created_at', { ascending: false })
      .then(({ data, error: fetchError }) => {
        if (!active) return
        if (fetchError) {
          setError(describeBackendError(fetchError))
          setFetchState('error')
          return
        }
        setLetters((data ?? []) as LetterRecord[])
        setFetchState('ready')
      })
    return () => {
      active = false
    }
  }, [supabase, user])

  if (!isBackendConfigured) {
    return (
      <BackendUnavailable
        eyebrow="小荔枝信箱"
        title="小荔枝信箱"
        description="想认真说点什么的时候，可以把信留在这里。等后端配置好，只有你和小荔枝能看到它。"
      />
    )
  }

  return (
    <div className="page-shell pt-5 pb-16 sm:pt-7 sm:pb-20 lg:pt-8 lg:pb-24">
      <div className="mx-auto max-w-[52rem]">
        <BookhouseBackLink />

        <header className="mt-3 flex flex-col gap-4 sm:mt-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-sm leading-6 font-medium text-leaf">小荔枝信箱</p>
            <h1 className="mt-2 font-display text-[clamp(2rem,7.5vw,3rem)] leading-[1.2] font-semibold tracking-[0.01em] text-ink">
              小荔枝信箱
            </h1>
            <p className="mt-4 max-w-xl text-[1.02rem] leading-8 text-muted">
              写下的信只有你和小荔枝能看到。这里不发通知，回信会在你再来时安静地待着。
            </p>
          </div>
          <Link to="/letters/new" className={buttonClassName({ variant: 'primary' })}>
            写一封信
          </Link>
        </header>

        <section
          aria-label="我写过的小荔枝信箱"
          className="mt-7 rounded-card border border-line bg-paper p-5 shadow-paper sm:p-8"
        >
          {loading ? (
            <p className="text-sm leading-7 text-muted">正在翻看信箱…</p>
          ) : !user ? (
            <div className="rounded-[20px] border border-line bg-paper-deep p-5 sm:p-6">
              <h2 className="font-display text-2xl leading-snug font-semibold text-ink">
                还没写下第一封信
              </h2>
              <p className="mt-2 text-sm leading-7 text-muted">
                信箱会用一枚随机匿名身份记住你，不需要邮箱或手机号。这枚身份会在你寄出第一封信时才创建。
              </p>
              <Link
                to="/letters/new"
                className={buttonClassName({ variant: 'secondary', className: 'mt-4' })}
              >
                写下第一封
              </Link>
            </div>
          ) : fetchState === 'error' ? (
            <div role="alert" className="rounded-[20px] border border-line bg-paper-deep p-5">
              <p className="text-sm leading-7 text-danger">{error}</p>
              <button
                type="button"
                className={buttonClassName({ variant: 'secondary', size: 'sm', className: 'mt-3' })}
                onClick={() => {
                  setFetchState('idle')
                  setError('')
                  // 通过更改本地 key 触发查询：重新挂载最简单，这里直接重新取一次。
                  if (!supabase || !user) return
                  setFetchState('loading')
                  supabase
                    .from('letters')
                    .select(
                      'id,author_id,nickname_snapshot,body,mood_tag,status,handled_at,handled_by,created_at',
                    )
                    .eq('author_id', user.id)
                    .order('created_at', { ascending: false })
                    .then(({ data, error: retryError }) => {
                      if (retryError) {
                        setError(describeBackendError(retryError))
                        setFetchState('error')
                      } else {
                        setLetters((data ?? []) as LetterRecord[])
                        setFetchState('ready')
                      }
                    })
                }}
              >
                再试一次
              </button>
            </div>
          ) : fetchState === 'loading' ? (
            <p className="text-sm leading-7 text-muted">正在翻看信箱…</p>
          ) : letters.length === 0 ? (
            <div className="rounded-[20px] border border-line bg-paper-deep p-5 sm:p-6">
              <h2 className="font-display text-2xl leading-snug font-semibold text-ink">
                信箱里还空着
              </h2>
              <p className="mt-2 text-sm leading-7 text-muted">
                不急着写。等有一句话想在夜里放下时，再来就好。
              </p>
              <Link
                to="/letters/new"
                className={buttonClassName({ variant: 'secondary', className: 'mt-4' })}
              >
                写一封信
              </Link>
            </div>
          ) : (
            <ul aria-label="我写过的信" className="space-y-3">
              {letters.map((letter) => (
                <li key={letter.id}>
                  <Link
                    to={`/letters/${letter.id}`}
                    className="block rounded-[20px] border border-line bg-canvas p-4 no-underline transition-colors hover:border-line-strong hover:bg-paper-deep sm:p-5"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-tag bg-honey-soft px-2.5 py-1 text-xs leading-5 font-medium text-on-honey-soft">
                        {moodById[letter.mood_tag]?.label ?? '心情'}
                      </span>
                      <span
                        className={`rounded-tag px-2.5 py-1 text-xs leading-5 font-medium ${
                          letter.status === 'handled'
                            ? 'bg-leaf-soft text-leaf'
                            : 'bg-paper-deep text-muted'
                        }`}
                      >
                        {letterStatusLabel(letter.status)}
                      </span>
                      <span className="ml-auto text-xs leading-5 text-muted">
                        {formatLetterDate(letter.created_at)}
                      </span>
                    </div>
                    <p className="mt-3 line-clamp-3 text-[0.97rem] leading-8 whitespace-pre-wrap text-ink">
                      {letter.body}
                    </p>
                    <span className="mt-2 inline-flex items-center gap-1.5 text-sm font-medium text-leaf">
                      读这封信
                      <span aria-hidden="true">→</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  )
}
