import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { BackendUnavailable } from '../../components/backend/BackendUnavailable'
import { Button, buttonClassName, Dialog } from '../../components/ui'
import { getPostcardIllustration } from '../../content/postcards'
import { usePageTitle } from '../../lib/usePageTitle'
import { describeBackendError, isBackendConfigured } from '../../lib/supabase'
import {
  WALL_KIND_META,
  formatWallDate,
  wallStatusChipClass,
  wallStatusLabel,
  wallStatusPriority,
  type ModerationStatus,
  type PostcardRecord,
  type WallPostRecord,
} from '../../lib/wall'
import { useAdminStatus } from './useAdminStatus'
import { PostcardArt } from '../postcards/PostcardArt'

type ModerationTable = 'wall' | 'postcard'

function sortForReview<T extends { status: ModerationStatus; created_at: string }>(rows: T[]): T[] {
  return [...rows].sort((left, right) => {
    const byStatus = wallStatusPriority(left.status) - wallStatusPriority(right.status)
    if (byStatus !== 0) return byStatus
    return new Date(right.created_at).getTime() - new Date(left.created_at).getTime()
  })
}

export function AdminWallPage() {
  usePageTitle('公开内容审核')
  const { supabase, user, loading, adminState, adminError } = useAdminStatus()
  const [wallPosts, setWallPosts] = useState<WallPostRecord[]>([])
  const [postcards, setPostcards] = useState<PostcardRecord[]>([])
  const [fetchState, setFetchState] = useState<'idle' | 'loading' | 'ready' | 'error'>('idle')
  const [fetchError, setFetchError] = useState('')
  const [actionBusy, setActionBusy] = useState('')
  const [actionNotice, setActionNotice] = useState('')
  const [actionError, setActionError] = useState('')
  const [deleteTarget, setDeleteTarget] = useState<{
    table: ModerationTable
    id: string
    label: string
  } | null>(null)

  const loadAll = useCallback(async () => {
    if (!supabase || !user || adminState !== 'admin') return
    setFetchState('loading')
    setFetchError('')
    const [wallResult, postcardResult] = await Promise.all([
      supabase.from('wall_posts').select('*').order('created_at', { ascending: false }),
      supabase.from('postcards').select('*').order('created_at', { ascending: false }),
    ])
    const firstError = wallResult.error ?? postcardResult.error
    if (firstError) {
      setFetchError(describeBackendError(firstError))
      setFetchState('error')
      return
    }
    setWallPosts(sortForReview((wallResult.data ?? []) as WallPostRecord[]))
    setPostcards(sortForReview((postcardResult.data ?? []) as PostcardRecord[]))
    setFetchState('ready')
  }, [adminState, supabase, user])

  useEffect(() => {
    if (adminState === 'admin') void loadAll()
  }, [adminState, loadAll])

  async function moderate(table: ModerationTable, id: string, status: Exclude<ModerationStatus, 'pending'>) {
    if (!supabase || actionBusy) return
    setActionBusy(`${table}:${id}:${status}`)
    setActionNotice('')
    setActionError('')
    const result =
      table === 'wall'
        ? await supabase.rpc('admin_set_wall_post_status', { p_post_id: id, p_status: status })
        : await supabase.rpc('admin_set_postcard_status', {
            p_postcard_id: id,
            p_status: status,
          })
    if (result.error) {
      setActionError(describeBackendError(result.error))
      setActionBusy('')
      return
    }
    setActionNotice(
      status === 'approved'
        ? '已经通过，这条内容会出现在公开墙上。'
        : status === 'rejected'
          ? '已驳回；只有作者能看到自己的未通过记录。'
          : '已隐藏，不再出现在公开墙上，作者能看到“已隐藏”。',
    )
    await loadAll()
    setActionBusy('')
  }

  async function confirmDelete() {
    if (!supabase || !deleteTarget || actionBusy) return
    setActionBusy('delete')
    setActionNotice('')
    setActionError('')
    const result =
      deleteTarget.table === 'wall'
        ? await supabase.rpc('admin_delete_wall_post', { p_post_id: deleteTarget.id })
        : await supabase.rpc('admin_delete_postcard', { p_postcard_id: deleteTarget.id })
    if (result.error) {
      setActionError(describeBackendError(result.error))
      setDeleteTarget(null)
      setActionBusy('')
      return
    }
    setDeleteTarget(null)
    setActionNotice('已经永久删掉这条内容，不能恢复。')
    await loadAll()
    setActionBusy('')
  }

  if (!isBackendConfigured) {
    return (
      <BackendUnavailable
        eyebrow="主人后台"
        title="公开内容审核"
        description="公开留言墙、今日话题和明信片的审核队列只对数据库白名单里的主人开放。没有审核通过的内容不会出现在公开墙上。"
      />
    )
  }

  return (
    <div className="page-shell pt-5 pb-16 sm:pt-7 sm:pb-20 lg:pt-8 lg:pb-24">
      <div className="mx-auto max-w-[64rem]">
        <Link
          to="/admin"
          className="inline-flex min-h-11 items-center gap-1.5 rounded-md pr-2 text-sm text-muted transition-colors hover:text-ink"
        >
          <span aria-hidden="true">←</span>
          回到主人后台
        </Link>
        <header className="mt-3 sm:mt-4">
          <p className="text-sm leading-6 font-medium text-leaf">主人后台 · 公开内容</p>
          <h1 className="mt-2 font-display text-[clamp(2rem,7.5vw,3rem)] leading-[1.2] font-semibold text-ink">
            公开内容审核
          </h1>
          <p className="mt-4 max-w-2xl text-[1.02rem] leading-8 text-muted">
            这里列出所有留言、今日话题回答和明信片，待审核的排在最前面。每次只处理一条；通过后会公开，驳回后只有作者能看到，隐藏会从公开墙取下。
          </p>
        </header>

        {loading || (user && adminState === 'checking') ? (
          <p className="mt-8 text-sm leading-7 text-muted">正在确认主人身份…</p>
        ) : !user ? (
          <section className="mt-7 rounded-card border border-line bg-paper p-5 shadow-paper sm:p-8">
            <h2 className="font-display text-2xl font-semibold text-ink">需要先登录</h2>
            <p className="mt-2 text-sm leading-7 text-muted">请用主人邮箱登录后再审核公开内容。</p>
            <Link to="/admin/login" className={buttonClassName({ variant: 'primary', className: 'mt-4' })}>
              去主人登录
            </Link>
          </section>
        ) : adminState === 'error' ? (
          <div role="alert" className="mt-6 rounded-card border border-line bg-paper p-5 shadow-paper">
            <p className="text-sm leading-7 text-danger">{adminError || '暂时无法确认管理员身份。'}</p>
            <Link to="/admin/login" className={buttonClassName({ variant: 'secondary', className: 'mt-4' })}>
              重新登录
            </Link>
          </div>
        ) : adminState === 'not-admin' ? (
          <section className="mt-7 rounded-card border border-line bg-paper p-5 shadow-paper sm:p-8">
            <h2 className="font-display text-2xl font-semibold text-ink">这个账号不在主人白名单里</h2>
            <p className="mt-2 text-sm leading-7 text-muted">
              公开内容审核只给数据库白名单里的主人。请回到主页用主人邮箱登录。
            </p>
            <Link to="/admin/login" className={buttonClassName({ variant: 'secondary', className: 'mt-4' })}>
              换一个邮箱登录
            </Link>
          </section>
        ) : adminState === 'admin' ? (
          <>
            {actionNotice ? (
              <p
                role="status"
                className="mt-6 rounded-[16px] border border-line bg-paper-deep px-4 py-3 text-sm leading-7 text-ink"
              >
                {actionNotice}
              </p>
            ) : null}
            {actionError ? (
              <p role="alert" className="mt-6 rounded-[16px] border border-line bg-paper-deep px-4 py-3 text-sm leading-7 text-danger">
                {actionError}
              </p>
            ) : null}

            {fetchState === 'loading' || fetchState === 'idle' ? (
              <p className="mt-8 text-sm leading-7 text-muted">正在翻看待审核的小篮子…</p>
            ) : fetchState === 'error' ? (
              <div role="alert" className="mt-6 rounded-card border border-line bg-paper p-5 shadow-paper">
                <p className="text-sm leading-7 text-danger">{fetchError}</p>
                <button
                  type="button"
                  onClick={() => void loadAll()}
                  className={buttonClassName({ variant: 'secondary', size: 'sm', className: 'mt-3' })}
                >
                  再试一次
                </button>
              </div>
            ) : (
              <>
                <section aria-labelledby="admin-wall-title" className="mt-8">
                  <div className="flex flex-wrap items-end justify-between gap-2">
                    <div>
                      <p className="text-sm leading-6 font-medium text-leaf">留言与今日话题</p>
                      <h2 id="admin-wall-title" className="mt-1 font-display text-2xl font-semibold text-ink">
                        留言审核
                      </h2>
                    </div>
                    <p className="text-sm leading-7 text-muted">
                      待审核 {wallPosts.filter((post) => post.status === 'pending').length} 条
                    </p>
                  </div>
                  {wallPosts.length === 0 ? (
                    <p className="mt-4 rounded-card border border-line bg-paper p-5 text-sm leading-7 text-muted shadow-paper">
                      现在还没有留言需要处理。
                    </p>
                  ) : (
                    <div className="mt-4 grid gap-4">
                      {wallPosts.map((post) => (
                        <article
                          key={post.id}
                          aria-label={`审核留言：${post.nickname_snapshot}`}
                          className="rounded-card border border-line bg-paper p-5 shadow-paper sm:p-6"
                        >
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className={`inline-flex rounded-tag px-2.5 py-1 text-xs leading-5 font-medium ${WALL_KIND_META[post.kind]?.chipClass ?? 'bg-line text-ink'}`}
                            >
                              {WALL_KIND_META[post.kind]?.label ?? '留言'}
                            </span>
                            <span
                              className={`inline-flex rounded-tag px-2.5 py-1 text-xs leading-5 font-medium ${wallStatusChipClass(post.status)}`}
                            >
                              {wallStatusLabel(post.status)}
                            </span>
                            <span className="text-sm leading-6 font-medium text-ink">
                              {post.nickname_snapshot}
                            </span>
                            <span className="ml-auto text-xs leading-5 text-muted">
                              {formatWallDate(post.created_at)}
                            </span>
                          </div>
                          <p className="mt-3 text-[1.02rem] leading-8 break-words whitespace-pre-wrap text-ink">
                            {post.body}
                          </p>
                          {post.topic_slug ? (
                            <p className="mt-2 text-xs leading-5 text-muted">话题编号：{post.topic_slug}</p>
                          ) : null}
                          <div className="mt-4 flex flex-wrap gap-2">
                            {post.status === 'pending' ? (
                              <>
                                <Button
                                  type="button"
                                  size="sm"
                                  loading={actionBusy === `wall:${post.id}:approved`}
                                  disabled={Boolean(actionBusy)}
                                  onClick={() => void moderate('wall', post.id, 'approved')}
                                >
                                  通过
                                </Button>
                                <Button
                                  type="button"
                                  variant="secondary"
                                  size="sm"
                                  disabled={Boolean(actionBusy)}
                                  onClick={() => void moderate('wall', post.id, 'rejected')}
                                >
                                  驳回
                                </Button>
                              </>
                            ) : post.status === 'approved' ? (
                              <Button
                                type="button"
                                variant="secondary"
                                size="sm"
                                disabled={Boolean(actionBusy)}
                                onClick={() => void moderate('wall', post.id, 'hidden')}
                              >
                                隐藏
                              </Button>
                            ) : (
                              <Button
                                type="button"
                                variant="secondary"
                                size="sm"
                                disabled={Boolean(actionBusy)}
                                onClick={() => void moderate('wall', post.id, 'approved')}
                              >
                                通过
                              </Button>
                            )}
                            <Button
                              type="button"
                              variant="danger"
                              size="sm"
                              disabled={Boolean(actionBusy)}
                              onClick={() =>
                                setDeleteTarget({
                                  table: 'wall',
                                  id: post.id,
                                  label: `${post.nickname_snapshot} 的留言`,
                                })
                              }
                            >
                              删除
                            </Button>
                          </div>
                        </article>
                      ))}
                    </div>
                  )}
                </section>

                <section aria-labelledby="admin-postcards-title" className="mt-10">
                  <div className="flex flex-wrap items-end justify-between gap-2">
                    <div>
                      <p className="text-sm leading-6 font-medium text-leaf">明信片</p>
                      <h2 id="admin-postcards-title" className="mt-1 font-display text-2xl font-semibold text-ink">
                        明信片审核
                      </h2>
                    </div>
                    <p className="text-sm leading-7 text-muted">
                      待审核 {postcards.filter((postcard) => postcard.status === 'pending').length} 张
                    </p>
                  </div>
                  {postcards.length === 0 ? (
                    <p className="mt-4 rounded-card border border-line bg-paper p-5 text-sm leading-7 text-muted shadow-paper">
                      现在还没有明信片需要处理。
                    </p>
                  ) : (
                    <div className="mt-4 grid gap-4">
                      {postcards.map((postcard) => (
                        <article
                          key={postcard.id}
                          aria-label={`审核明信片：${postcard.nickname_snapshot} 来自 ${postcard.city}`}
                          className="rounded-card border border-line bg-paper p-5 shadow-paper sm:p-6"
                        >
                          <div className="flex flex-col gap-4 sm:flex-row">
                            <PostcardArt
                              illustrationKey={postcard.illustration_key}
                              className="h-auto w-40 shrink-0 rounded-[14px]"
                            />
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <span
                                  className={`inline-flex rounded-tag px-2.5 py-1 text-xs leading-5 font-medium ${wallStatusChipClass(postcard.status)}`}
                                >
                                  {wallStatusLabel(postcard.status)}
                                </span>
                                <span className="text-sm leading-6 font-medium text-ink">
                                  {postcard.nickname_snapshot}
                                </span>
                                <span className="text-xs leading-5 text-muted">
                                  来自 {postcard.city}
                                </span>
                                <span className="ml-auto text-xs leading-5 text-muted">
                                  {formatWallDate(postcard.created_at)}
                                </span>
                              </div>
                              <p className="mt-2 text-xs leading-5 text-muted">
                                插画：{getPostcardIllustration(postcard.illustration_key)?.label ?? postcard.illustration_key}
                              </p>
                              <p className="mt-2 text-[1.02rem] leading-8 break-words whitespace-pre-wrap text-ink">
                                {postcard.message}
                              </p>
                              <div className="mt-4 flex flex-wrap gap-2">
                                {postcard.status === 'pending' ? (
                                  <>
                                    <Button
                                      type="button"
                                      size="sm"
                                      loading={actionBusy === `postcard:${postcard.id}:approved`}
                                      disabled={Boolean(actionBusy)}
                                      onClick={() => void moderate('postcard', postcard.id, 'approved')}
                                    >
                                      通过
                                    </Button>
                                    <Button
                                      type="button"
                                      variant="secondary"
                                      size="sm"
                                      disabled={Boolean(actionBusy)}
                                      onClick={() => void moderate('postcard', postcard.id, 'rejected')}
                                    >
                                      驳回
                                    </Button>
                                  </>
                                ) : postcard.status === 'approved' ? (
                                  <Button
                                    type="button"
                                    variant="secondary"
                                    size="sm"
                                    disabled={Boolean(actionBusy)}
                                    onClick={() => void moderate('postcard', postcard.id, 'hidden')}
                                  >
                                    隐藏
                                  </Button>
                                ) : (
                                  <Button
                                    type="button"
                                    variant="secondary"
                                    size="sm"
                                    disabled={Boolean(actionBusy)}
                                    onClick={() => void moderate('postcard', postcard.id, 'approved')}
                                  >
                                    通过
                                  </Button>
                                )}
                                <Button
                                  type="button"
                                  variant="danger"
                                  size="sm"
                                  disabled={Boolean(actionBusy)}
                                  onClick={() =>
                                    setDeleteTarget({
                                      table: 'postcard',
                                      id: postcard.id,
                                      label: `${postcard.nickname_snapshot} 从 ${postcard.city} 寄来的明信片`,
                                    })
                                  }
                                >
                                  删除
                                </Button>
                              </div>
                            </div>
                          </div>
                        </article>
                      ))}
                    </div>
                  )}
                </section>
              </>
            )}
          </>
        ) : null}

        <Dialog
          open={deleteTarget !== null}
          onClose={() => {
            if (!actionBusy) setDeleteTarget(null)
          }}
          title="删掉这条公开内容？"
          description={
            deleteTarget
              ? `${deleteTarget.label} 会永久消失，不能恢复；公开墙上也不会再出现。`
              : ''
          }
          size="compact"
          footer={
            <>
              <Button
                type="button"
                variant="secondary"
                disabled={Boolean(actionBusy)}
                onClick={() => setDeleteTarget(null)}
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
          <p className="text-sm leading-7 text-muted">如果只是不想公开，也可以用“隐藏”，内容仍会留在后台。</p>
        </Dialog>
      </div>
    </div>
  )
}
