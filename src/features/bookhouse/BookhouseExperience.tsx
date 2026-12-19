import { useEffect, useRef, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { Button, Dialog } from '../../components/ui'
import {
  BOOKHOUSE_RETURN_STATE as BOOKHOUSE_LINK_STATE,
  clearBookhouseEntry,
  hasBookhouseIntent,
  markBookhouseEntry,
} from '../../components/layout/BookhouseBackLink'
import {
  isRoomOpen,
  roomGroups,
  type PlaceholderPage,
} from '../../content/placeholders'
import { useMediaQuery } from '../../lib/useMediaQuery'
import { BookhouseFallbackArt, type BookhouseArtVariant } from './BookhouseFallbackArt'
import {
  bookhouseCornerPaths,
  bookhouseCorners,
  type BookhouseCorner,
} from './bookhouseRooms'
import './bookhouse.css'

type BookhouseView = 'exterior' | 'interior'
type OpeningPhase = 'idle' | 'opening'

interface FeaturedRoom {
  corner: BookhouseCorner
  room: PlaceholderPage
}

const allRooms: PlaceholderPage[] = roomGroups.flatMap((group) => group.rooms)
const roomsByPath = new Map(allRooms.map((room) => [room.path, room]))
const featuredRooms: FeaturedRoom[] = bookhouseCorners.flatMap((corner) => {
  const room = roomsByPath.get(corner.path)
  return room ? [{ corner, room }] : []
})
const pendingRooms: PlaceholderPage[] = allRooms.filter(
  (room) => !bookhouseCornerPaths.includes(room.path) && !isRoomOpen(room.path),
)
const extraOpenRooms: PlaceholderPage[] = allRooms.filter(
  (room) => !bookhouseCornerPaths.includes(room.path) && isRoomOpen(room.path),
)

const BOOKHOUSE_IMAGES: Record<
  BookhouseArtVariant,
  { small: string; large: string; mobileSmall: string; mobileLarge: string; alt: string }
> = {
  exterior: {
    small: '/images/bookhouse-exterior-1200.webp',
    large: '/images/bookhouse-exterior-2000.webp',
    mobileSmall: '/images/bookhouse-exterior-mobile-405.webp',
    mobileLarge: '/images/bookhouse-exterior-mobile-810.webp',
    alt: '初夏傍晚，一棵结满荔枝的大树环抱两层木书屋，书页形的屋顶下，正门透出暖黄灯光，石阶通向屋前。',
  },
  interior: {
    small: '/images/bookhouse-interior-12-1200.webp',
    large: '/images/bookhouse-interior-12-2000.webp',
    mobileSmall: '/images/bookhouse-interior-12-mobile-405.webp',
    mobileLarge: '/images/bookhouse-interior-12-mobile-810.webp',
    alt: '森林荔枝书屋的新室内剖面：左上高架玻璃糖罐，左窗软垫长椅与心情罐，红色信箱，壁炉旁藤椅，中央阳光房荔枝树，树旁画架，右侧留声机唱片柜、留言软木板与明信片墙，前方书桌、游戏桌和礼物推车。',
  },
}

const BOOKHOUSE_IMAGE_SIZES =
  '(min-width: 1440px) 1376px, (min-width: 1024px) calc(100vw - 64px), calc(100vw - 32px)'
const BOOKHOUSE_MOBILE_IMAGE_SIZES = 'calc(100vw - 32px)'

function prefersReducedMotion(): boolean {
  return (
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  )
}

function BookhouseImage({
  variant,
  onStatusChange,
}: {
  variant: BookhouseArtVariant
  onStatusChange?: (status: 'loading' | 'loaded' | 'error') => void
}) {
  const [status, setStatus] = useState<'loading' | 'loaded' | 'error'>('loading')
  const [attempt, setAttempt] = useState(0)
  const art = BOOKHOUSE_IMAGES[variant]
  useEffect(() => {
    onStatusChange?.(status)
  }, [onStatusChange, status])

  return (
    <div className="bookhouse-art" data-image-status={status}>
      {!(variant === 'interior' && status === 'error') ? (
        <BookhouseFallbackArt variant={variant} />
      ) : null}
      {status !== 'error' ? (
        <picture key={attempt}>
          <source
            media="(max-width: 767px)"
            srcSet={`${art.mobileSmall} 405w, ${art.mobileLarge} 810w`}
            sizes={BOOKHOUSE_MOBILE_IMAGE_SIZES}
          />
          <img
            key={attempt}
            src={art.large}
            srcSet={`${art.small} 1200w, ${art.large} 2000w`}
            sizes={BOOKHOUSE_IMAGE_SIZES}
            alt={art.alt}
            width={2000}
            height={1125}
            loading="eager"
            decoding="async"
            draggable={false}
            onLoad={() => setStatus('loaded')}
            onError={() => setStatus('error')}
          />
        </picture>
      ) : null}
      {status === 'loading' ? (
        <p className="bookhouse-image-note">正在点亮书屋里的灯…</p>
      ) : null}
      {status === 'error' ? (
        variant === 'interior' ? (
          <div className="bookhouse-interior-error" role="alert">
            <p>内景插画暂时没加载出来，先按完整文字导览走进每个房间；图片不会露出裂图。</p>
            <ul className="bookhouse-interior-error-list">
              {allRooms.map((room) => (
                <li key={room.path}>
                  <DirectoryRow room={room} />
                </li>
              ))}
            </ul>
            <button
              type="button"
              className="bookhouse-interior-retry"
              onClick={() => {
                setStatus('loading')
                setAttempt((value) => value + 1)
              }}
            >
              再试一次内景图
            </button>
          </div>
        ) : (
          <p className="bookhouse-image-note bookhouse-image-note--error">
            书屋的插画暂时没加载出来，入口和房间导览仍然可以用。
          </p>
        )
      ) : null}
    </div>
  )
}

function StatusBadge({ open }: { open: boolean }) {
  return (
    <span className={`bookhouse-status ${open ? 'bookhouse-status--open' : 'bookhouse-status--pending'}`}>
      {open ? '可以进去' : '正在布置'}
    </span>
  )
}

function DirectoryRow({ room }: { room: PlaceholderPage }) {
  const open = isRoomOpen(room.path)

  return (
    <Link
      to={room.path}
      state={BOOKHOUSE_LINK_STATE}
      className="bookhouse-directory-row"
    >
      <span aria-hidden="true" className="bookhouse-directory-row__glyph">
        {room.glyph}
      </span>
      <span className="bookhouse-directory-row__main">
        <span className="bookhouse-directory-row__title">{room.title}</span>
        <span className="bookhouse-directory-row__blurb">{room.blurb}</span>
      </span>
      <span className="bookhouse-directory-row__side">
        <StatusBadge open={open} />
        <span aria-hidden="true">→</span>
      </span>
    </Link>
  )
}

function CornerLink({ corner, room }: FeaturedRoom) {
  const open = isRoomOpen(room.path)

  return (
    <Link
      to={room.path}
      state={BOOKHOUSE_LINK_STATE}
      className={`bookhouse-hotspot bookhouse-hotspot--${corner.placement}`}
      style={{
        left: `${corner.left}%`,
        top: `${corner.top}%`,
        width: `${corner.width}%`,
        height: `${corner.height}%`,
      }}
    >
      <span className="bookhouse-hotspot__glow" aria-hidden="true" />
      <span className="bookhouse-hotspot__card">
        <span className="bookhouse-hotspot__top">
          <span className="bookhouse-hotspot__glyph" aria-hidden="true">
            {room.glyph}
          </span>
          <span className="bookhouse-hotspot__name">
            <span className="bookhouse-hotspot__title">{room.title}</span>
            <StatusBadge open={open} />
          </span>
          <span className="bookhouse-hotspot__arrow" aria-hidden="true">
            →
          </span>
        </span>
        <span className="bookhouse-hotspot__details" aria-hidden="true">
          <span className="bookhouse-hotspot__details-inner">
            <span className="bookhouse-hotspot__blurb">{room.blurb}</span>
            <span className="bookhouse-hotspot__action">
              {open ? '走进去看看' : '看看布置进度'}
              <span aria-hidden="true">↗</span>
            </span>
          </span>
        </span>
        <span className="sr-only">{room.blurb}</span>
      </span>
    </Link>
  )
}

function MobileRoomDirectory() {
  return (
    <section
      className="bookhouse-directory"
      data-bookhouse-directory
      aria-labelledby="bookhouse-directory-title"
    >
      <p className="bookhouse-directory__eyebrow">房间导览</p>
      <h2 id="bookhouse-directory-title" className="bookhouse-directory__title">
        从哪个角落开始？
      </h2>
      <p className="bookhouse-directory__desc">
          所有可以进去的角落和房间都在这里；点开还在布置的房间，也能看到它们现在的进度。
      </p>

      <ul className="bookhouse-directory__list">
        {featuredRooms.map(({ room }) => (
          <li key={room.path}>
            <DirectoryRow room={room} />
          </li>
        ))}
      </ul>

      {extraOpenRooms.length > 0 ? (
        <>
          <h3 className="mt-5 text-sm leading-6 font-semibold text-ink">也亮着灯的房间</h3>
          <ul className="bookhouse-directory__list">
            {extraOpenRooms.map((room) => (
              <li key={room.path}>
                <DirectoryRow room={room} />
              </li>
            ))}
          </ul>
        </>
      ) : null}

      {pendingRooms.length > 0 ? (
        <details className="bookhouse-pending-details" open>
          <summary>
            <span>还有 {pendingRooms.length} 间正在布置</span>
            <span aria-hidden="true">＋</span>
          </summary>
          <ul className="bookhouse-directory__list bookhouse-directory__list--pending">
            {pendingRooms.map((room) => (
              <li key={room.path}>
                <DirectoryRow room={room} />
              </li>
            ))}
          </ul>
        </details>
      ) : null}
    </section>
  )
}

function DoorIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="none">
      <path
        d="M5.5 20.5h13M8.5 20.5V4.8h7v15.7M12.2 12.8h.1"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

export interface BookhouseExperienceProps {
  titleLead: string
  greetingLine: string
}

export function BookhouseExperience({
  titleLead,
  greetingLine,
}: BookhouseExperienceProps) {
  const location = useLocation()
  const navigate = useNavigate()
  const resumeInterior = hasBookhouseIntent(location.state)
  const [view, setView] = useState<BookhouseView>(() =>
    resumeInterior ? 'interior' : 'exterior',
  )
  const [phase, setPhase] = useState<OpeningPhase>('idle')
  const [pendingOpen, setPendingOpen] = useState(false)
  const [interiorImageStatus, setInteriorImageStatus] = useState<
    'loading' | 'loaded' | 'error'
  >('loading')
  const isDesktop = useMediaQuery('(min-width: 1024px)', true)
  const sectionRef = useRef<HTMLElement>(null)
  const interiorHeadingRef = useRef<HTMLHeadingElement>(null)
  const doorButtonRef = useRef<HTMLButtonElement>(null)
  const focusInteriorRef = useRef(false)
  const focusResumeEntryRef = useRef(resumeInterior)
  const focusDoorRef = useRef(false)
  const isOpening = phase === 'opening'

  useEffect(() => {
    const preload = new Image()
    preload.src =
      window.innerWidth < 768
        ? BOOKHOUSE_IMAGES.interior.mobileLarge
        : BOOKHOUSE_IMAGES.interior.large
  }, [])

  useEffect(() => {
    if (view === 'interior') markBookhouseEntry()
  }, [view])

  useEffect(() => {
    if (phase !== 'opening') return
    const enterTimer = window.setTimeout(() => {
      focusInteriorRef.current = true
      setView('interior')
    }, 760)
    const settleTimer = window.setTimeout(() => setPhase('idle'), 1540)
    return () => {
      window.clearTimeout(enterTimer)
      window.clearTimeout(settleTimer)
    }
  }, [phase])

  useEffect(() => {
    if (view !== 'interior') return
    if (focusResumeEntryRef.current) {
      focusResumeEntryRef.current = false
      const firstEntry = sectionRef.current?.querySelector<HTMLElement>(
        '.bookhouse-hotspot, [data-bookhouse-directory] a[href]',
      )
      if (firstEntry) {
        firstEntry.focus({ preventScroll: true })
        return
      }
    }
    if (!focusInteriorRef.current) return
    focusInteriorRef.current = false
    interiorHeadingRef.current?.focus({ preventScroll: true })
  }, [isDesktop, view])

  useEffect(() => {
    if (view !== 'exterior' || !focusDoorRef.current) return
    focusDoorRef.current = false
    doorButtonRef.current?.focus({ preventScroll: true })
  }, [view])

  function handleOpenDoor() {
    if (isOpening) return
    replaceBookhouseHistory(true)

    if (prefersReducedMotion()) {
      focusInteriorRef.current = true
      setPhase('idle')
      setView('interior')
      return
    }

    setPhase('opening')
  }

  function handleReturnToWoods() {
    clearBookhouseEntry()
    replaceBookhouseHistory(false)
    setPendingOpen(false)
    setPhase('idle')
    focusDoorRef.current = true
    setView('exterior')
  }

  function replaceBookhouseHistory(open: boolean) {
    const currentState =
      typeof location.state === 'object' && location.state !== null
        ? (location.state as Record<string, unknown>)
        : {}
    const nextState: Record<string, unknown> = { ...currentState }
    if (open) {
      nextState.fromBookhouse = true
    } else {
      delete nextState.fromBookhouse
    }
    navigate(`${location.pathname}${location.search}${location.hash}`, {
      replace: true,
      state: Object.keys(nextState).length > 0 ? nextState : null,
    })
  }

  return (
    <section
      ref={sectionRef}
      id="rooms"
      aria-label="森林里的荔枝书屋"
      data-bookhouse-view={view}
      className="bookhouse-section scroll-mt-4"
    >
      <div className="bookhouse-container">
        <div className="bookhouse-frame">
          {view === 'exterior' ? (
            <>
              <div
                className={`bookhouse-stage bookhouse-stage--exterior ${isOpening ? 'is-opening' : ''}`}
                aria-busy={isOpening || undefined}
              >
                <BookhouseImage variant="exterior" />
              </div>

              <div className="bookhouse-exterior-copy">
                <p className="bookhouse-kicker">初夏傍晚 · 森林里的荔枝书屋</p>
                <h1 id="home-title" className="bookhouse-exterior-title">
                  <span className="block">{titleLead}</span>
                  <span className="block">来坐一会儿吧。</span>
                </h1>
                <p className="bookhouse-exterior-line">{greetingLine}</p>
                <p className="bookhouse-exterior-hint">门没有锁，慢慢来。</p>
                <button
                  ref={doorButtonRef}
                  type="button"
                  className="bookhouse-door-button"
                  onClick={handleOpenDoor}
                  disabled={isOpening}
                  aria-busy={isOpening || undefined}
                >
                  <DoorIcon />
                  {isOpening ? '门正在打开…' : '轻推木门'}
                  <span aria-hidden="true">→</span>
                </button>
              </div>

              {isOpening ? <span aria-hidden="true" className="bookhouse-opening-veil" /> : null}
            </>
          ) : (
            <div
              className={`bookhouse-stage bookhouse-stage--interior ${isOpening ? 'is-entering' : ''}`}
            >
              <BookhouseImage variant="interior" onStatusChange={setInteriorImageStatus} />
              {isOpening ? <span aria-hidden="true" className="bookhouse-interior-curtain" /> : null}

              <h1
                ref={interiorHeadingRef}
                tabIndex={-1}
                className="sr-only"
              >
                森林里的荔枝书屋
              </h1>

              <div className="bookhouse-toolbar">
                <p className="bookhouse-location-note">书屋已经亮灯 · 选一个角落进去</p>
                <button
                  type="button"
                  className="bookhouse-back-button"
                  onClick={handleReturnToWoods}
                >
                  <span aria-hidden="true">←</span>
                  回到林间
                </button>
              </div>

              {isDesktop && interiorImageStatus !== 'error' ? (
                <>
                  <nav aria-label="书屋里的角落" className="bookhouse-hotspots">
                    {featuredRooms.map(({ corner, room }) => (
                      <CornerLink key={room.path} corner={corner} room={room} />
                    ))}
                  </nav>

                  {extraOpenRooms.length > 0 || pendingRooms.length > 0 ? (
                    <div className="bookhouse-extra-rooms">
                      {extraOpenRooms.map((room) => (
                        <Link
                          key={room.path}
                          to={room.path}
                          state={BOOKHOUSE_LINK_STATE}
                          className="bookhouse-pending-trigger bookhouse-extra-room-link"
                        >
                          <span
                            aria-hidden="true"
                            className="bookhouse-pending-trigger__glyph"
                          >
                            {room.glyph}
                          </span>
                          {room.title}
                          <span aria-hidden="true">→</span>
                        </Link>
                      ))}
                      {pendingRooms.length > 0 ? (
                        <button
                          type="button"
                          className="bookhouse-pending-trigger"
                          onClick={() => setPendingOpen(true)}
                          aria-haspopup="dialog"
                        >
                          <span
                            aria-hidden="true"
                            className="bookhouse-pending-trigger__glyph"
                          >
                            签
                          </span>
                          还有 {pendingRooms.length} 间正在布置
                          <span aria-hidden="true">→</span>
                        </button>
                      ) : null}
                    </div>
                  ) : null}
                </>
              ) : null}
            </div>
          )}
        </div>

        {view === 'interior' && !isDesktop ? <MobileRoomDirectory /> : null}
      </div>

      {view === 'interior' && isDesktop && pendingRooms.length > 0 ? (
        <Dialog
          open={pendingOpen}
          onClose={() => setPendingOpen(false)}
          title="书屋还在添置的房间"
          description="位置已经留好，等布置好了再挂上纸签。现在点进去可以先看进度。"
          size="compact"
          footer={
            <Button type="button" variant="secondary" onClick={() => setPendingOpen(false)}>
              先不看了
            </Button>
          }
        >
          <ul className="bookhouse-pending-list">
            {pendingRooms.map((room) => (
              <li key={room.path}>
                <DirectoryRow room={room} />
              </li>
            ))}
          </ul>
        </Dialog>
      ) : null}

      <p className="sr-only" aria-live="polite">
        {view === 'interior' ? '木门打开了，来到森林里的荔枝书屋。' : ''}
      </p>
    </section>
  )
}
