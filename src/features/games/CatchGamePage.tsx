import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { usePageTitle } from '../../lib/usePageTitle'
import { buttonClassName } from '../../components/ui'
import {
  catchSpeedLevels,
  getCatchSpeedConfig,
  type CatchDifficulty,
  type CatchSpeedConfig,
} from '../../content/games'
import {
  CATCH_DURATION_MS,
  catchFallSpeed,
  catchPoints,
  catchSpawnIntervalMs,
  readCatchSpeed,
  readGameBests,
  recordCatchBest,
  writeCatchSpeed,
  writeGameBests,
  type CatchBest,
} from '../../lib/games'
import { GameEndActions, GameTopLinks, LeaderboardUploadPanel, gameLeaderboardHref } from './GamesShared'

const WIDTH = 360
const HEIGHT = 540
const BASKET_Y = 448
const BASKET_HALF = 43
const CATCH_SPRITES = {
  lychee: '/images/games/catch-lychee.png',
  gold: '/images/games/catch-gold.png',
} as const
const CATCH_DRAW_WIDTH = { lychee: 38, gold: 46 } as const

type CatchPhase = 'ready' | 'playing' | 'paused' | 'finished'
interface FallingItem { id: number; x: number; y: number; radius: number; speed: number; kind: 'lychee' | 'gold' }
interface CatchSprites { lychee: HTMLImageElement | null; gold: HTMLImageElement | null }

function drawGame(
  context: CanvasRenderingContext2D,
  items: FallingItem[],
  basketX: number,
  elapsedMs: number,
  sprites: CatchSprites,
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
    const sprite = sprites[item.kind]
    if (sprite && sprite.complete && sprite.naturalWidth > 0) {
      const drawWidth = CATCH_DRAW_WIDTH[item.kind]
      const drawHeight = drawWidth * (sprite.naturalHeight / sprite.naturalWidth)
      // 保留原图比例与透明边缘，居中绘制；不旋转、不裁切、不拉伸。
      context.drawImage(sprite, item.x - drawWidth / 2, item.y - drawHeight / 2, drawWidth, drawHeight)
    } else {
      // 素材加载失败时的安全降级：只用简单形状，不让游戏卡死或缺图。
      context.save()
      context.translate(item.x, item.y)
      context.fillStyle = item.kind === 'gold' ? '#e8b147' : '#cf5e63'
      context.beginPath()
      context.ellipse(0, 0, item.radius, item.radius * 1.08, 0, 0, Math.PI * 2)
      context.fill()
      context.strokeStyle = item.kind === 'gold' ? '#7a5929' : '#7a3438'
      context.lineWidth = 3
      context.beginPath()
      context.arc(-item.radius * 0.3, -item.radius * 0.3, item.radius * 0.28, 0, Math.PI * 2)
      context.stroke()
      context.restore()
    }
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
  const [difficulty, setDifficulty] = useState<CatchDifficulty>(() => readCatchSpeed())
  const [result, setResult] = useState<{ score: number; maxCombo: number } | null>(null)
  const [best, setBest] = useState<CatchBest | null>(() => {
    const catchBests = readGameBests().catch
    return catchBests[readCatchSpeed()] ?? null
  })
  const [newRecord, setNewRecord] = useState(false)
  const [runId, setRunId] = useState(0)
  const [hud, setHud] = useState({ score: 0, combo: 0, remaining: 60 })
  const [spritesState, setSpritesState] = useState<'loading' | 'ready' | 'degraded'>('loading')
  const speedConfig = getCatchSpeedConfig(difficulty)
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
  const runSpeedRef = useRef<CatchSpeedConfig>(speedConfig)
  const lycheeImageRef = useRef<HTMLImageElement | null>(null)
  const goldImageRef = useRef<HTMLImageElement | null>(null)

  function getSprites(): CatchSprites {
    return { lychee: lycheeImageRef.current, gold: goldImageRef.current }
  }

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
    const finishedDifficulty = runSpeedRef.current.key
    const recorded = recordCatchBest(previous, finishedDifficulty, {
      ...final,
      achievedAt: new Date().toISOString(),
    })
    if (recorded.improved) writeGameBests(recorded.bests)
    setBest(recorded.bests.catch[finishedDifficulty] ?? null)
    setNewRecord(recorded.improved)
    setHud({ score: final.score, combo: 0, remaining: 0 })
    const canvas = canvasRef.current
    if (canvas) drawGame(canvas.getContext('2d')!, itemsRef.current, basketXRef.current, CATCH_DURATION_MS, getSprites())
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
    const gold = Math.random() < 0.17
    const radius = gold ? 19 : 16
    let x = 38 + Math.random() * (WIDTH - 76)
    for (let attempt = 0; attempt < 12; attempt += 1) {
      const crowded = itemsRef.current.some(
        (item) => item.y < 130 && Math.abs(item.x - x) < item.radius + radius + 12,
      )
      if (!crowded) break
      x = 38 + Math.random() * (WIDTH - 76)
    }
    itemsRef.current.push({
      id: nextIdRef.current++,
      x,
      y: -25,
      radius,
      // 档位倍率同时作用于下落速度和出果频率（见 interval）；操作与计分不变。
      speed: catchFallSpeed(elapsed, runSpeedRef.current.multiplier) * (0.87 + Math.random() * 0.25),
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
    const interval = catchSpawnIntervalMs(elapsedRef.current, runSpeedRef.current.multiplier)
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
    if (canvas) drawGame(canvas.getContext('2d')!, itemsRef.current, basketXRef.current, elapsedRef.current, getSprites())
    rafRef.current = requestAnimationFrame(frame)
  }

  function startGame() {
    if (spritesState === 'loading') return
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
    runSpeedRef.current = speedConfig
    setRunId((value) => value + 1)
    phaseRef.current = 'playing'
    setPhase('playing')
    lastTsRef.current = performance.now()
    const canvas = canvasRef.current
    if (canvas) drawGame(canvas.getContext('2d')!, [], basketXRef.current, 0, getSprites())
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

  useEffect(() => {
    const lychee = new Image()
    const gold = new Image()
    let cancelled = false
    let settled = 0
    const onSettled = () => {
      settled += 1
      if (cancelled || settled < 2) return
      const ready =
        lychee.complete && lychee.naturalWidth > 0 && gold.complete && gold.naturalWidth > 0
      setSpritesState(ready ? 'ready' : 'degraded')
    }
    lychee.onload = onSettled
    gold.onload = onSettled
    lychee.onerror = onSettled
    gold.onerror = onSettled
    lycheeImageRef.current = lychee
    goldImageRef.current = gold
    lychee.src = CATCH_SPRITES.lychee
    gold.src = CATCH_SPRITES.gold
    return () => {
      cancelled = true
      lychee.onload = null
      gold.onload = null
      lychee.onerror = null
      gold.onerror = null
    }
  }, [])

  function chooseDifficulty(next: CatchDifficulty) {
    if (phaseRef.current !== 'ready' || next === difficulty) return
    setDifficulty(next)
    writeCatchSpeed(next)
    setBest(readGameBests().catch[next] ?? null)
    setNewRecord(false)
  }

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
        <section aria-labelledby="catch-speed-title" className="mt-5 rounded-card border border-line bg-paper p-4 shadow-paper sm:p-5">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 id="catch-speed-title" className="font-display text-xl font-semibold text-ink">选择速度档位</h2>
            <p className="text-xs leading-6 text-muted">一局仍是 60 秒；档位只改变果子下落速度和出果频率，计分与操作不变。</p>
          </div>
          <div role="radiogroup" aria-label="接荔枝速度档位" className="mt-3 grid grid-cols-5 gap-1.5 sm:gap-2">
            {catchSpeedLevels.map((level) => {
              const active = level.key === difficulty
              const locked = phase !== 'ready'
              return (
                <button
                  key={level.key}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  aria-label={`第 ${level.level} 档 ${level.name} ${level.multiplier.toFixed(2)} 倍`}
                  disabled={locked}
                  onClick={() => chooseDifficulty(level.key)}
                  className={`flex min-h-16 flex-col items-center justify-center rounded-[16px] border px-1 py-2 text-center leading-tight transition-colors ${
                    active
                      ? 'border-lychee bg-lychee text-on-lychee shadow-[0_0_0_2px_rgba(207,94,99,0.18)]'
                      : 'border-line-strong bg-canvas text-ink hover:border-lychee'
                  } disabled:cursor-not-allowed ${locked && !active ? 'opacity-60' : ''}`}
                >
                  <span className="text-[0.65rem] leading-4 opacity-80">第 {level.level} 档</span>
                  <span className="mt-0.5 text-sm leading-5 font-semibold">{level.name}</span>
                  <span className="mt-0.5 text-[0.72rem] leading-4">×{level.multiplier.toFixed(2)}</span>
                </button>
              )
            })}
          </div>
          <p role="status" className="mt-2 text-sm leading-7 text-ink">
            当前：第 {speedConfig.level} 档「{speedConfig.name}」×{speedConfig.multiplier.toFixed(2)} · {speedConfig.hint}
            {phase !== 'ready' ? '。本局已开始，档位锁定；再来一局沿用这一档。' : ''}
          </p>
          {spritesState === 'degraded' ? (
            <p role="status" className="mt-1 text-sm leading-7 text-danger">
              水果图标没有加载出来，本局会用简化图形继续；分数、档位和操作不变。
            </p>
          ) : null}
        </section>
        <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(17rem,0.72fr)] lg:items-start">
          <section aria-label="接住一篮小甜游戏" className="rounded-card border border-line bg-paper p-4 shadow-paper sm:p-5">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-[16px] border border-line bg-paper-deep px-3.5 py-2.5 text-sm leading-6 text-ink" aria-label="本局进度">
              <span className="w-full text-xs font-medium text-leaf sm:w-auto">档位 {speedConfig.name} ×{speedConfig.multiplier.toFixed(2)}</span>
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
                aria-label="接荔枝游戏画面。用键盘左右键或 A D 移动底部篮子，空格暂停或继续。普通粉色荔枝图标加一分，金色荔枝图标加三分，连续接住提高连击倍率。"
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
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 overflow-y-auto bg-paper/90 p-4 text-center sm:gap-3 sm:p-5">
                  <p className="font-display text-2xl font-semibold text-ink">准备好小篮子了吗？</p>
                  <p className="max-w-xs text-sm leading-7 text-muted">当前：{speedConfig.name} ×{speedConfig.multiplier.toFixed(2)}。粉色的普通荔枝 +1 分，金色荔枝 +3 分；连续接住最多三倍。</p>
                  <div className="flex items-center justify-center gap-4" aria-label="水果图标图例">
                    <span className="flex flex-col items-center text-xs leading-5 text-ink"><img src={CATCH_SPRITES.lychee} alt="普通荔枝图标" className="size-12 object-contain" draggable={false} />普通 +1</span>
                    <span className="flex flex-col items-center text-xs leading-5 text-ink"><img src={CATCH_SPRITES.gold} alt="金色荔枝图标" className="size-12 object-contain" draggable={false} />金色 +3</span>
                  </div>
                  {spritesState === 'loading' ? <p role="status" className="text-xs leading-6 text-muted">正在准备水果图标…</p> : null}
                  <button type="button" onClick={startGame} disabled={spritesState === 'loading'} aria-label="开始接荔枝，60 秒一局" className={buttonClassName({ variant: 'primary', className: 'min-w-48 text-base' })}>开始接荔枝（60 秒）</button>
                </div>
              ) : null}
              {phase === 'paused' ? (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-paper/90 p-5 text-center">
                  <p className="font-display text-2xl font-semibold text-ink">先歇一小会儿</p>
                  <p className="text-sm leading-7 text-muted">当前档位：{speedConfig.name} ×{speedConfig.multiplier.toFixed(2)}。计时和果子都停在这里，准备好了再继续。</p>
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
                <p className="mt-1 text-sm leading-7 text-muted">最高连击 {result.maxCombo} · {speedConfig.name} ×{speedConfig.multiplier.toFixed(2)} 本档最好 {best?.score ?? result.score} 分{newRecord ? ' · 新纪录！' : ''}</p>
                <GameEndActions onReplay={startGame}>
                  <Link to={gameLeaderboardHref('catch', difficulty)} className={buttonClassName({ variant: 'secondary' })}>看看「{speedConfig.name}」小屋榜</Link>
                </GameEndActions>
              </div>
            ) : null}
          </section>
          <aside className="rounded-card border border-line bg-paper p-5 shadow-paper sm:p-6">
            <p className="text-sm leading-6 font-medium text-leaf">我的本机最好记录 · 本档最好</p>
            <p className="mt-1 text-xs leading-5 text-muted">当前档位：{speedConfig.name} ×{speedConfig.multiplier.toFixed(2)}</p>
            <p className="mt-2 font-display text-3xl font-semibold text-ink">{best ? `${best.score} 分` : '还没有记录'}</p>
            <p className="mt-1 text-sm leading-7 text-muted">{best ? `最高连击 ${best.maxCombo} · ${new Date(best.achievedAt).toLocaleDateString('zh-CN')}` : '完成一局之后，它会留在这台设备上；不需要联网。'}</p>
            <Link to={gameLeaderboardHref('catch', difficulty)} className="mt-4 inline-flex min-h-11 items-center text-sm text-leaf underline underline-offset-4">看看「{speedConfig.name}」小屋榜</Link>
            {best ? (
              <LeaderboardUploadPanel
                key={`catch-upload-${difficulty}-${best.achievedAt}-${runId}`}
                gameKey="catch"
                difficulty={difficulty}
                candidate={{ score: best.score, maxCombo: best.maxCombo }}
              />
            ) : null}
          </aside>
        </div>
      </div>
    </div>
  )
}
