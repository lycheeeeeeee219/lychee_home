import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { BookhouseBackLink } from '../../components/layout/BookhouseBackLink'
import { buttonClassName } from '../../components/ui'
import { getGameBoard, type GameDifficulty, type GameKey } from '../../content/games'
import { readVisitorMemory } from '../../lib/storage'
import {
  describeBackendError,
  ensureAnonymousSession,
  isBackendConfigured,
} from '../../lib/supabase'
import { useSupabaseSession } from '../../lib/useSupabaseSession'
import {
  formatDuration,
  normalizeLeaderboardName,
  validateLeaderboardName,
} from '../../lib/leaderboard'

export interface GameScoreCandidate {
  score?: number
  maxCombo?: number
  moves?: number
  durationMs?: number
}

export function gameLeaderboardHref(gameKey: GameKey, difficulty: GameDifficulty): string {
  return `/games/leaderboard?game=${gameKey}&difficulty=${difficulty}`
}

export function GameTopLinks() {
  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
      <Link
        to="/games"
        className="inline-flex min-h-11 items-center gap-1.5 rounded-md pr-2 text-sm text-muted transition-colors hover:text-ink"
      >
        <span aria-hidden="true">←</span>
        回到游戏角
      </Link>
      <BookhouseBackLink />
    </div>
  )
}

export function candidateSummary(gameKey: GameKey, candidate: GameScoreCandidate): string {
  if (gameKey === 'catch') return `${candidate.score ?? 0} 分 · 最高连击 ${candidate.maxCombo ?? 0}`
  return `${candidate.moves ?? 0} 步 · ${formatDuration(candidate.durationMs ?? 0)}`
}

interface UploadResult {
  updated: boolean
  hidden: boolean
  display_name: string
  score: number | null
  max_combo: number | null
  moves: number | null
  duration_ms: number | null
  achieved_at: string
  rank: number | null
}

/**
 * 只在用户主动点击时上传；候选成绩必须来自本机真实完成记录，不能自动提交。
 * 失败保留本机记录，可以重试；成功或“没有超过自己的最好成绩”都显示服务端实际结果。
 */
export function LeaderboardUploadPanel({
  gameKey,
  difficulty,
  candidate,
  onUploaded,
}: {
  gameKey: GameKey
  difficulty: GameDifficulty
  candidate: GameScoreCandidate
  onUploaded?: () => void
}) {
  const { supabase } = useSupabaseSession()
  const [nickname, setNickname] = useState(() => readVisitorMemory().nickname ?? '')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [serverBest, setServerBest] = useState<UploadResult | null>(null)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!supabase || busy) return
    setError('')
    setNotice('')
    const cleanName = normalizeLeaderboardName(nickname)
    const nameError = validateLeaderboardName(cleanName)
    if (nameError) {
      setError(nameError)
      return
    }
    setBusy(true)
    try {
      const session = await ensureAnonymousSession(supabase)
      const result = await supabase.rpc('submit_game_score', {
        p_game_key: gameKey,
        p_difficulty: difficulty,
        p_display_name: cleanName,
        p_score: gameKey === 'catch' ? (candidate.score ?? null) : null,
        p_max_combo: gameKey === 'catch' ? (candidate.maxCombo ?? null) : null,
        p_moves: gameKey === 'catch' ? null : (candidate.moves ?? null),
        p_duration_ms: gameKey === 'catch' ? null : (candidate.durationMs ?? null),
      })
      if (result.error) throw result.error
      const data = result.data as UploadResult | null
      if (!data || typeof data !== 'object') throw new Error('服务器没有返回成绩，请稍后再试。')
      if (data.hidden) {
        setNotice('这条成绩目前被小屋主人隐藏了，不会出现在公开榜。你的本机记录仍然保留。')
      } else if (data.updated) {
        setNotice(`已经放上小屋榜。现在排在${data.rank ? `第 ${data.rank} 名` : '榜上'}，公开昵称是“${data.display_name}”。`)
      } else {
        setNotice(`这次没有超过你在小屋榜上的最好成绩。榜上保留的是“${data.display_name}”的 ${candidateSummary(gameKey, { score: data.score ?? undefined, maxCombo: data.max_combo ?? undefined, moves: data.moves ?? undefined, durationMs: data.duration_ms ?? undefined })}${data.rank ? `，第 ${data.rank} 名` : ''}。`)
      }
      setServerBest(data)
      onUploaded?.()
      void session
    } catch (uploadError) {
      setError(describeBackendError(uploadError))
    } finally {
      setBusy(false)
    }
  }

  if (!isBackendConfigured) {
    return (
      <section aria-label="小屋榜成绩上传" className="mt-5 rounded-[18px] border border-line bg-paper-deep p-4 text-sm leading-7 text-muted">
        小屋榜现在没有连接后端；游戏和你的本机最佳记录照常可用。等后端配置好再回来上传也不迟。
      </section>
    )
  }

  return (
    <section aria-label="小屋榜成绩上传" className="mt-5 rounded-[18px] border border-line bg-paper-deep p-4 sm:p-5">
      <p className="text-sm leading-6 font-medium text-leaf">小屋榜（自愿上传）</p>
      <h3 className="mt-1 font-display text-xl leading-snug font-semibold text-ink">愿意的话，把这份成绩挂在公开榜上</h3>
      <p className="mt-1 text-sm leading-7 text-ink">
        当前榜单：<strong className="font-medium">{getGameBoard(gameKey, difficulty)?.label ?? '小屋榜'}</strong>
      </p>
      <p className="mt-2 text-sm leading-7 text-muted">
        上传后所有来小屋的访客都能看到：<strong className="font-medium text-ink">昵称、{gameKey === 'catch' ? '分数与最高连击' : '步数与用时'}、所在榜单，以及大致获得时间</strong>。请不要用真名或敏感信息；小屋不会显示邮箱、手机号、定位或设备信息。这只是朋友间的轻量娱乐榜，成绩由你自己的浏览器上报。
      </p>
      <form onSubmit={handleSubmit} noValidate className="mt-3">
        <label htmlFor={`leaderboard-name-${gameKey}-${difficulty}`} className="block text-sm leading-6 font-medium text-ink">
          公开昵称（可以改，不一定用门廊称呼）
        </label>
        <div className="mt-1.5 flex flex-col gap-2 sm:flex-row">
          <input
            id={`leaderboard-name-${gameKey}-${difficulty}`}
            value={nickname}
            onChange={(event) => setNickname(event.target.value)}
            placeholder="1～16 字的昵称"
            autoComplete="off"
            className="min-h-11 w-full max-w-xs rounded-[14px] border border-line-strong bg-canvas px-3.5 text-base text-ink placeholder:text-muted"
          />
          <button type="submit" disabled={busy} className={buttonClassName({ variant: 'secondary', className: 'w-full sm:w-auto' })}>
            {busy ? '正在上传…' : `把本机最好成绩 ${candidateSummary(gameKey, candidate)} 放上小屋榜`}
          </button>
        </div>
      </form>
      {error ? (
        <div role="alert" className="mt-2 text-sm leading-7 text-danger">
          {error}{' '}
          <span className="text-muted">本机记录还在，可以再点一次重试。</span>
        </div>
      ) : null}
      {notice ? (
        <p role="status" className="mt-2 rounded-[14px] border border-line bg-paper p-3 text-sm leading-7 text-ink">
          {notice}
        </p>
      ) : null}
      <p className="mt-2 text-xs leading-6 text-muted">
        上传前若已经公开过，只会更新你自己在这一榜的一条最好成绩；更差的成绩不会覆盖。{serverBest?.updated ? '' : ''}
      </p>
    </section>
  )
}

export function GameEndActions({
  onReplay,
  replayLabel = '再来一局',
  children,
}: {
  onReplay: () => void
  replayLabel?: string
  children?: React.ReactNode
}) {
  return (
    <div className="mt-4 flex flex-wrap gap-2.5">
      <button type="button" onClick={onReplay} className={buttonClassName({ variant: 'secondary' })}>
        {replayLabel}
      </button>
      {children}
      <Link to="/games" className={buttonClassName({ variant: 'secondary' })}>
        回到游戏角
      </Link>
    </div>
  )
}
