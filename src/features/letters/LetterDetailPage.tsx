import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { BookhouseBackLink } from '../../components/layout/BookhouseBackLink.tsx'
import { BackendUnavailable } from '../../components/backend/BackendUnavailable'
import { Button, buttonClassName, Dialog } from '../../components/ui'
import { moodById } from '../../content/moods'
import {
  formatLetterDate,
  letterStatusLabel,
  sortRepliesByTime,
  type LetterRecord,
  type LetterReplyRecord,
} from '../../lib/letters'
import { describeBackendError, isBackendConfigured } from '../../lib/supabase'
import { usePageTitle } from '../../lib/usePageTitle'
import { useSupabaseSession } from '../../lib/useSupabaseSession'

export function LetterDetailPage() {
  usePageTitle('一封信')
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const location = useLocation()
  const justSent = (location.state as { justSent?: boolean } | null)?.justSent === true
  const { supabase, user, loading } = useSupabaseSession()
  const [letter, setLetter] = useState<LetterRecord | null>(null)
  const [replies, setReplies] = useState<LetterReplyRecord[]>([])
  const [fetchState, setFetchState] = useState<'idle' | 'loading' | 'ready' | 'error'>('idle')
  const [error, setError] = useState('')
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState('')

  useEffect(() => {
    if (!supabase || !user || !id) {
      setLetter(null)
      setReplies([])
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
      .eq('id', id)
      .maybeSingle()
      .then(async ({ data, error: fetchError }) => {
        if (!active) return
        if (fetchError) {
          setError(describeBackendError(fetchError))
          setFetchState('error')
          return
        }
        if (!data) {
          setLetter(null)
          setReplies([])
          setFetchState('ready')
          return
        }
        setLetter(data as LetterRecord)
        const replyResult = await supabase
          .from('letter_replies')
          .select('id,letter_id,admin_id,body,created_at')
          .eq('letter_id', id)
          .order('created_at', { ascending: true })
        if (!active) return
        if (replyResult.error) {
          setError(describeBackendError(replyResult.error))
          setFetchState('error')
          return
        }
        setReplies(sortRepliesByTime((replyResult.data ?? []) as LetterReplyRecord[]))
        setFetchState('ready')
      })
    return () => {
      active = false
    }
  }, [id, supabase, user])

  async function handleDelete() {
    if (!supabase || !letter || deleting) return
    setDeleting(true)
    setDeleteError('')
    const { data, error: deleteErrorResult } = await supabase
      .from('letters')
      .delete()
      .eq('id', letter.id)
      .select('id')
    setDeleting(false)
    if (deleteErrorResult) {
      setDeleteError(describeBackendError(deleteErrorResult))
      return
    }
    if (!data || data.length === 0) {
      setDeleteError('没能删掉这封信。它可能已经不在你的信箱里了。')
      return
    }
    navigate('/letters', { replace: true, state: { justDeleted: true } })
  }

  if (!isBackendConfigured) {
    return (
      <BackendUnavailable
        eyebrow="小荔枝信箱"
        title="一封信"
        description="这里会安静地放着写给小荔枝的信，以及她给你的回复。"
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

        {justSent ? (
          <p
            role="status"
            className="mt-3 rounded-[18px] border border-line bg-leaf-soft px-4 py-3 text-sm leading-7 text-ink"
          >
            信已经放进信箱了。它现在只是“等待小荔枝看到”，不是说已经收到了回复。
          </p>
        ) : null}

        {loading || fetchState === 'loading' ? (
          <p className="mt-8 text-sm leading-7 text-muted">正在打开这封信…</p>
        ) : !user ? (
          <section className="mt-5 rounded-card border border-line bg-paper p-5 shadow-paper sm:p-8">
            <h1 className="font-display text-[clamp(1.8rem,7vw,2.7rem)] leading-tight font-semibold text-ink">
              先找到你的匿名身份
            </h1>
            <p className="mt-3 text-sm leading-7 text-muted">
              信箱里的信只属于写它的那枚匿名身份。换浏览器或清掉站点数据之后，原来的信不会自动找回来。
            </p>
            <Link to="/letters" className={buttonClassName({ variant: 'primary', className: 'mt-4' })}>
              去看我的信箱
            </Link>
          </section>
        ) : fetchState === 'error' ? (
          <div role="alert" className="mt-6 rounded-card border border-line bg-paper p-5 shadow-paper">
            <p className="text-sm leading-7 text-danger">{error}</p>
            <Link to="/letters" className={buttonClassName({ variant: 'secondary', className: 'mt-3' })}>
              回到信箱
            </Link>
          </div>
        ) : !letter ? (
          <section className="mt-5 rounded-card border border-line bg-paper p-5 shadow-paper sm:p-8">
            <h1 className="font-display text-[clamp(1.8rem,7vw,2.7rem)] leading-tight font-semibold text-ink">
              这封信不在你的信箱里
            </h1>
            <p className="mt-3 text-sm leading-7 text-muted">
              可能链接写错了，也可能这封信属于另一枚匿名身份。别人的信不会被显示出来。
            </p>
            <Link to="/letters" className={buttonClassName({ variant: 'primary', className: 'mt-4' })}>
              去看我的信箱
            </Link>
          </section>
        ) : (
          <>
            <header className="mt-4">
              <p className="text-sm leading-6 font-medium text-leaf">小荔枝信箱 · 一封信</p>
              <h1 className="mt-2 font-display text-[clamp(1.8rem,7vw,2.7rem)] leading-tight font-semibold text-ink">
                {letter.nickname_snapshot} 的信
              </h1>
              <div className="mt-3 flex flex-wrap items-center gap-2">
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
                <span className="text-xs leading-5 text-muted">
                  写于 {formatLetterDate(letter.created_at)}（北京时间）
                </span>
              </div>
            </header>

            <article className="mt-5 rounded-card border border-line bg-paper p-5 shadow-paper sm:p-8">
              <p className="text-xs leading-5 font-semibold tracking-[0.06em] text-leaf">信的内容</p>
              <p className="mt-3 text-[1.02rem] leading-8 break-words whitespace-pre-wrap text-ink">
                {letter.body}
              </p>
              <p className="mt-5 border-t border-line pt-3 text-xs leading-5 text-muted">
                这封信按纯文字显示，不会被当成 HTML。它只对你和小荔枝可见。
              </p>
            </article>

            <section
              aria-labelledby="letter-replies-title"
              className="mt-5 rounded-card border border-line bg-paper p-5 shadow-paper sm:p-8"
            >
              <p className="text-sm leading-6 font-medium text-leaf">小荔枝的回信</p>
              <h2
                id="letter-replies-title"
                className="mt-1 font-display text-2xl leading-snug font-semibold text-ink"
              >
                {replies.length > 0 ? `这里有 ${replies.length} 封回信` : '回信还在路上'}
              </h2>

              {replies.length > 0 ? (
                <ol className="mt-4 space-y-3">
                  {replies.map((reply) => (
                    <li
                      key={reply.id}
                      className="rounded-[20px] border border-line bg-paper-deep p-4 sm:p-5"
                    >
                      <p className="text-xs leading-5 text-muted">
                        {formatLetterDate(reply.created_at)}（北京时间）
                      </p>
                      <p className="mt-2 text-[0.98rem] leading-8 break-words whitespace-pre-wrap text-ink">
                        {reply.body}
                      </p>
                    </li>
                  ))}
                </ol>
              ) : (
                <p className="mt-2 text-sm leading-7 text-muted">
                  {letter.status === 'handled'
                    ? '小荔枝已经看过这封信，这次没有留下回信。她不回信，也不代表这封信不重要。'
                    : '信已经寄到。等小荔枝看到后，如果留了回信，就会出现在这里。小屋不会发提醒，也不用一直来刷新。'}
                </p>
              )}
            </section>

            <section
              aria-label="管理这封信"
              className="mt-5 flex flex-col items-start gap-3 rounded-card border border-line bg-paper p-5 sm:flex-row sm:items-center sm:justify-between"
            >
              <p className="text-sm leading-7 text-muted">
                想收回这封信时，可以自己删掉。删掉后回信也会一起消失，不能恢复。
              </p>
              <Button
                type="button"
                variant="danger"
                size="sm"
                onClick={() => {
                  setDeleteError('')
                  setConfirmDelete(true)
                }}
              >
                删除这封信
              </Button>
            </section>

            <Dialog
              open={confirmDelete}
              onClose={() => {
                if (!deleting) setConfirmDelete(false)
              }}
              title="删掉这封信？"
              description="信和回信都会一起消失，而且不能恢复。"
              size="compact"
              footer={
                <>
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => setConfirmDelete(false)}
                    disabled={deleting}
                  >
                    先留着
                  </Button>
                  <Button
                    type="button"
                    variant="danger"
                    onClick={handleDelete}
                    loading={deleting}
                  >
                    删掉这封信
                  </Button>
                </>
              }
            >
              {deleteError ? (
                <p role="alert" className="text-sm leading-7 text-danger">
                  {deleteError}
                </p>
              ) : null}
            </Dialog>
          </>
        )}
      </div>
    </div>
  )
}
