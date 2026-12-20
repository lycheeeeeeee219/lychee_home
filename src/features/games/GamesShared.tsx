import { useId, useRef, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { BookhouseBackLink } from '../../components/layout/BookhouseBackLink'
import { buttonClassName, Dialog } from '../../components/ui'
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
 * 结算卡里唯一的公开榜上传入口：主按钮只打开弹窗，确认后才发一次 RPC。
 * 候选成绩必须来自本机真实完成记录；自愿上传，失败保留本机记录并可重试。
 */
export function LeaderboardUploadAction({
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
  const [open, setOpen] = useState(false)
  const [nickname, setNickname] = useState(() => readVisitorMemory().nickname ?? '')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const busyRef = useRef(false)
  const nameId = useId()
  const summary = candidateSummary(gameKey, candidate)
  const boardLabel = getGameBoard(gameKey, difficulty)?.label ?? '小屋榜'
  const boardHref = gameLeaderboardHref(gameKey, difficulty)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (busyRef.current) return
    setError('')
    setNotice('')
    if (!supabase) {
      setError('小屋榜暂时不可用，请稍后再试。')
      return
    }
    const cleanName = normalizeLeaderboardName(nickname)
    const nameError = validateLeaderboardName(cleanName)
    if (nameError) {
      setError(nameError)
      return
    }
    busyRef.current = true
    setBusy(true)
    try {
      await ensureAnonymousSession(supabase)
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
        setNotice(`已经放上小屋榜，当前${data.rank ? `第 ${data.rank} 名` : '在榜上'}，公开昵称是“${data.display_name}”。`)
      } else {
        setNotice(`这次没有超过你在小屋榜上的最好成绩。榜上保留的是“${data.display_name}”的 ${candidateSummary(gameKey, { score: data.score ?? undefined, maxCombo: data.max_combo ?? undefined, moves: data.moves ?? undefined, durationMs: data.duration_ms ?? undefined })}${data.rank ? `，第 ${data.rank} 名` : ''}。`)
      }
      onUploaded?.()
      setOpen(false)
    } catch (uploadError) {
      setError(describeBackendError(uploadError))
    } finally {
      busyRef.current = false
      setBusy(false)
    }
  }

  if (!isBackendConfigured) {
    return (
      <p className="mt-3 rounded-[14px] border border-line bg-paper-deep p-3 text-xs leading-6 text-muted">
        小屋榜暂时没有连接后端；你的本机最好成绩已经保存，游戏照常可以继续。等小屋榜可用后再来上传也不迟。
      </p>
    )
  }

  return (
    <div className="mt-3">
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        aria-expanded={open}
        className={buttonClassName({ variant: 'primary', className: 'w-full max-w-full text-center sm:w-auto' })}
        style={{ whiteSpace: 'normal' }}
      >
        上传我的最好成绩 {summary} 到小屋榜
      </button>
      <p className="mt-1.5 text-xs leading-6 text-muted">
        自愿上传，不上传也完全没关系；点击后会先让你确认公开信息，不会自动提交。
      </p>
      {error && !open ? (
        <p role="alert" className="mt-2 rounded-[14px] border border-line bg-paper p-3 text-sm leading-7 text-danger">
          没有上传成功：{error} 你的本机记录还在，可以再点一次重试。
        </p>
      ) : null}
      {notice ? (
        <p role="status" className="mt-2 rounded-[14px] border border-line bg-paper p-3 text-sm leading-7 text-ink">
          {notice}{' '}
          <Link to={boardHref} className="font-medium text-leaf underline underline-offset-4">
            看看小屋榜
          </Link>
        </p>
      ) : null}
      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        title="把这份成绩放上小屋榜"
        description={`上传后所有来小屋的访客都能看到：昵称、${gameKey === 'catch' ? '分数与最高连击' : '步数与用时'}、所在榜单和大致获得时间。请不要用真名或敏感信息。`}
        size="compact"
        closeLabel="取消上传并关闭弹窗"
      >
        <div className="space-y-2 rounded-[16px] border border-line bg-paper-deep p-4 text-sm leading-7 text-ink">
          <p>当前榜单：<strong className="font-medium">{boardLabel}</strong></p>
          <p>将上传的本机最好成绩：<strong className="font-medium">{summary}</strong></p>
          <p className="text-xs leading-6 text-muted">
            这是你完成一局后保存在这台设备的真实成绩；不会自动上传，只有点“确认上传”才会提交。
          </p>
        </div>
        <form onSubmit={handleSubmit} noValidate className="mt-4">
          <label htmlFor={nameId} className="block text-sm leading-6 font-medium text-ink">
            公开昵称（可以改，不一定用门廊称呼）
          </label>
          <input
            id={nameId}
            value={nickname}
            onChange={(event) => setNickname(event.target.value)}
            placeholder="1～16 字的昵称"
            autoComplete="off"
            disabled={busy}
            className="mt-1.5 min-h-11 w-full rounded-[14px] border border-line-strong bg-canvas px-3.5 text-base text-ink placeholder:text-muted"
          />
          <p className="mt-1 text-xs leading-6 text-muted">
            公开榜不会显示邮箱、手机号、定位或设备信息；更差的成绩不会覆盖已经公开的更好成绩。
          </p>
          {error ? (
            <div role="alert" className="mt-2 rounded-[14px] border border-line bg-paper p-3 text-sm leading-7 text-danger">
              没有上传成功：{error} 你的本机记录还在，可以再试一次。
            </div>
          ) : null}
          <div className="mt-4 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
            <button type="button" onClick={() => setOpen(false)} disabled={busy} className={buttonClassName({ variant: 'secondary' })}>
              先不上传
            </button>
            <button type="submit" disabled={busy} aria-busy={busy || undefined} className={buttonClassName({ variant: 'primary' })}>
              {busy ? '正在上传…' : '确认上传'}
            </button>
          </div>
        </form>
      </Dialog>
    </div>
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
