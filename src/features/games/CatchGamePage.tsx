import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { usePageTitle } from '../../lib/usePageTitle'
import { buttonClassName } from '../../components/ui'
import {
  CATCH_DURATION_MS,
  catchFallSpeed,
  catchPoints,
  catchSpawnIntervalMs,
  readGameBests,
  recordCatchBest,
  writeGameBests,
  type CatchBest,
} from '../../lib/games'
import { GameEndActions, GameTopLinks, LeaderboardUploadPanel, gameLeaderboardHref } from './GamesShared'

const WIDTH = 360
const HEIGHT = 540
const BASKET_Y = 448
const BASKET_HALF = 43

type CatchPhase = 'ready' | 'playing' | 'paused' | 'finished'
interface FallingItem { id: number; x: number; y: number; radius: number; speed: number; kind: 'lychee' | 'gold' }

function drawGame(
  context: CanvasRenderingContext2D,
  items: FallingItem[],
  basketX: number,
  elapsedMs: number,
) {
  const sky = context.createLinearGradient(0, 0, 0, HEIGHT)
  sky.addColorStop(0, '#f7d6ae')
  sky.addColorStop(0.58, '#f5dfbe')
  sky.addColorStop(1, '#9fb383')
  context.fillStyle = sky
  context.fillRect(0, 0, WIDTH, HEIGHT)
  context.fillStyle = '#f6c477'
  context.beginPath()
  context.arc(291, 86, 42, 0, Math.PI * 2)
  context.fill()
  // 简易原创荔枝树剪影与树下草地
  context.fillStyle = '#8b634c'
  context.fillRect(29, 176, 24, 275)
  context.strokeStyle = '#8b634c'
  context.lineWidth = 14
  context.lineCap = 'round'
  context.beginPath()
  context.moveTo(41, 310)
  context.lineTo(94, 257)
  context.moveTo(42, 276)
  context.lineTo(2, 226)
  context.stroke()
  context.fillStyle = '#6d9965'
  ;[[12, 176, 65], [70, 135, 82], [123, 193, 55], [30, 252, 52]].forEach(([x, y, r]) => {
    context.beginPath()
    context.arc(x, y, r, 0, Math.PI * 2)
    context.fill()
  })
  context.fillStyle = '#6c8e60'
  context.beginPath()
  context.ellipse(WIDTH / 2, 528, 250, 50, 0, 0, Math.PI * 2)
  context.fill()
  context.fillStyle = '#c6d09b'
  context.globalAlpha = 0.45
  context.beginPath()
  context.ellipse(WIDTH / 2, 520, 205, 34, 0, 0, Math.PI * 2)
  context.fill()
  context.globalAlpha = 1

  for (const item of items) {
    context.save()
    context.translate(item.x, item.y)
    context.rotate(Math.sin((item.y + item.id * 17) / 40) * 0.22)
    context.fillStyle = item.kind === 'gold' ? '#e8b147' : '#cf5e63'
    context.beginPath()
    context.ellipse(0, 0, item.radius, item.radius * 1.08, 0, 0, Math.PI * 2)
    context.fill()
    context.strokeStyle = item.kind === 'gold' ? '#fff0b0' : '#f3a39a'
    context.lineWidth = 3
    context.beginPath()
    context.arc(-item.radius * 0.3, -item.radius * 0.3, item.radius * 0.28, 0, Math.PI * 2)
    context.stroke()
    context.fillStyle = '#55744f'
    context.beginPath()
    context.ellipse(item.radius * 0.45, -item.radius - 2, item.radius * 0.5, item.radius * 0.22, -0.5, 0, Math.PI * 2)
    context.fill()
    context.restore()
  }

  // 小篮子
  context.fillStyle = '#865c3d'
  context.beginPath()
  context.moveTo(basketX - 66, BASKET_Y)
  context.lineTo(basketX + 66, BASKET_Y)
  context.lineTo(basketX + 48, BASKET_Y + 58)
  context.quadraticCurveTo(basketX, BASKET_Y + 72, basketX - 48, BASKET_Y + 58)
  context.closePath()
  context.fill()
  context.strokeStyle = '#c89559'
  context.lineWidth = 4
  for (let y = 16; y < 56; y += 13) {
    context.beginPath()
    context.moveTo(basketX - 62 + y * 0.25, BASKET_Y + y)
    context.lineTo(basketX + 62 - y * 0.25, BASKET_Y + y)
    context.stroke()
  }
  context.strokeStyle = '#a8754d'
  context.lineWidth = 8
  context.beginPath()
  context.arc(basketX, BASKET_Y - 2, 53, Math.PI, Math.PI * 2)
  context.stroke()
  context.fillStyle = 'rgba(255, 248, 229, 0.9)'
  context.fillRect(0, 0, WIDTH, 5)
  context.fillStyle = 'rgba(126, 85, 55, 0.75)'
  context.font = '600 13px sans-serif'
  context.fillText(`还差 ${Math.max(0, Math.ceil((CATCH_DURATION_MS - elapsedMs) / 1000))} 秒`, 14, 28)
}

export function CatchGamePage() {
  usePageTitle('接住一篮小甜')
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [phase, setPhase] = useState<CatchPhase>('ready')
  const [result, setResult] = useState<{ score: number; maxCombo: number } | null>(null)
  const [best, setBest] = useState<CatchBest | null>(() => readGameBests().catch)
  const [newRecord, setNewRecord] = useState(false)
  const [runId, setRunId] = useState(0)
  const [hud, setHud] = useState({ score: 0, combo: 0, remaining: 60 })
  const phaseRef = useRef<CatchPhase>('ready')
  const itemsRef = useRef<FallingItem[]>([])
  const basketXRef = useRef(WIDTH / 2)
  const keysRef = useRef({ left: false, right: false })
  const rafRef = useRef<number | null>(null)
  const lastTsRef = useRef(0)
  const elapsedRef = useRef(0)
  const lastSpawnRef = useRef(0)
  const scoreRef = useRef(0)
  const comboRef = useRef(0)
  const maxComboRef = useRef(0)
  const nextIdRef = useRef(1)
  const draggingRef = useRef(false)
  const lastHudAtRef = useRef(0)

  function stopRaf() {
    if (rafRef.current !== null) cancelAnimationFrame(rafRef.current)
    rafRef.current = null
  }

  function finishGame() {
    stopRaf()
    phaseRef.current = 'finished'
    setPhase('finished')
    const final = { score: scoreRef.current, maxCombo: maxComboRef.current }
    setResult(final)
    const previous = readGameBests()
    const recorded = recordCatchBest(previous, { ...final, achievedAt: new Date().toISOString() })
    if (recorded.improved) writeGameBests(recorded.bests)
    setBest(recorded.bests.catch)
    setNewRecord(recorded.improved)
    setHud({ score: final.score, combo: 0, remaining: 0 })
    const canvas = canvasRef.current
    if (canvas) drawGame(canvas.getContext('2d')!, itemsRef.current, basketXRef.current, CATCH_DURATION_MS)
  }

  function pauseGame() {
    if (phaseRef.current !== 'playing') return
    stopRaf()
    phaseRef.current = 'paused'
    setPhase('paused')
  }

  function resumeGame() {
    if (phaseRef.current !== 'paused') return
    phaseRef.current = 'playing'
    setPhase('playing')
    lastTsRef.current = performance.now()
    rafRef.current = requestAnimationFrame(frame)
  }

  function spawnItem(elapsed: number) {
    let x = 38 + Math.random() * (WIDTH - 76)
    for (let attempt = 0; attempt < 6; attempt += 1) {
      const crowded = itemsRef.current.some((item) => item.y < 130 && Math.abs(item.x - x) < 48)
      if (!crowded) break
      x = 38 + Math.random() * (WIDTH - 76)
    }
    const gold = Math.random() < 0.17
    itemsRef.current.push({
      id: nextIdRef.current++,
      x,
      y: -25,
      radius: gold ? 19 : 16,
      speed: catchFallSpeed(elapsed) * (0.87 + Math.random() * 0.25),
      kind: gold ? 'gold' : 'lychee',
    })
  }

  function frame(now: number) {
    if (phaseRef.current !== 'playing') return
    const rawDeltaMs = Math.max(0, now - lastTsRef.current)
    const rawDelta = rawDeltaMs / 1000
    lastTsRef.current = now
    const delta = Math.min(rawDelta, 0.08)
    elapsedRef.current += rawDeltaMs
    if (elapsedRef.current >= CATCH_DURATION_MS) {
      finishGame()
      return
    }
    if (keysRef.current.left) basketXRef.current -= 330 * delta
    if (keysRef.current.right) basketXRef.current += 330 * delta
    basketXRef.current = Math.min(WIDTH - BASKET_HALF, Math.max(BASKET_HALF, basketXRef.current))
    const interval = catchSpawnIntervalMs(elapsedRef.current)
    let guard = 0
    while (elapsedRef.current - lastSpawnRef.current >= interval && guard < 3) {
      lastSpawnRef.current += interval
      spawnItem(elapsedRef.current)
      guard += 1
    }
    const caught = new Set<number>()
    for (const item of itemsRef.current) {
      item.y += item.speed * delta
      if (
        item.y + item.radius >= BASKET_Y &&
        item.y - item.radius <= BASKET_Y + 54 &&
        Math.abs(item.x - basketXRef.current) <= BASKET_HALF + item.radius * 0.55
      ) {
        comboRef.current += 1
        maxComboRef.current = Math.max(maxComboRef.current, comboRef.current)
        scoreRef.current += catchPoints(item.kind, comboRef.current)
        caught.add(item.id)
      } else if (item.y - item.radius > HEIGHT) {
        caught.add(item.id)
        comboRef.current = 0
      }
    }
    if (caught.size > 0) itemsRef.current = itemsRef.current.filter((item) => !caught.has(item.id))
    if (now - lastHudAtRef.current >= 200) {
      lastHudAtRef.current = now
      setHud({
        score: scoreRef.current,
        combo: comboRef.current,
        remaining: Math.max(0, Math.ceil((CATCH_DURATION_MS - elapsedRef.current) / 1000)),
      })
    }
    const canvas = canvasRef.current
    if (canvas) drawGame(canvas.getContext('2d')!, itemsRef.current, basketXRef.current, elapsedRef.current)
    rafRef.current = requestAnimationFrame(frame)
  }

  function startGame() {
    stopRaf()
    itemsRef.current = []
    elapsedRef.current = 0
    lastSpawnRef.current = 0
    scoreRef.current = 0
    comboRef.current = 0
    maxComboRef.current = 0
    basketXRef.current = WIDTH / 2
    setResult(null)
    setNewRecord(false)
    lastHudAtRef.current = 0
    setHud({ score: 0, combo: 0, remaining: 60 })
    setRunId((value) => value + 1)
    phaseRef.current = 'playing'
    setPhase('playing')
    lastTsRef.current = performance.now()
    const canvas = canvasRef.current
    if (canvas) drawGame(canvas.getContext('2d')!, [], basketXRef.current, 0)
    rafRef.current = requestAnimationFrame(frame)
  }

  useEffect(() => {
    const keyboard = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return
      const key = event.key.toLowerCase()
      if (key === 'arrowleft' || key === 'a') {
        keysRef.current.left = true
        if (phaseRef.current === 'playing') event.preventDefault()
      } else if (key === 'arrowright' || key === 'd') {
        keysRef.current.right = true
        if (phaseRef.current === 'playing') event.preventDefault()
      } else if (event.code === 'Space') {
        if (phaseRef.current === 'playing' || phaseRef.current === 'paused') {
          event.preventDefault()
          if (phaseRef.current === 'playing') pauseGame()
          else resumeGame()
        }
      }
    }
    const keyboardUp = (event: KeyboardEvent) => {
      const key = event.key.toLowerCase()
      if (key === 'arrowleft' || key === 'a') keysRef.current.left = false
      if (key === 'arrowright' || key === 'd') keysRef.current.right = false
    }
    const visibility = () => {
      if (document.hidden) pauseGame()
    }
    window.addEventListener('keydown', keyboard)
    window.addEventListener('keyup', keyboardUp)
    document.addEventListener('visibilitychange', visibility)
    return () => {
      stopRaf()
      window.removeEventListener('keydown', keyboard)
      window.removeEventListener('keyup', keyboardUp)
      document.removeEventListener('visibilitychange', visibility)
    }
    // 事件监听只安装一次；所有计时、得分与暂停状态都在 ref 中。
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  function pointerX(event: React.PointerEvent<HTMLCanvasElement>) {
    const rect = event.currentTarget.getBoundingClientRect()
    return ((event.clientX - rect.left) / rect.width) * WIDTH
  }
  function movePointer(event: React.PointerEvent<HTMLCanvasElement>) {
    if (!draggingRef.current) return
    basketXRef.current = Math.min(WIDTH - BASKET_HALF, Math.max(BASKET_HALF, pointerX(event)))
  }
  function endPointer() {
    draggingRef.current = false
  }

  return (
    <div className="page-shell pt-5 pb-16 sm:pt-7 sm:pb-20 lg:pt-8 lg:pb-24">
      <div className="mx-auto max-w-[56rem]">
        <GameTopLinks />
        <header className="mt-3 sm:mt-4">
          <p className="text-sm leading-6 font-medium text-leaf">游戏角 · 练反应</p>
          <h1 className="mt-2 font-display text-[clamp(2rem,7.5vw,3rem)] leading-[1.2] font-semibold text-ink">接住一篮小甜</h1>
          <p className="mt-4 max-w-2xl text-[1.02rem] leading-8 text-muted">
            小荔枝在傍晚的荔枝树下接果子。用 ← → 或 A D 移动篮子，空格暂停 / 继续；也可以按住鼠标或手指拖动篮子。一局 60 秒，普通荔枝 +1 分，金色荔枝 +3 分；连续接住会升连击，最高三倍，漏接只断连击，不扣命也不提前结束。
          </p>
        </header>
        <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(17rem,0.72fr)] lg:items-start">
          <section aria-label="接住一篮小甜游戏" className="rounded-card border border-line bg-paper p-4 shadow-paper sm:p-5">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-[16px] border border-line bg-paper-deep px-3.5 py-2.5 text-sm leading-6 text-ink" aria-label="本局进度">
              <span>得分 <strong className="font-display text-lg text-ink">{hud.score}</strong></span>
              <span>连击 <strong className="font-display text-lg text-ink">{hud.combo}</strong></span>
              <span>剩余 <strong className="font-display text-lg text-ink">{hud.remaining}</strong> 秒</span>
            </div>
            <div className="relative mx-auto w-full max-w-[360px] overflow-hidden rounded-[22px] border border-line bg-paper-deep">
              <canvas
                ref={canvasRef}
                width={WIDTH}
                height={HEIGHT}
                className="block aspect-[360/540] w-full touch-none select-none"
                aria-label="接荔枝游戏画面。用键盘左右键或 A D 移动底部篮子，空格暂停或继续。"
                onPointerDown={(event) => {
                  draggingRef.current = true
                  event.currentTarget.setPointerCapture?.(event.pointerId)
                  if (phaseRef.current === 'playing') basketXRef.current = Math.min(WIDTH - BASKET_HALF, Math.max(BASKET_HALF, pointerX(event)))
                }}
                onPointerMove={movePointer}
                onPointerUp={endPointer}
                onPointerCancel={endPointer}
              />
              {phase === 'ready' ? (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-paper/85 p-5 text-center">
                  <p className="font-display text-2xl font-semibold text-ink">准备好小篮子了吗？</p>
                  <p className="max-w-xs text-sm leading-7 text-muted">金色荔枝一颗顶三分；连续接住越多，单颗得分越高，最多三倍。</p>
                  <button type="button" onClick={startGame} aria-label="开始接荔枝，60 秒一局" className={buttonClassName({ variant: 'primary', className: 'min-w-48 text-base' })}>开始接荔枝（60 秒）</button>
                </div>
              ) : null}
              {phase === 'paused' ? (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-paper/90 p-5 text-center">
                  <p className="font-display text-2xl font-semibold text-ink">先歇一小会儿</p>
                  <p className="text-sm leading-7 text-muted">计时和果子都停在这里，准备好了再继续。</p>
                  <button type="button" onClick={resumeGame} className={buttonClassName({ variant: 'primary' })}>继续接荔枝</button>
                </div>
              ) : null}
            </div>
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
              {phase === 'playing' ? <button type="button" onClick={pauseGame} className={buttonClassName({ variant: 'secondary' })}>暂停</button> : null}
              {phase === 'paused' ? <button type="button" onClick={resumeGame} className={buttonClassName({ variant: 'primary' })}>继续</button> : null}
              {phase === 'finished' ? null : <p className="text-xs leading-6 text-muted">空格也可以暂停 / 继续</p>}
            </div>
            {phase === 'finished' && result ? (
              <div className="mt-4 rounded-[18px] border border-line bg-paper-deep p-5" role="status">
                <p className="text-sm leading-6 font-medium text-leaf">这一篮的收成</p>
                <p className="mt-1 font-display text-3xl font-semibold text-ink">{result.score} 分</p>
                <p className="mt-1 text-sm leading-7 text-muted">最高连击 {result.maxCombo} · 本机最好 {best?.score ?? result.score} 分{newRecord ? ' · 新纪录！' : ''}</p>
                <GameEndActions onReplay={startGame}>
                  <Link to={gameLeaderboardHref('catch', 'standard')} className={buttonClassName({ variant: 'secondary' })}>看看小屋榜</Link>
                </GameEndActions>
              </div>
            ) : null}
          </section>
          <aside className="rounded-card border border-line bg-paper p-5 shadow-paper sm:p-6">
            <p className="text-sm leading-6 font-medium text-leaf">我的本机最好记录</p>
            <p className="mt-2 font-display text-3xl font-semibold text-ink">{best ? `${best.score} 分` : '还没有记录'}</p>
            <p className="mt-1 text-sm leading-7 text-muted">{best ? `最高连击 ${best.maxCombo} · ${new Date(best.achievedAt).toLocaleDateString('zh-CN')}` : '完成一局之后，它会留在这台设备上；不需要联网。'}</p>
            <Link to={gameLeaderboardHref('catch', 'standard')} className="mt-4 inline-flex min-h-11 items-center text-sm text-leaf underline underline-offset-4">看看小屋榜</Link>
            {best ? (
              <LeaderboardUploadPanel
                key={`catch-upload-${best.achievedAt}-${runId}`}
                gameKey="catch"
                difficulty="standard"
                candidate={{ score: best.score, maxCombo: best.maxCombo }}
              />
            ) : null}
          </aside>
        </div>
      </div>
    </div>
  )
}
