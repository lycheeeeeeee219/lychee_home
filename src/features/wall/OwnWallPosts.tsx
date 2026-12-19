import { useEffect, useState } from 'react'
import {
  WALL_KIND_META,
  formatWallDate,
  wallStatusChipClass,
  wallStatusLabel,
  type WallPostRecord,
} from '../../lib/wall'
import { useSupabaseSession } from '../../lib/useSupabaseSession'
import { describeBackendError } from '../../lib/supabase'

export function WallPostItem({
  post,
  showStatus = false,
}: {
  post: WallPostRecord
  showStatus?: boolean
}) {
  const meta = WALL_KIND_META[post.kind] ?? WALL_KIND_META.happy
  return (
    <article
      className="rounded-card border border-line bg-paper p-4 shadow-paper sm:p-5"
      aria-label={`${post.nickname_snapshot} 的${meta.label}`}
    >
      <div className="flex flex-wrap items-center gap-2">
        <span
          className={`inline-flex items-center gap-1.5 rounded-tag px-2.5 py-1 text-xs leading-5 font-medium ${meta.chipClass}`}
        >
          <span aria-hidden="true" className="font-display text-sm leading-none">
            {meta.glyph}
          </span>
          {meta.label}
        </span>
        {showStatus ? (
          <span
            className={`inline-flex items-center rounded-tag px-2.5 py-1 text-xs leading-5 font-medium ${wallStatusChipClass(post.status)}`}
          >
            {wallStatusLabel(post.status)}
          </span>
        ) : null}
        <span className="ml-auto text-xs leading-5 text-muted">
          {formatWallDate(post.created_at)}
        </span>
      </div>
      <p className="mt-3 text-sm leading-7 font-medium text-ink">{post.nickname_snapshot}</p>
      <p className="mt-1.5 text-[1.02rem] leading-8 break-words whitespace-pre-wrap text-ink">
        {post.body}
      </p>
    </article>
  )
}

export function OwnWallPosts({
  refreshKey = 0,
  topicOnly = false,
}: {
  refreshKey?: number
  topicOnly?: boolean
}) {
  const { supabase, user, loading } = useSupabaseSession()
  const [posts, setPosts] = useState<WallPostRecord[]>([])
  const [fetchState, setFetchState] = useState<'idle' | 'loading' | 'ready' | 'error'>('idle')
  const [error, setError] = useState('')
  const [retryKey, setRetryKey] = useState(0)

  useEffect(() => {
    if (!supabase || !user) {
      setPosts([])
      setFetchState('idle')
      setError('')
      return
    }
    let active = true
    setFetchState('loading')
    setError('')
    let query = supabase
      .from('wall_posts')
      .select('*')
      .eq('author_id', user.id)
      .order('created_at', { ascending: false })
      .limit(50)
    if (topicOnly) query = query.eq('kind', 'topic')
    query.then(({ data, error: fetchError }) => {
      if (!active) return
      if (fetchError) {
        setError(describeBackendError(fetchError))
        setFetchState('error')
        return
      }
      setPosts((data ?? []) as WallPostRecord[])
      setFetchState('ready')
    })
    return () => {
      active = false
    }
  }, [refreshKey, retryKey, supabase, topicOnly, user])

  return (
    <section
      aria-label={topicOnly ? '我的今日话题回答与审核状态' : '我的留言与审核状态'}
      className="mt-8 rounded-card border border-line bg-paper p-5 shadow-paper sm:p-8"
    >
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm leading-6 font-medium text-leaf">只有你看得到自己的这一份</p>
          <h2 className="mt-1 font-display text-2xl leading-snug font-semibold text-ink">
            {topicOnly ? '我的话题回答' : '我的留言'}
          </h2>
        </div>
        <p className="max-w-md text-sm leading-7 text-muted">
          待审核、已通过、未通过和被隐藏的记录都会留在这里，方便你知道后来怎么样了。
        </p>
      </div>

      {loading ? (
        <p className="mt-5 text-sm leading-7 text-muted">正在翻看你的留言…</p>
      ) : !user ? (
        <p className="mt-5 text-sm leading-7 text-muted">
          写下第一条留言后，这里会显示你的待审核、已通过和未通过记录。
        </p>
      ) : fetchState === 'error' ? (
        <div role="alert" className="mt-5 rounded-[18px] border border-line bg-paper-deep p-4">
          <p className="text-sm leading-7 text-danger">{error}</p>
          <button
            type="button"
            onClick={() => setRetryKey((value) => value + 1)}
            className="mt-3 inline-flex min-h-11 items-center rounded-button border border-line-strong px-4 text-sm font-medium text-ink"
          >
            再试一次
          </button>
        </div>
      ) : fetchState === 'loading' ? (
        <p className="mt-5 text-sm leading-7 text-muted">正在翻看你的留言…</p>
      ) : posts.length === 0 ? (
        <p className="mt-5 text-sm leading-7 text-muted">
          {topicOnly ? '还没回答过今日话题。上面选一个预设回答，或者写一小段都可以。' : '还没写过留言。想夸夸、分享开心事或轻轻吐槽时，都可以写一条。'}
        </p>
      ) : (
        <div className="mt-5 grid gap-3">
          {posts.map((post) => (
            <WallPostItem key={post.id} post={post} showStatus />
          ))}
        </div>
      )}
    </section>
  )
}
