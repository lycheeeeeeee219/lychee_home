import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { buttonClassName } from '../../components/ui'
import { usePageTitle } from '../../lib/usePageTitle'
import {
  createMemoryState,
  flipMemoryCard,
  readGameBests,
  recordMemoryBest,
  resolveMemoryMismatch,
  writeGameBests,
  type MemoryBest,
  type MemoryState,
  type MemorySymbolKey,
} from '../../lib/games'
import { formatDuration } from '../../lib/leaderboard'
import { GameEndActions, GameTopLinks, LeaderboardUploadPanel, gameLeaderboardHref } from './GamesShared'

const glyphs: Record<MemorySymbolKey, string> = {
  lychee: '荔',
  teapot: '茶',
  book: '书',
  lamp: '灯',
  cat: '猫',
  postcard: '信',
}
const tones: Record<MemorySymbolKey, string> = {
  lychee: 'bg-lychee-soft text-lychee-deep',
  teapot: 'bg-honey-soft text-on-honey-soft',
  book: 'bg-leaf-soft text-leaf',
  lamp: 'bg-honey-soft text-on-honey-soft',
  cat: 'bg-lychee-soft text-lychee-deep',
  postcard: 'bg-sand-soft text-ink',
}

export function MemoryGamePage() {
  usePageTitle('翻翻记忆抽屉')
  const [state, setState] = useState<MemoryState>(() => createMemoryState())
  const [elapsedMs, setElapsedMs] = useState(0)
  const [finishedMs, setFinishedMs] = useState<number | null>(null)
  const [best, setBest] = useState<MemoryBest | null>(() => readGameBests().memory)
  const [newRecord, setNewRecord] = useState(false)
  const [runId, setRunId] = useState(0)
  const stateRef = useRef(state)
  stateRef.current = state
  const startedAtRef = useRef<number | null>(null)
  const compareTimerRef = useRef<number | null>(null)

  useEffect(() => {
    const timer = window.setInterval(() => {
      if (startedAtRef.current !== null && !stateRef.current.finished) {
        setElapsedMs(Date.now() - startedAtRef.current)
      }
    }, 250)
    return () => window.clearInterval(timer)
  }, [])

  useEffect(
    () => () => {
      if (compareTimerRef.current !== null) window.clearTimeout(compareTimerRef.current)
    },
    [],
  )

  function startNewGame() {
    if (compareTimerRef.current !== null) window.clearTimeout(compareTimerRef.current)
    compareTimerRef.current = null
    const next = createMemoryState()
    stateRef.current = next
    startedAtRef.current = null
    setState(next)
    setElapsedMs(0)
    setFinishedMs(null)
    setNewRecord(false)
    setRunId((value) => value + 1)
  }

  function handleCard(cardId: string) {
    const previous = stateRef.current
    if (previous.finished || compareTimerRef.current !== null) return
    const next = flipMemoryCard(previous, cardId)
    if (next === previous) return
    if (startedAtRef.current === null) startedAtRef.current = Date.now()
    stateRef.current = next
    setState(next)
    if (next.openIds.length === 2) {
      compareTimerRef.current = window.setTimeout(() => {
        compareTimerRef.current = null
        const resolved = resolveMemoryMismatch(stateRef.current)
        stateRef.current = resolved
        setState(resolved)
      }, 650)
    }
    if (next.finished && startedAtRef.current !== null) {
      const duration = Date.now() - startedAtRef.current
      setElapsedMs(duration)
      setFinishedMs(duration)
      const recorded = recordMemoryBest(readGameBests(), {
        moves: next.moves,
        durationMs: duration,
        achievedAt: new Date().toISOString(),
      })
      if (recorded.improved) writeGameBests(recorded.bests)
      setBest(recorded.bests.memory)
      setNewRecord(recorded.improved)
    }
  }

  const matchedPairs = state.cards.filter((card) => card.matched).length / 2
  const comparing = state.openIds.length === 2
  const shownMs = finishedMs ?? elapsedMs

  return (
    <div className="page-shell pt-5 pb-16 sm:pt-7 sm:pb-20 lg:pt-8 lg:pb-24">
      <div className="mx-auto max-w-[58rem]">
        <GameTopLinks />
        <header className="mt-3 sm:mt-4">
          <p className="text-sm leading-6 font-medium text-leaf">游戏角 · 练记忆</p>
          <h1 className="mt-2 font-display text-[clamp(2rem,7.5vw,3rem)] leading-[1.2] font-semibold text-ink">翻翻记忆抽屉</h1>
          <p className="mt-4 max-w-2xl text-[1.02rem] leading-8 text-muted">
            十二张背面朝上的小卡片藏着小插画，总共六对。用鼠标、手指点卡片，或用 Tab 找到它再按 Enter / 空格翻开。一次翻两张：图案相同会亮着柔光，不同会稍稍停一下就翻回。只记步数和不催促的用时，没有倒计时，也不因失误扣分。步数越少越好；步数相同，用时短更好。
          </p>
        </header>

        <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1.05fr)_minmax(17rem,0.7fr)] lg:items-start">
          <section aria-label="翻翻记忆抽屉游戏" className="rounded-card border border-line bg-paper p-4 shadow-paper sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm leading-6 font-medium text-ink">已找到 {matchedPairs} / 6 对</p>
              <p className="text-sm leading-6 text-muted">第 {state.moves} 步 · 用时 {formatDuration(shownMs)}</p>
            </div>
            <div className="mt-4 grid grid-cols-4 gap-2.5 sm:gap-3" role="group" aria-label="十二张记忆卡片">
              {state.cards.map((card, index) => {
                const open = card.faceUp || card.matched
                const locked = !open && (comparing || state.finished)
                return (
                  <button
                    key={card.id}
                    type="button"
                    disabled={locked}
                    aria-pressed={open}
                    aria-label={
                      open
                        ? `第 ${index + 1} 张：${card.label}${card.matched ? '，已配对' : '，已翻开'}`
                        : `第 ${index + 1} 张卡片，背面朝上${locked ? '，暂时不能翻' : '，点击翻开'}`
                    }
                    onClick={() => handleCard(card.id)}
                    className={`flex aspect-[4/5] min-h-16 w-full flex-col items-center justify-center rounded-[16px] border text-center transition-colors ${
                      open
                        ? card.matched
                          ? 'border-leaf bg-leaf-soft text-ink shadow-[0_0_18px_rgba(226,191,122,0.45)]'
                          : 'border-lychee bg-lychee-soft text-ink'
                        : 'border-line-strong bg-paper-deep text-muted hover:border-leaf disabled:cursor-not-allowed disabled:opacity-75'
                    }`}
                  >
                    {open ? (
                      <>
                        <span aria-hidden="true" className={`flex size-10 items-center justify-center rounded-full text-xl font-semibold ${tones[card.symbol]}`}>
                          {glyphs[card.symbol]}
                        </span>
                        <span className="mt-1.5 text-xs leading-5">{card.label}</span>
                        {card.matched ? <span className="text-[0.68rem] leading-4 text-leaf">已配对</span> : null}
                      </>
                    ) : (
                      <>
                        <span aria-hidden="true" className="font-display text-2xl text-line-strong">荔</span>
                        <span className="mt-1 text-[0.68rem] leading-4">背面</span>
                      </>
                    )}
                  </button>
                )
              })}
            </div>
            <p className="mt-3 text-xs leading-6 text-muted">
              {comparing ? '两张不一样，轻轻记住它们的位置，马上翻回去。' : state.finished ? '全部找到啦。' : '翻两张算一步；已经配对的牌会留在桌上。'}
            </p>

            {state.finished ? (
              <div className="mt-4 rounded-[18px] border border-line bg-paper-deep p-5" role="status">
                <p className="text-sm leading-6 font-medium text-leaf">六对小插画都回家了</p>
                <p className="mt-1 font-display text-3xl font-semibold text-ink">{state.moves} 步 · {formatDuration(finishedMs ?? elapsedMs)}</p>
                <p className="mt-1 text-sm leading-7 text-muted">本机最好 {best ? `${best.moves} 步 / ${formatDuration(best.durationMs)}` : '暂无'}{newRecord ? ' · 新纪录！' : ''}。慢慢翻也很好，不用和别人比较。</p>
                <GameEndActions onReplay={startNewGame}>
                  <Link to={gameLeaderboardHref('memory', 'standard')} className={buttonClassName({ variant: 'secondary' })}>看看小屋榜</Link>
                </GameEndActions>
              </div>
            ) : null}
            <div className="mt-4 flex flex-wrap gap-2.5">
              <button type="button" onClick={startNewGame} className={buttonClassName({ variant: 'secondary' })}>重新洗牌</button>
            </div>
          </section>

          <aside className="rounded-card border border-line bg-paper p-5 shadow-paper sm:p-6">
            <p className="text-sm leading-6 font-medium text-leaf">我的本机最好记录</p>
            <p className="mt-2 font-display text-3xl font-semibold text-ink">{best ? `${best.moves} 步` : '还没有记录'}</p>
            <p className="mt-1 text-sm leading-7 text-muted">{best ? `用时 ${formatDuration(best.durationMs)} · ${new Date(best.achievedAt).toLocaleDateString('zh-CN')}` : '完成一次配对后会留在这台设备上；不需要联网。'}</p>
            <Link to={gameLeaderboardHref('memory', 'standard')} className="mt-4 inline-flex min-h-11 items-center text-sm text-leaf underline underline-offset-4">看看小屋榜</Link>
            {best ? (
              <LeaderboardUploadPanel
                key={`memory-upload-${best.achievedAt}-${runId}`}
                gameKey="memory"
                difficulty="standard"
                candidate={{ moves: best.moves, durationMs: best.durationMs }}
              />
            ) : null}
          </aside>
        </div>
      </div>
    </div>
  )
}
