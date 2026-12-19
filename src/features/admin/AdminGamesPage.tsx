import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { BackendUnavailable } from '../../components/backend/BackendUnavailable'
import { Button, buttonClassName, Dialog } from '../../components/ui'
import { gameConfigs, gameBoards } from '../../content/games'
import { formatDuration } from '../../lib/leaderboard'
import { formatWallDate } from '../../lib/wall'
import { describeBackendError, isBackendConfigured } from '../../lib/supabase'
import { usePageTitle } from '../../lib/usePageTitle'
import { useAdminStatus } from './useAdminStatus'

interface AdminGameScore {
  id: string
  game_key: string
  difficulty: string
  display_name: string
  score: number | null
  max_combo: number | null
  moves: number | null
  duration_ms: number | null
  achieved_at: string
  is_hidden: boolean
}

export function AdminGamesPage() {
  usePageTitle('小屋榜管理')
  const { supabase, user, loading, adminState, adminError } = useAdminStatus()
  const [rows, setRows] = useState<AdminGameScore[]>([])
  const [gameFilter, setGameFilter] = useState('all')
  const [difficultyFilter, setDifficultyFilter] = useState('all')
  const [fetchState, setFetchState] = useState<'idle' | 'loading' | 'ready' | 'error'>('idle')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState('')
  const [notice, setNotice] = useState('')
  const [deleteTarget, setDeleteTarget] = useState<AdminGameScore | null>(null)

  const load = useCallback(async () => {
    if (!supabase || adminState !== 'admin') return
    setFetchState('loading')
    setError('')
    const { data, error: rpcError } = await supabase.rpc('admin_list_game_scores', {
      p_game_key: gameFilter === 'all' ? null : gameFilter,
      p_difficulty: difficultyFilter === 'all' ? null : difficultyFilter,
    })
    if (rpcError) {
      setError(describeBackendError(rpcError))
      setFetchState('error')
      return
    }
    setRows((data ?? []) as AdminGameScore[])
    setFetchState('ready')
  }, [adminState, difficultyFilter, gameFilter, supabase])

  useEffect(() => {
    if (adminState === 'admin') void load()
  }, [adminState, load])

  async function setHidden(row: AdminGameScore, hidden: boolean) {
    if (!supabase || busy) return
    setBusy(`hide:${row.id}`)
    setError('')
    setNotice('')
    const { error: rpcError } = await supabase.rpc('admin_set_game_score_hidden', {
      p_score_id: row.id,
      p_hidden: hidden,
    })
    if (rpcError) setError(describeBackendError(rpcError))
    else {
      setNotice(hidden ? '已经隐藏。这条成绩不再出现在公开榜，也不计入公开名次。' : '已经恢复公开显示。')
      await load()
    }
    setBusy('')
  }

  async function confirmDelete() {
    if (!supabase || !deleteTarget || busy) return
    setBusy('delete')
    setError('')
    const { error: rpcError } = await supabase.rpc('admin_delete_game_score', { p_score_id: deleteTarget.id })
    if (rpcError) setError(describeBackendError(rpcError))
    else {
      setNotice('已经永久删除这条小屋榜成绩。')
      setDeleteTarget(null)
      await load()
    }
    setBusy('')
  }

  if (!isBackendConfigured) {
    return (
      <BackendUnavailable
        eyebrow="主人后台"
        title="小屋榜管理"
        description="主人可以查看全部游戏成绩（含隐藏）、按游戏 / 难度筛选，并隐藏、恢复或删除不合适的昵称与疑似作弊记录。"
      />
    )
  }

  return (
    <div className="page-shell pt-5 pb-16 sm:pt-7 sm:pb-20 lg:pt-8 lg:pb-24">
      <div className="mx-auto max-w-[64rem]">
        <Link to="/admin" className="inline-flex min-h-11 items-center gap-1.5 rounded-md pr-2 text-sm text-muted hover:text-ink">
          <span aria-hidden="true">←</span> 回到主人后台
        </Link>
        <header className="mt-3">
          <p className="text-sm leading-6 font-medium text-leaf">主人后台 · 游戏角</p>
          <h1 className="mt-2 font-display text-[clamp(2rem,7.5vw,3rem)] leading-[1.2] font-semibold text-ink">小屋榜管理</h1>
          <p className="mt-4 max-w-2xl text-[1.02rem] leading-8 text-muted">
            这里能看到所有成绩，包括被隐藏的；公开榜用的是受控函数，隐藏后不再出现也不计入名次。这个榜是朋友间轻量娱乐，不宣称能绝对防作弊；请只处理明显越界、冒犯昵称或疑似作弊的记录。
          </p>
        </header>
        {loading || (user && adminState === 'checking') ? (
          <p className="mt-7 text-sm leading-7 text-muted">正在确认主人身份…</p>
        ) : !user ? (
          <p className="mt-7 text-sm leading-7 text-muted">需要先登录。 <Link to="/admin/login" className="underline">去主人登录</Link></p>
        ) : adminState === 'error' ? (
          <p role="alert" className="mt-6 text-sm leading-7 text-danger">{adminError || '暂时无法确认管理员身份。'}</p>
        ) : adminState === 'not-admin' ? (
          <p className="mt-6 text-sm leading-7 text-muted">这个账号不在主人白名单里。</p>
        ) : adminState === 'admin' ? (
          <>
            <div className="mt-5 flex flex-wrap items-end gap-3">
              <label htmlFor="admin-games-filter-game" className="text-sm leading-6 text-ink">游戏
                <select id="admin-games-filter-game" value={gameFilter} onChange={(event) => { setGameFilter(event.target.value); setDifficultyFilter('all') }} className="ml-2 min-h-11 rounded-[12px] border border-line-strong bg-canvas px-2 text-sm text-ink">
                  <option value="all">全部游戏</option>
                  {gameConfigs.map((game) => <option key={game.key} value={game.key}>{game.title}</option>)}
                </select>
              </label>
              <label htmlFor="admin-games-filter-difficulty" className="text-sm leading-6 text-ink">难度
                <select id="admin-games-filter-difficulty" value={difficultyFilter} onChange={(event) => setDifficultyFilter(event.target.value)} className="ml-2 min-h-11 rounded-[12px] border border-line-strong bg-canvas px-2 text-sm text-ink">
                  <option value="all">全部难度</option>
                  {gameBoards.filter((board) => gameFilter === 'all' || board.gameKey === gameFilter).map((board) => <option key={board.id} value={board.difficulty}>{board.shortLabel}</option>)}
                </select>
              </label>
              <button type="button" onClick={() => void load()} className={buttonClassName({ variant: 'secondary', size: 'sm' })}>刷新</button>
            </div>
            {notice ? <p role="status" className="mt-4 rounded-[16px] border border-line bg-paper-deep px-4 py-3 text-sm leading-7 text-ink">{notice}</p> : null}
            {error ? <p role="alert" className="mt-4 rounded-[16px] border border-line bg-paper-deep px-4 py-3 text-sm leading-7 text-danger">{error}</p> : null}
            {fetchState === 'loading' || fetchState === 'idle' ? (
              <p className="mt-6 text-sm leading-7 text-muted">正在查看小屋榜…</p>
            ) : fetchState === 'error' ? (
              <p className="mt-6 text-sm leading-7 text-danger">{error}</p>
            ) : rows.length === 0 ? (
              <p className="mt-6 rounded-card border border-line bg-paper p-5 text-sm leading-7 text-muted shadow-paper">这个筛选下还没有成绩。</p>
            ) : (
              <div className="mt-5 grid gap-4">
                {rows.map((row) => (
                  <article key={row.id} aria-label={`小屋榜成绩 ${row.display_name}`} className="rounded-card border border-line bg-paper p-5 shadow-paper">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-tag bg-honey-soft px-2.5 py-1 text-xs leading-5 text-on-honey-soft">{gameBoards.find((board) => board.gameKey === row.game_key && board.difficulty === row.difficulty)?.label ?? `${row.game_key} · ${row.difficulty}`}</span>
                      <span className={`rounded-tag px-2.5 py-1 text-xs leading-5 ${row.is_hidden ? 'bg-dusk-soft text-ink' : 'bg-leaf-soft text-ink'}`}>{row.is_hidden ? '已隐藏' : '公开显示'}</span>
                      <span className="font-medium text-ink">{row.display_name}</span>
                      <span className="ml-auto text-xs leading-5 text-muted">{formatWallDate(row.achieved_at)}</span>
                    </div>
                    <p className="mt-2 text-sm leading-7 text-ink">{row.game_key === 'catch' ? `${row.score ?? 0} 分 · 最高连击 ${row.max_combo ?? 0}` : `${row.moves ?? 0} 步 · ${formatDuration(row.duration_ms ?? 0)}`}</p>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <Button type="button" variant="secondary" size="sm" loading={busy === `hide:${row.id}`} disabled={Boolean(busy)} onClick={() => void setHidden(row, !row.is_hidden)}>{row.is_hidden ? '恢复显示' : '隐藏'}</Button>
                      <Button type="button" variant="danger" size="sm" disabled={Boolean(busy)} onClick={() => setDeleteTarget(row)}>删除</Button>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </>
        ) : null}
        <Dialog open={deleteTarget !== null} onClose={() => { if (!busy) setDeleteTarget(null) }} title="删掉这条小屋榜成绩？" description="删除后公开榜不再有它，本机记录不受影响；删除不可恢复。" size="compact" footer={
          <>
            <Button type="button" variant="secondary" disabled={Boolean(busy)} onClick={() => setDeleteTarget(null)}>先留着</Button>
            <Button type="button" variant="danger" loading={busy === 'delete'} onClick={() => void confirmDelete()}>确认删除</Button>
          </>
        }>
          <p className="text-sm leading-7 text-muted">如果只是暂时不想公开，可以用“隐藏”。</p>
        </Dialog>
      </div>
    </div>
  )
}
