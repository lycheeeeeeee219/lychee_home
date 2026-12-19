import { BookhouseBackLink } from '../../components/layout/BookhouseBackLink.tsx'
import { useEffect, useRef, useState } from 'react'
import { Button, buttonClassName } from '../../components/ui'
import { usePageTitle } from '../../lib/usePageTitle'
import { getVisitCardSnapshot, wrapCardText } from '../../lib/visitCard'

const CARD_FONT_SERIF = '"KaiTi", "STKaiti", "Noto Serif SC", "SimSun", serif'

function drawVisitCard(canvas: HTMLCanvasElement, snapshot: ReturnType<typeof getVisitCardSnapshot>) {
  const context = canvas.getContext('2d')
  if (!context) throw new Error('canvas-context')
  const width = 1080
  const height = 1350
  canvas.width = width
  canvas.height = height
  context.fillStyle = '#fff8e9'
  context.fillRect(0, 0, width, height)

  context.fillStyle = '#e9c8bc'
  context.beginPath()
  context.arc(860, 176, 210, 0, Math.PI * 2)
  context.fill()
  context.fillStyle = '#d9e2c6'
  context.beginPath()
  context.arc(110, 1190, 240, 0, Math.PI * 2)
  context.fill()
  context.fillStyle = '#edd7a6'
  context.beginPath()
  context.arc(910, 1100, 130, 0, Math.PI * 2)
  context.fill()

  // 一颗手绘感小荔枝
  context.fillStyle = '#c95d61'
  context.beginPath()
  context.arc(145, 190, 56, 0, Math.PI * 2)
  context.fill()
  context.fillStyle = '#f2b2a0'
  context.beginPath()
  context.arc(127, 174, 14, 0, Math.PI * 2)
  context.fill()
  context.strokeStyle = '#668a66'
  context.lineWidth = 9
  context.lineCap = 'round'
  context.beginPath()
  context.moveTo(153, 139)
  context.quadraticCurveTo(182, 110, 212, 118)
  context.stroke()

  context.fillStyle = '#516449'
  context.font = `600 29px ${CARD_FONT_SERIF}`
  context.fillText('小荔枝的夏日小屋', 130, 310)
  context.fillStyle = '#6d513a'
  context.font = `700 78px ${CARD_FONT_SERIF}`
  context.fillText('来访纪念卡', 124, 414)
  context.fillStyle = '#9a7a62'
  context.font = `28px ${CARD_FONT_SERIF}`
  context.fillText(snapshot.dateText, 130, 470)

  context.strokeStyle = '#dcc8ad'
  context.lineWidth = 2
  context.beginPath()
  context.moveTo(130, 515)
  context.lineTo(950, 515)
  context.stroke()

  context.fillStyle = '#6d513a'
  context.font = `600 49px ${CARD_FONT_SERIF}`
  context.fillText(`你好，${snapshot.nickname}。`, 130, 620)
  context.fillStyle = '#4f6356'
  context.font = `36px ${CARD_FONT_SERIF}`
  context.fillText(`今天的心情：${snapshot.moodLabel}`, 130, 718)

  context.fillStyle = '#88684f'
  context.font = `36px ${CARD_FONT_SERIF}`
  const lines = wrapCardText(context, '慢慢来，也算在好好生活。', 760)
  lines.forEach((line, index) => context.fillText(line, 130, 860 + index * 56))

  context.fillStyle = '#aa8d77'
  context.font = `24px ${CARD_FONT_SERIF}`
  context.fillText('这张卡由当前设备上的称呼、日期和今天的心情生成。', 130, 1228)
  context.fillText('不收集定位，也不会自动公开。', 130, 1270)
}

export function VisitCardPage() {
  usePageTitle('来访纪念卡')
  const [snapshot, setSnapshot] = useState(() => getVisitCardSnapshot())
  const [notice, setNotice] = useState('')
  const [error, setError] = useState('')
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    setSnapshot(getVisitCardSnapshot())
  }, [])

  function downloadCard() {
    setError('')
    setNotice('')
    const canvas = canvasRef.current
    if (!canvas) return
    try {
      drawVisitCard(canvas, snapshot)
      canvas.toBlob((blob) => {
        if (!blob) {
          setError('这张卡暂时没能生成图片。可以复制下面的文字，手动存起来。')
          return
        }
        const url = URL.createObjectURL(blob)
        const link = document.createElement('a')
        link.href = url
        link.download = `小荔枝夏日小屋-来访纪念卡-${new Date().toISOString().slice(0, 10)}.png`
        link.click()
        window.setTimeout(() => URL.revokeObjectURL(url), 1000)
        setNotice('纪念卡已经生成 PNG；如果浏览器没有弹出下载，可以长按或右键保存图片，也可以复制下面的文字。')
      }, 'image/png')
    } catch {
      setError('这个浏览器暂时不能生成图片。可以复制下面的文字，手动存起来。')
    }
  }

  async function copyText() {
    setError('')
    setNotice('')
    try {
      await navigator.clipboard.writeText(snapshot.text)
      setNotice('文字已经复制。')
    } catch {
      setError('复制没有成功。请手动选中下面的文字复制。')
    }
  }

  return (
    <div className="page-shell pt-5 pb-16 sm:pt-7 sm:pb-20 lg:pt-8 lg:pb-24">
      <div className="mx-auto max-w-[58rem]">
        <BookhouseBackLink />
        <header className="mt-3 sm:mt-4">
          <p className="text-sm leading-6 font-medium text-leaf">来访纪念卡</p>
          <h1 className="mt-2 font-display text-[clamp(2rem,7.5vw,3rem)] leading-[1.2] font-semibold text-ink">
            把今天带走一张小卡片。
          </h1>
          <p className="mt-4 max-w-2xl text-[1.02rem] leading-8 text-muted">
            这张卡只使用这台设备上的称呼、今天的心情和日期。不会上传，也不会自动公开；没有“第 N 位朋友”这样的真实排名数字。
          </p>
        </header>

        <div className="mt-7 grid gap-6 lg:grid-cols-[minmax(0,1.05fr)_minmax(18rem,0.95fr)]">
          <section aria-label="纪念卡预览" className="rounded-card border border-line bg-paper p-5 shadow-paper sm:p-7">
            <div className="overflow-hidden rounded-[22px] border border-line bg-[#fff8e9] p-6 text-[#6d513a] shadow-paper">
              <p className="font-display text-sm text-[#516449]">小荔枝的夏日小屋</p>
              <p className="mt-2 font-display text-3xl leading-snug font-semibold">来访纪念卡</p>
              <p className="mt-1 text-sm leading-7 text-[#9a7a62]">{snapshot.dateText}</p>
              <hr className="my-5 border-line" />
              <p className="font-display text-2xl leading-snug font-semibold">你好，{snapshot.nickname}。</p>
              <p className="mt-3 text-sm leading-7">今天的心情：{snapshot.moodLabel}</p>
              <p className="mt-6 text-base leading-8">慢慢来，也算在好好生活。</p>
            </div>
            <div className="mt-5 flex flex-wrap gap-3">
              <Button type="button" onClick={downloadCard}>下载 PNG 纪念卡</Button>
              <Button type="button" variant="secondary" onClick={() => void copyText()}>复制文字</Button>
              <button type="button" onClick={() => setSnapshot(getVisitCardSnapshot())} className={buttonClassName({ variant: 'secondary' })}>
                用最新的本地信息刷新
              </button>
            </div>
            {notice ? <p role="status" className="mt-3 text-sm leading-7 text-ink">{notice}</p> : null}
            {error ? <p role="alert" className="mt-3 text-sm leading-7 text-danger">{error}</p> : null}
            <canvas ref={canvasRef} aria-hidden="true" className="mt-4 h-px w-px opacity-0" />
            <p className="mt-3 text-xs leading-6 text-muted">
              如果图片下载失败或浏览器不支持 Canvas，下面的文字始终可以用来复制；这不是一项必须完成的操作。
            </p>
          </section>

          <section aria-label="纪念卡文字" className="rounded-card border border-line bg-paper p-5 shadow-paper sm:p-7">
            <p className="text-sm leading-6 font-medium text-leaf">文字版纪念卡</p>
            <h2 className="mt-1 font-display text-2xl font-semibold text-ink">可以复制的文字</h2>
            <pre className="mt-4 rounded-[16px] border border-line bg-canvas p-4 text-sm leading-7 break-words whitespace-pre-wrap text-ink">
              {snapshot.text}
            </pre>
            <p className="mt-3 text-xs leading-6 text-muted">想换称呼或心情，回门廊便签或心情签到改一改，再回来点“用最新的本地信息刷新”。</p>
          </section>
        </div>
      </div>
    </div>
  )
}
