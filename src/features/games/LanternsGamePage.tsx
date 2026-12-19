import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { buttonClassName } from '../../components/ui'
import { getGameBoard, getLanternConfig, lanternDifficultyConfig, type LanternDifficulty } from '../../content/games'
import { usePageTitle } from '../../lib/usePageTitle'
import {
  countLitLanterns,
  createLanternPuzzle,
  isLanternSolved,
  readGameBests,
  recordLanternBest,
  toggleLantern,
  writeGameBests,
  type LanternBest,
} from '../../lib/games'
import { formatDuration } from '../../lib/leaderboard'
import { GameEndActions, GameTopLinks, LeaderboardUploadPanel, gameLeaderboardHref } from './GamesShared'

export function LanternsGamePage() {
  usePageTitle('点亮萤火灯')
  const [initial] = useState(() => createLanternPuzzle('3x3'))
  const [difficulty, setDifficulty] = useState<LanternDifficulty>('3x3')
  const [size, setSize] = useState(initial.size)
  const [initialBoard, setInitialBoard] = useState(initial.board)
  const [board, setBoard] = useState(initial.board)
  const [moves, setMoves] = useState(0)
  const [finished, setFinished] = useState(false)
  const [elapsedMs, setElapsedMs] = useState(0)
  const [best, setBest] = useState<LanternBest | null>(() => readGameBests().lanterns['3x3'] ?? null)
  const [newRecord, setNewRecord] = useState(false)
  const [runId, setRunId] = useState(0)
  const startedAtRef = useRef<number | null>(null)

  useEffect(() => {
    const timer = window.setInterval(() => {
      if (startedAtRef.current !== null && !finished) setElapsedMs(Date.now() - startedAtRef.current)
    }, 500)
    return () => window.clearInterval(timer)
  }, [finished])

  function beginPuzzle(nextDifficulty: LanternDifficulty) {
    const puzzle = createLanternPuzzle(nextDifficulty)
    const config = getLanternConfig(nextDifficulty)
    setDifficulty(nextDifficulty)
    setSize(puzzle.size)
    setInitialBoard(puzzle.board)
    setBoard(puzzle.board)
    setMoves(0)
    setFinished(false)
    setElapsedMs(0)
    startedAtRef.current = null
    setNewRecord(false)
    setBest(readGameBests().lanterns[nextDifficulty] ?? null)
    setRunId((value) => value + 1)
    void config
  }

  function restartPuzzle() {
    setBoard(initialBoard)
    setMoves(0)
    setFinished(false)
    setElapsedMs(0)
    startedAtRef.current = null
    setNewRecord(false)
  }

  function clickLantern(index: number) {
    if (finished) return
    if (startedAtRef.current === null) startedAtRef.current = Date.now()
    const next = toggleLantern(board, size, index)
    const nextMoves = moves + 1
    setBoard(next)
    setMoves(nextMoves)
    setElapsedMs(Date.now() - (startedAtRef.current ?? Date.now()))
    if (isLanternSolved(next)) {
      const duration = Date.now() - (startedAtRef.current ?? Date.now())
      setFinished(true)
      setElapsedMs(duration)
      const recorded = recordLanternBest(readGameBests(), difficulty, {
        moves: nextMoves,
        durationMs: duration,
        achievedAt: new Date().toISOString(),
      })
      if (recorded.improved) writeGameBests(recorded.bests)
      setBest(recorded.bests.lanterns[difficulty] ?? null)
      setNewRecord(recorded.improved)
    }
  }

  const lit = countLitLanterns(board)
  const total = size * size
  const boardConfig = getGameBoard('lanterns', difficulty)
  const otherDifficulty: LanternDifficulty =
    difficulty === '3x3' ? '4x4' : difficulty === '4x4' ? '5x5' : '3x3'

  return (
    <div className="page-shell pt-5 pb-16 sm:pt-7 sm:pb-20 lg:pt-8 lg:pb-24">
      <div className="mx-auto max-w-[58rem]">
        <GameTopLinks />
        <header className="mt-3 sm:mt-4">
          <p className="text-sm leading-6 font-medium text-leaf">游戏角 · 练逻辑</p>
          <h1 className="mt-2 font-display text-[clamp(2rem,7.5vw,3rem)] leading-[1.2] font-semibold text-ink">点亮萤火灯</h1>
          <p className="mt-4 max-w-2xl text-[1.02rem] leading-8 text-muted">
            点一盏灯，会把它自己和上、下、左、右相邻的灯一起翻转：亮变灭，灭变亮。把灯阵全部点亮就完成。每盏灯都是按钮，Tab 可以走到它，按 Enter 或空格翻转；不要求最短步数，慢慢想就好。
          </p>
        </header>

        <div className="mt-5 flex flex-wrap gap-2" role="group" aria-label="选择灯阵难度">
          {lanternDifficultyConfig.map((level) => (
            <button
              key={level.key}
              type="button"
              aria-pressed={difficulty === level.key}
              onClick={() => beginPuzzle(level.key)}
              className={`min-h-11 rounded-button border px-3.5 text-sm font-medium ${
                difficulty === level.key ? 'border-lychee bg-lychee text-on-lychee' : 'border-line-strong bg-paper text-ink hover:border-lychee'
              }`}
            >
              {level.label}
            </button>
          ))}
        </div>

        <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1.05fr)_minmax(17rem,0.7fr)] lg:items-start">
          <section aria-label="点亮萤火灯游戏" className="rounded-card border border-line bg-paper p-4 shadow-paper sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm leading-6 font-medium text-ink">还亮着 {lit} / {total} 盏</p>
              <p className="text-sm leading-6 text-muted">第 {moves} 步 · 用时 {formatDuration(elapsedMs)}</p>
            </div>
            <p className="mt-1 text-xs leading-6 text-muted">{boardConfig?.label} · 亮着的灯用暖金色和“亮”字一起标示，灭着的灯用深色和“灭”字标示。</p>
            <div
              className="mx-auto mt-4 grid w-full max-w-[460px] gap-2 rounded-[24px] bg-[#1e2c40] p-3 shadow-paper sm:gap-3 sm:p-5"
              style={{ gridTemplateColumns: `repeat(${size}, minmax(0, 1fr))` }}
              role="group"
              aria-label={`${size} 行 ${size} 列灯阵`}
            >
              {board.map((isLit, index) => {
                const row = Math.floor(index / size) + 1
                const col = (index % size) + 1
                return (
                  <button
                    key={index}
                    type="button"
                    disabled={finished}
                    aria-pressed={isLit}
                    aria-label={`第 ${row} 行第 ${col} 列，${isLit ? '亮着' : '灭着'}`}
                    onClick={() => clickLantern(index)}
                    className={`flex aspect-square min-h-11 min-w-0 flex-col items-center justify-center rounded-[16px] border text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#f2c16f] disabled:cursor-default sm:text-sm ${
                      isLit
                        ? 'border-[#ffe2a0] bg-[#f0c36f] text-[#503515] shadow-[0_0_18px_rgba(255,210,120,0.55)]'
                        : 'border-[#43556d] bg-[#2b3c55] text-[#bdc7d4] hover:border-[#f0c36f]'
                    }`}
                  >
                    <span aria-hidden="true" className="text-base leading-none sm:text-lg">{isLit ? '✦' : '·'}</span>
                    <span className="mt-0.5 leading-5">{isLit ? '亮' : '灭'}</span>
                  </button>
                )
              })}
            </div>
            {finished ? (
              <div className="mt-4 rounded-[18px] border border-line bg-paper-deep p-5" role="status">
                <p className="text-sm leading-6 font-medium text-leaf">整片灯阵都亮了</p>
                <p className="mt-1 font-display text-3xl font-semibold text-ink">{moves} 步 · {formatDuration(elapsedMs)}</p>
                <p className="mt-1 text-sm leading-7 text-muted">本档本机最好 {best ? `${best.moves} 步 / ${formatDuration(best.durationMs)}` : '暂无'}{newRecord ? ' · 新纪录！' : ''}。多走了几步也没关系，灯最后都亮起来了。</p>
                <GameEndActions onReplay={() => beginPuzzle(difficulty)} replayLabel="再点一盏新灯阵">
                  <button type="button" onClick={() => beginPuzzle(otherDifficulty)} className={buttonClassName({ variant: 'secondary' })}>
                    换一个难度
                  </button>
                  <Link to={gameLeaderboardHref('lanterns', difficulty)} className={buttonClassName({ variant: 'secondary' })}>看看小屋榜</Link>
                </GameEndActions>
              </div>
            ) : null}
            <div className="mt-4 flex flex-wrap gap-2.5">
              {!finished ? (
                <button type="button" onClick={restartPuzzle} className={buttonClassName({ variant: 'secondary' })}>重来本局</button>
              ) : null}
              {!finished ? (
                <button type="button" onClick={() => beginPuzzle(difficulty)} className={buttonClassName({ variant: 'secondary' })}>换一盘新灯阵</button>
              ) : null}
            </div>
          </section>

          <aside className="rounded-card border border-line bg-paper p-5 shadow-paper sm:p-6">
            <p className="text-sm leading-6 font-medium text-leaf">本档本机最好记录</p>
            <p className="mt-2 font-display text-3xl font-semibold text-ink">{best ? `${best.moves} 步` : '还没有记录'}</p>
            <p className="mt-1 text-sm leading-7 text-muted">{best ? `用时 ${formatDuration(best.durationMs)} · ${getLanternConfig(difficulty).place}` : '完成这个难度后会分别记在这台设备上，不需要联网。'}</p>
            <Link to={gameLeaderboardHref('lanterns', difficulty)} className="mt-4 inline-flex min-h-11 items-center text-sm text-leaf underline underline-offset-4">看看小屋榜</Link>
            {best ? (
              <LeaderboardUploadPanel
                key={`lanterns-upload-${difficulty}-${best.achievedAt}-${runId}`}
                gameKey="lanterns"
                difficulty={difficulty}
                candidate={{ moves: best.moves, durationMs: best.durationMs }}
              />
            ) : null}
          </aside>
        </div>
      </div>
    </div>
  )
}
