import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { BackendUnavailable } from '../../components/backend/BackendUnavailable'
import { Button, buttonClassName, Dialog } from '../../components/ui'
import {
  formatShanghaiDateTime,
  type UnlockedCapsuleAdminRecord,
} from '../../lib/capsules'
import { describeBackendError, isBackendConfigured } from '../../lib/supabase'
import { formatWallDate } from '../../lib/wall'
import { usePageTitle } from '../../lib/usePageTitle'
import type { TreeFruitRecord } from '../../lib/tree'
import { useAdminStatus } from './useAdminStatus'

function AdminStage6Gate({
  title,
  description,
  eyebrow,
}: {
  title: string
  description: string
  eyebrow: string
}) {
  const { user, loading, adminState, adminError } = useAdminStatus()
  if (loading || (user && adminState === 'checking')) {
    return <p className="mt-8 text-sm leading-7 text-muted">正在确认主人身份…</p>
  }
  if (!user) {
    return (
      <section className="mt-7 rounded-card border border-line bg-paper p-5 shadow-paper sm:p-8">
        <h2 className="font-display text-2xl font-semibold text-ink">需要先登录</h2>
        <p className="mt-2 text-sm leading-7 text-muted">{description}</p>
        <Link to="/admin/login" className={buttonClassName({ variant: 'primary', className: 'mt-4' })}>
          去主人登录
        </Link>
      </section>
    )
  }
  if (adminState === 'error') {
    return (
      <div role="alert" className="mt-6 rounded-card border border-line bg-paper p-5 shadow-paper">
        <p className="text-sm leading-7 text-danger">{adminError || '暂时无法确认管理员身份。'}</p>
        <Link to="/admin/login" className={buttonClassName({ variant: 'secondary', className: 'mt-4' })}>
          重新登录
        </Link>
      </div>
    )
  }
  if (adminState === 'not-admin') {
    return (
      <section className="mt-7 rounded-card border border-line bg-paper p-5 shadow-paper sm:p-8">
        <h2 className="font-display text-2xl font-semibold text-ink">这个账号不在主人白名单里</h2>
        <p className="mt-2 text-sm leading-7 text-muted">{title}只对白名单里的主人开放。</p>
        <Link to="/admin/login" className={buttonClassName({ variant: 'secondary', className: 'mt-4' })}>
          换一个邮箱登录
        </Link>
      </section>
    )
  }
  return (
    <p className="sr-only" role="status">
      {eyebrow}：已确认主人身份
    </p>
  )
}

export function AdminTreePage() {
  usePageTitle('共同荔枝树管理')
  const { supabase, user, adminState } = useAdminStatus()
  const [fruits, setFruits] = useState<TreeFruitRecord[]>([])
  const [fetchState, setFetchState] = useState<'idle' | 'loading' | 'ready' | 'error'>('idle')
  const [error, setError] = useState('')
  const [actionBusy, setActionBusy] = useState('')
  const [notice, setNotice] = useState('')
  const [actionError, setActionError] = useState('')
  const [deleteTarget, setDeleteTarget] = useState<TreeFruitRecord | null>(null)

  const load = useCallback(async () => {
    if (!supabase || !user || adminState !== 'admin') return
    setFetchState('loading')
    setError('')
    const result = await supabase
      .from('tree_fruits')
      .select('*')
      .order('slot', { ascending: true })
    if (result.error) {
      setError(describeBackendError(result.error))
      setFetchState('error')
      return
    }
    setFruits((result.data ?? []) as TreeFruitRecord[])
    setFetchState('ready')
  }, [adminState, supabase, user])

  useEffect(() => {
    if (adminState === 'admin') void load()
  }, [adminState, load])

  async function setVisibility(fruit: TreeFruitRecord, visible: boolean) {
    if (!supabase || actionBusy) return
    setActionBusy(`visibility:${fruit.id}`)
    setNotice('')
    setActionError('')
    const { error: rpcError } = await supabase.rpc('admin_set_tree_fruit_visibility', {
      p_fruit_id: fruit.id,
      p_visible: visible,
    })
    if (rpcError) {
      setActionError(describeBackendError(rpcError))
      setActionBusy('')
      return
    }
    setNotice(visible ? '已经恢复显示，这颗果子重新回到公开树上。' : '已经隐藏，这颗果子不再出现在公开树上；作者仍能看到自己的记录。')
    await load()
    setActionBusy('')
  }

  async function confirmDelete() {
    if (!supabase || !deleteTarget || actionBusy) return
    setActionBusy('delete')
    setActionError('')
    const { error: rpcError } = await supabase.rpc('admin_delete_tree_fruit', {
      p_fruit_id: deleteTarget.id,
    })
    if (rpcError) {
      setActionError(describeBackendError(rpcError))
      setActionBusy('')
      setDeleteTarget(null)
      return
    }
    setDeleteTarget(null)
    setNotice('已经永久删掉这颗果子，不能在后台恢复。')
    await load()
    setActionBusy('')
  }

  if (!isBackendConfigured) {
    return (
      <BackendUnavailable
        eyebrow="主人后台"
        title="共同荔枝树管理"
        description="主人可以隐藏或删除不合适的愿望；普通朋友只能管理自己的那颗小荔枝。"
      />
    )
  }

  return (
    <div className="page-shell pt-5 pb-16 sm:pt-7 sm:pb-20 lg:pt-8 lg:pb-24">
      <div className="mx-auto max-w-[60rem]">
        <Link to="/admin" className="inline-flex min-h-11 items-center gap-1.5 rounded-md pr-2 text-sm text-muted hover:text-ink">
          <span aria-hidden="true">←</span> 回到主人后台
        </Link>
        <header className="mt-3">
          <p className="text-sm leading-6 font-medium text-leaf">主人后台 · 公开内容</p>
          <h1 className="mt-2 font-display text-[clamp(2rem,7.5vw,3rem)] leading-[1.2] font-semibold text-ink">
            共同荔枝树管理
          </h1>
          <p className="mt-4 max-w-2xl text-[1.02rem] leading-8 text-muted">
            这里列出所有人的果子（包括被隐藏的）。隐藏只会从公开树取下，作者仍能看到自己的那颗；删除不能恢复。
          </p>
        </header>
        <AdminStage6Gate title="共同荔枝树管理" eyebrow="共同荔枝树" description="请用主人邮箱登录后再管理树上的愿望。" />

        {adminState === 'admin' ? (
          <>
            {notice ? <p role="status" className="mt-5 rounded-[16px] border border-line bg-paper-deep px-4 py-3 text-sm leading-7 text-ink">{notice}</p> : null}
            {actionError ? <p role="alert" className="mt-5 rounded-[16px] border border-line bg-paper-deep px-4 py-3 text-sm leading-7 text-danger">{actionError}</p> : null}
            {fetchState === 'loading' || fetchState === 'idle' ? (
              <p className="mt-6 text-sm leading-7 text-muted">正在翻看树上的愿望…</p>
            ) : fetchState === 'error' ? (
              <div role="alert" className="mt-6 rounded-card border border-line bg-paper p-5 shadow-paper">
                <p className="text-sm leading-7 text-danger">{error}</p>
                <button type="button" onClick={() => void load()} className={buttonClassName({ variant: 'secondary', size: 'sm', className: 'mt-3' })}>再试一次</button>
              </div>
            ) : fruits.length === 0 ? (
              <p className="mt-6 rounded-card border border-line bg-paper p-5 text-sm leading-7 text-muted shadow-paper">现在树上还没有果子。</p>
            ) : (
              <div className="mt-6 grid gap-4">
                {fruits.map((fruit) => (
                  <article key={fruit.id} aria-label={`审核果子：${fruit.nickname_snapshot}`} className="rounded-card border border-line bg-paper p-5 shadow-paper">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-tag bg-lychee-soft px-2.5 py-1 text-xs leading-5 text-ink">第 {fruit.slot} 颗</span>
                      <span className={`rounded-tag px-2.5 py-1 text-xs leading-5 ${fruit.is_visible ? 'bg-leaf-soft text-ink' : 'bg-dusk-soft text-ink'}`}>{fruit.is_visible ? '公开可见' : '已隐藏'}</span>
                      <span className="text-sm leading-6 font-medium text-ink">{fruit.nickname_snapshot}</span>
                      <span className="ml-auto text-xs leading-5 text-muted">{formatWallDate(fruit.created_at)}</span>
                    </div>
                    <p className="mt-3 text-[1.02rem] leading-8 break-words whitespace-pre-wrap text-ink">{fruit.wish}</p>
                    <div className="mt-4 flex flex-wrap gap-2">
                      <Button type="button" variant="secondary" size="sm" disabled={Boolean(actionBusy)} loading={actionBusy === `visibility:${fruit.id}`} onClick={() => void setVisibility(fruit, !fruit.is_visible)}>
                        {fruit.is_visible ? '隐藏' : '恢复显示'}
                      </Button>
                      <Button type="button" variant="danger" size="sm" disabled={Boolean(actionBusy)} onClick={() => setDeleteTarget(fruit)}>删除</Button>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </>
        ) : null}

        <Dialog open={deleteTarget !== null} onClose={() => { if (!actionBusy) setDeleteTarget(null) }} title="删掉这颗小荔枝？" description="它会从公开树上永久消失，作者也再看不到它，不能恢复。" size="compact" footer={
          <>
            <Button type="button" variant="secondary" disabled={Boolean(actionBusy)} onClick={() => setDeleteTarget(null)}>先留着</Button>
            <Button type="button" variant="danger" loading={actionBusy === 'delete'} onClick={() => void confirmDelete()}>确认删除</Button>
          </>
        }>
          <p className="text-sm leading-7 text-muted">如果只是暂时不想公开，可以用“隐藏”。</p>
        </Dialog>
      </div>
    </div>
  )
}

export function AdminCapsulesPage() {
  usePageTitle('已解锁的小荔枝糖罐')
  const { supabase, adminState } = useAdminStatus()
  const [capsules, setCapsules] = useState<UnlockedCapsuleAdminRecord[]>([])
  const [fetchState, setFetchState] = useState<'idle' | 'loading' | 'ready' | 'error'>('idle')
  const [error, setError] = useState('')

  const load = useCallback(async () => {
    if (!supabase || adminState !== 'admin') return
    setFetchState('loading')
    setError('')
    const { data, error: rpcError } = await supabase.rpc('admin_list_unlocked_time_capsules')
    if (rpcError) {
      setError(describeBackendError(rpcError))
      setFetchState('error')
      return
    }
    setCapsules((data ?? []) as UnlockedCapsuleAdminRecord[])
    setFetchState('ready')
  }, [adminState, supabase])

  useEffect(() => {
    if (adminState === 'admin') void load()
  }, [adminState, load])

  if (!isBackendConfigured) {
    return (
      <BackendUnavailable
        eyebrow="主人后台"
        title="已解锁的小荔枝糖罐"
        description="这里只显示已经到解锁时间、并且是写给小荔枝的糖罐。主人不能读取未到时间的信，也永远不能读取“给未来的自己”的糖罐。"
      />
    )
  }

  return (
    <div className="page-shell pt-5 pb-16 sm:pt-7 sm:pb-20 lg:pt-8 lg:pb-24">
      <div className="mx-auto max-w-[56rem]">
        <Link to="/admin" className="inline-flex min-h-11 items-center gap-1.5 rounded-md pr-2 text-sm text-muted hover:text-ink">
          <span aria-hidden="true">←</span> 回到主人后台
        </Link>
        <header className="mt-3">
          <p className="text-sm leading-6 font-medium text-leaf">主人后台 · 糖罐</p>
          <h1 className="mt-2 font-display text-[clamp(2rem,7.5vw,3rem)] leading-[1.2] font-semibold text-ink">
            已解锁的小荔枝糖罐
          </h1>
          <p className="mt-4 max-w-2xl text-[1.02rem] leading-8 text-muted">
            这里的内容由数据库受控函数返回：只包含到了解锁时间、且收件人是小荔枝的信。没有“偷看”入口，也不能读取给未来的自己或还没到时间的糖罐。
          </p>
        </header>
        <AdminStage6Gate title="已解锁的小荔枝糖罐" eyebrow="已解锁糖罐" description="请用主人邮箱登录后再读已经到时间的小荔枝糖罐。" />

        {adminState === 'admin' ? (
          fetchState === 'loading' || fetchState === 'idle' ? (
            <p className="mt-6 text-sm leading-7 text-muted">正在打开已经到时间的糖罐…</p>
          ) : fetchState === 'error' ? (
            <div role="alert" className="mt-6 rounded-card border border-line bg-paper p-5 shadow-paper">
              <p className="text-sm leading-7 text-danger">{error}</p>
              <button type="button" onClick={() => void load()} className={buttonClassName({ variant: 'secondary', size: 'sm', className: 'mt-3' })}>再试一次</button>
            </div>
          ) : capsules.length === 0 ? (
            <div className="mt-6 rounded-card border border-line bg-paper p-5 shadow-paper sm:p-8">
              <h2 className="font-display text-2xl font-semibold text-ink">暂时没有已解锁的小荔枝糖罐</h2>
              <p className="mt-2 text-sm leading-7 text-muted">等一封写给小荔枝的信到了解锁时间，才会出现在这里。没有到时间的信，这里读不到。</p>
            </div>
          ) : (
            <div className="mt-6 grid gap-4">
              {capsules.map((capsule) => (
                <article key={capsule.id} aria-label="已解锁的小荔枝糖罐" className="rounded-card border border-line bg-paper p-5 shadow-paper sm:p-6">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-tag bg-leaf-soft px-2.5 py-1 text-xs leading-5 text-ink">已解锁 · 给小荔枝</span>
                    <span className="ml-auto text-xs leading-5 text-muted">写于 {formatWallDate(capsule.created_at)}</span>
                  </div>
                  <p className="mt-3 text-sm leading-7 text-ink">解锁于 {formatShanghaiDateTime(capsule.unlock_at)}</p>
                  <p className="mt-3 border-t border-line pt-4 text-[1.05rem] leading-8 break-words whitespace-pre-wrap text-ink">{capsule.body}</p>
                  {capsule.shared_post_id ? <p className="mt-3 text-xs leading-6 text-muted">作者已同意把这封信分享到留言墙（仍先审核）。</p> : null}
                </article>
              ))}
            </div>
          )
        ) : null}
      </div>
    </div>
  )
}
