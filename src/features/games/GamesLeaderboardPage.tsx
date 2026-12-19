import { useCallback, useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { BookhouseBackLink } from '../../components/layout/BookhouseBackLink'
import { Button, Dialog } from '../../components/ui'
import {
  DEFAULT_CATCH_DIFFICULTY,
  gameBoards,
  getGameBoard,
  isGameBoard,
  type GameDifficulty,
  type GameKey,
} from '../../content/games'
import { usePageTitle } from '../../lib/usePageTitle'
import { useSupabaseSession } from '../../lib/useSupabaseSession'
import { describeBackendError, isBackendConfigured } from '../../lib/supabase'
import {
  LEADERBOARD_MAX_VISIBLE,
  LEADERBOARD_PAGE_SIZE,
  formatLeaderboardMetric,
  parseLeaderboardResponse,
  type LeaderboardMe,
  type LeaderboardResponse,
} from '../../lib/leaderboard'
import { formatWallDate } from '../../lib/wall'

export function GamesLeaderboardPage() {
  usePageTitle('小屋榜')
  const [searchParams, setSearchParams] = useSearchParams()
  const rawGame = searchParams.get('game') ?? 'catch'
  const rawDifficulty = searchParams.get('difficulty') ??
    (rawGame === 'catch' ? DEFAULT_CATCH_DIFFICULTY : rawGame === 'lanterns' ? '3x3' : 'standard')
  const valid = isGameBoard(rawGame, rawDifficulty)
  const gameKey = (valid ? rawGame : 'catch') as GameKey
  const difficulty = (valid ? rawDifficulty : DEFAULT_CATCH_DIFFICULTY) as GameDifficulty
  const board = getGameBoard(gameKey, difficulty)
  const { supabase, user, loading } = useSupabaseSession()
  const [response, setResponse] = useState<LeaderboardResponse | null>(null)
  const [fetchState, setFetchState] = useState<'idle' | 'loading' | 'ready' | 'error'>('idle')
  const [error, setError] = useState('')
  const [loadingMore, setLoadingMore] = useState(false)
  const [notice, setNotice] = useState('')
  const [withdrawOpen, setWithdrawOpen] = useState(false)
  const [withdrawing, setWithdrawing] = useState(false)
  const [reloadKey, setReloadKey] = useState(0)

  const loadFirst = useCallback(async () => {
    if (!supabase || !isBackendConfigured) return
    setFetchState('loading')
    setError('')
    const { data, error: rpcError } = await supabase.rpc('list_game_leaderboard', {
      p_game_key: gameKey,
      p_difficulty: difficulty,
      p_limit: LEADERBOARD_PAGE_SIZE,
      p_offset: 0,
    })
    if (rpcError) {
      setError(describeBackendError(rpcError))
      setFetchState('error')
      return
    }
    const parsed = parseLeaderboardResponse(data)
    if (!parsed) {
      setError('小屋榜返回的内容看不懂，请稍后再试。')
      setFetchState('error')
      return
    }
    setResponse(parsed)
    setFetchState('ready')
  }, [difficulty, gameKey, supabase])

  useEffect(() => {
    void loadFirst()
  }, [loadFirst, reloadKey])

  async function loadMore() {
    if (!supabase || loadingMore || !response) return
    const nextOffset = response.entries.length
    if (nextOffset >= Math.min(LEADERBOARD_MAX_VISIBLE, response.total)) return
    setLoadingMore(true)
    setError('')
    const { data, error: rpcError } = await supabase.rpc('list_game_leaderboard', {
      p_game_key: gameKey,
      p_difficulty: difficulty,
      p_limit: LEADERBOARD_PAGE_SIZE,
      p_offset: nextOffset,
    })
    if (rpcError) {
      setError(describeBackendError(rpcError))
      setLoadingMore(false)
      return
    }
    const parsed = parseLeaderboardResponse(data)
    if (!parsed) {
      setError('小屋榜返回的内容看不懂，请稍后再试。')
      setLoadingMore(false)
      return
    }
    setResponse((current) => {
      if (!current) return parsed
      const seen = new Set(current.entries.map((entry) => entry.rank))
      return {
        entries: [...current.entries, ...parsed.entries.filter((entry) => !seen.has(entry.rank))].slice(0, LEADERBOARD_MAX_VISIBLE),
        total: parsed.total,
        me: parsed.me,
      }
    })
    setLoadingMore(false)
  }

  async function withdraw() {
    if (!supabase || !response?.me || withdrawing) return
    setWithdrawing(true)
    setError('')
    const { error: rpcError } = await supabase.rpc('withdraw_game_score', {
      p_game_key: gameKey,
      p_difficulty: difficulty,
    })
    if (rpcError) {
      setError(describeBackendError(rpcError))
      setWithdrawing(false)
      setWithdrawOpen(false)
      return
    }
    setWithdrawOpen(false)
    setWithdrawing(false)
    setNotice('已经从这个小屋榜撤回了你的成绩。这个本机的最佳记录仍然保留。')
    setReloadKey((value) => value + 1)
  }

  const me: LeaderboardMe | null = response?.me ?? null

  return (
    <div className="page-shell pt-5 pb-16 sm:pt-7 sm:pb-20 lg:pt-8 lg:pb-24">
      <div className="mx-auto max-w-[62rem]">
        <BookhouseBackLink />
        <header className="mt-3 sm:mt-4">
          <p className="text-sm leading-6 font-medium text-leaf">游戏角 · 公开小屋榜</p>
          <h1 className="mt-2 font-display text-[clamp(2rem,7.5vw,3rem)] leading-[1.2] font-semibold text-ink">小屋榜</h1>
          <p className="mt-4 max-w-3xl text-[1.02rem] leading-8 text-muted">
            这是朋友之间自愿公开的小进步，不是正式比赛，也不保证上报成绩一定真实。每个匿名身份在每个榜只占一条自己最好的成绩；不下发提醒，不显示垫底名单。所有访客都能看榜，上传和撤回只需要你自己的匿名会话。
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Link to="/games" className="inline-flex min-h-11 items-center rounded-button border border-line-strong bg-paper px-4 text-sm font-medium text-ink">回到游戏角</Link>
            <Link to="/games/catch" className="inline-flex min-h-11 items-center rounded-button border border-line-strong bg-paper px-4 text-sm font-medium text-ink">去接荔枝</Link>
            <Link to="/games/memory" className="inline-flex min-h-11 items-center rounded-button border border-line-strong bg-paper px-4 text-sm font-medium text-ink">去翻记忆</Link>
            <Link to="/games/lanterns" className="inline-flex min-h-11 items-center rounded-button border border-line-strong bg-paper px-4 text-sm font-medium text-ink">去点灯</Link>
          </div>
        </header>

        <nav aria-label="选择小屋榜" className="mt-6 flex flex-wrap gap-2">
          {gameBoards.map((item) => (
            <button
              key={item.id}
              type="button"
              aria-pressed={item.gameKey === gameKey && item.difficulty === difficulty}
              onClick={() => {
                setNotice('')
                setResponse(null)
                setFetchState('idle')
                setSearchParams({ game: item.gameKey, difficulty: item.difficulty })
              }}
              className={`min-h-11 rounded-button border px-3.5 text-sm font-medium ${
                item.gameKey === gameKey && item.difficulty === difficulty
                  ? 'border-lychee bg-lychee text-on-lychee'
                  : 'border-line-strong bg-paper text-ink hover:border-lychee'
              }`}
            >
              {item.shortLabel}
            </button>
          ))}
        </nav>

        <section aria-labelledby="leaderboard-title" className="mt-5 rounded-card border border-line bg-paper p-5 shadow-paper sm:p-7">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <p className="text-sm leading-6 font-medium text-leaf">公开的小屋榜</p>
              <h2 id="leaderboard-title" className="mt-1 font-display text-2xl font-semibold text-ink">{board?.label ?? '小屋榜'}</h2>
            </div>
            <p className="text-xs leading-6 text-muted">{board?.metricHint}</p>
          </div>

          {!isBackendConfigured ? (
            <p role="status" className="mt-4 rounded-[16px] border border-line bg-paper-deep p-4 text-sm leading-7 text-muted">小屋榜现在没有连接后端，读不到公开成绩。三个游戏和本机最佳记录仍可正常使用；等连接恢复后再回来看看。</p>
          ) : loading || fetchState === 'idle' || fetchState === 'loading' ? (
            <p className="mt-4 text-sm leading-7 text-muted">正在翻看小屋榜…</p>
          ) : fetchState === 'error' ? (
            <div role="alert" className="mt-4 rounded-[16px] border border-line bg-paper-deep p-4">
              <p className="text-sm leading-7 text-danger">{error}</p>
              <button type="button" onClick={() => setReloadKey((value) => value + 1)} className="mt-3 inline-flex min-h-11 items-center rounded-button border border-line-strong px-4 text-sm font-medium text-ink">再试一次</button>
            </div>
          ) : !response || response.entries.length === 0 ? (
            <div className="mt-4 rounded-[16px] border border-line bg-paper-deep p-5">
              <p className="font-display text-xl font-semibold text-ink">这个榜上还很安静。</p>
              <p className="mt-1 text-sm leading-7 text-muted">等第一位朋友自愿把成绩放上来，这里才会有名字和成绩。没有假朋友，也没有假分数。</p>
            </div>
          ) : (
            <>
              <ol className="mt-4 grid gap-2.5" aria-label="小屋榜排行">
                {response.entries.map((entry) => (
                  <li key={entry.rank} className={`flex flex-wrap items-center gap-x-3 gap-y-1 rounded-[16px] border p-3.5 sm:flex-nowrap ${entry.is_self ? 'border-lychee bg-lychee-soft' : 'border-line bg-canvas'}`}>
                    <span className="inline-flex h-9 w-11 shrink-0 items-center justify-center rounded-tag bg-paper font-display text-sm font-semibold text-ink">第 {entry.rank} 名</span>
                    <span className="min-w-0 flex-1 text-sm leading-6 font-medium text-ink break-words">{entry.display_name}{entry.is_self ? '（我）' : ''}</span>
                    <span className="text-sm leading-6 font-medium text-ink">{formatLeaderboardMetric(entry, gameKey)}</span>
                    <span className="w-full text-xs leading-5 text-muted sm:w-auto sm:text-right">{formatWallDate(entry.achieved_at)}</span>
                  </li>
                ))}
              </ol>
              {response.total > response.entries.length && response.entries.length < LEADERBOARD_MAX_VISIBLE ? (
                <div className="mt-4">
                  <button type="button" onClick={() => void loadMore()} disabled={loadingMore} className="inline-flex min-h-11 items-center rounded-button border border-line-strong px-4 text-sm font-medium text-ink disabled:opacity-60">
                    {loadingMore ? '正在拿下一页…' : '再拿下一页（最多看到前 100 名）'}
                  </button>
                </div>
              ) : null}
              {error ? <p role="alert" className="mt-2 text-sm leading-7 text-danger">{error}</p> : null}
              {response.total > response.entries.length ? <p className="mt-3 text-xs leading-6 text-muted">榜上共有 {response.total} 条公开成绩，目前只展示前 {Math.min(LEADERBOARD_MAX_VISIBLE, response.entries.length)} 条。</p> : null}
            </>
          )}
        </section>

        {isBackendConfigured ? (
          <section aria-labelledby="leaderboard-me-title" className="mt-5 rounded-card border border-line bg-paper p-5 shadow-paper sm:p-7">
            <h2 id="leaderboard-me-title" className="font-display text-2xl font-semibold text-ink">我的最好成绩与名次</h2>
            {me ? (
              <>
                <p className="mt-2 text-sm leading-7 text-ink">
                  <strong>{me.display_name}</strong>：{formatLeaderboardMetric(me, gameKey)} · {me.hidden ? '小屋主人已隐藏，不计入公开名次' : me.rank ? `第 ${me.rank} 名` : '还没上榜'}
                </p>
                <p className="mt-1 text-xs leading-6 text-muted">公开榜只保留你在这一榜的最好成绩。若名次在 100 名以外，这里仍会告诉你真实名次。</p>
                <button type="button" onClick={() => setWithdrawOpen(true)} className="mt-3 inline-flex min-h-11 items-center rounded-button border border-line-strong px-4 text-sm font-medium text-danger">撤回我的这条成绩</button>
              </>
            ) : (
              <p className="mt-2 text-sm leading-7 text-muted">{user ? '这个榜上还没有你的成绩。' : '你还没有在当前浏览器写下公开成绩。'}玩完一局后，在本机结果卡里自愿点“上传最好成绩”，这里才会出现你的名次；不上传也没关系。</p>
            )}
            {notice ? <p role="status" className="mt-3 rounded-[14px] border border-line bg-paper-deep p-3 text-sm leading-7 text-ink">{notice}</p> : null}
          </section>
        ) : null}

        <Dialog
          open={withdrawOpen}
          onClose={() => { if (!withdrawing) setWithdrawOpen(false) }}
          title="撤回我在这个小屋榜的成绩？"
          description="撤回只删除这个当前匿名身份在这个榜的一条成绩，公开榜马上不再显示它；本机最佳记录仍然保留。清除站点数据或换设备后，匿名身份会改变，就不能再找回或撤回旧身份。"
          size="compact"
          footer={
            <>
              <Button type="button" variant="secondary" disabled={withdrawing} onClick={() => setWithdrawOpen(false)}>先留着</Button>
              <Button type="button" variant="danger" loading={withdrawing} onClick={() => void withdraw()}>确认撤回</Button>
            </>
          }
        >
          <p className="text-sm leading-7 text-muted">撤回后若还想上榜，需要在完成一局后重新自愿上传。</p>
        </Dialog>
      </div>
    </div>
  )
}
