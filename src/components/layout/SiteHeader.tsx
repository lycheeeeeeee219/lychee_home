import { Link, NavLink, useLocation } from 'react-router-dom'
import { BOOKHOUSE_RETURN_STATE, hasBookhouseIntent } from './BookhouseBackLink'
import { ThemeMenu } from './ThemeMenu'

function BrandMark() {
  return (
    <svg
      viewBox="0 0 40 40"
      aria-hidden="true"
      className="size-8 shrink-0 overflow-visible min-[380px]:size-9"
      focusable="false"
    >
      <circle
        cx="20"
        cy="22.5"
        r="11.7"
        fill="var(--xlz-mascot-shell-mid)"
        stroke="var(--xlz-mascot-outline)"
        strokeWidth="2.1"
      />
      <path
        d="M 21 12.2 C 24 6.8 30.5 5.8 35 7.2 C 32.8 12.1 28.6 14.8 22.3 14.7 Z"
        fill="var(--xlz-mascot-leaf)"
        stroke="var(--xlz-mascot-leaf-vein)"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path
        d="M 20.3 12.3 C 20.8 9 21.2 6.4 21.5 4.4"
        fill="none"
        stroke="var(--xlz-mascot-outline)"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
      <circle cx="15.8" cy="22.3" r="1.55" fill="var(--xlz-mascot-face)" />
      <circle cx="24.2" cy="22.3" r="1.55" fill="var(--xlz-mascot-face)" />
      <path
        d="M 17.3 26.4 Q 20 28.8 22.7 26.4"
        fill="none"
        stroke="var(--xlz-mascot-face)"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  )
}

const navLinkClass = ({ isActive }: { isActive: boolean }) =>
  [
    'hidden min-h-11 items-center rounded-button px-3 text-sm font-medium transition-colors duration-200 min-[560px]:inline-flex',
    isActive
      ? 'bg-paper text-ink shadow-paper'
      : 'text-muted hover:bg-paper hover:text-ink',
  ].join(' ')

export function SiteHeader() {
  const location = useLocation()
  const returnState = hasBookhouseIntent(location.state) ? BOOKHOUSE_RETURN_STATE : undefined
  return (
    <header className="border-b border-line">
      <div className="page-shell flex min-h-[4.5rem] items-center justify-between gap-2 py-2.5 sm:gap-3 sm:py-3">
        <Link
          to="/"
          state={returnState}
          aria-label="小荔枝的夏日小屋，回到首页"
          className="flex min-h-11 min-w-0 items-center gap-1.5 rounded-lg text-ink no-underline min-[380px]:gap-2.5 sm:gap-3"
        >
          <BrandMark />
          <span className="font-display text-[0.94rem] leading-tight font-semibold tracking-[0.02em] min-[380px]:text-[1.06rem] sm:text-[1.25rem]">
            小荔枝的夏日小屋
          </span>
        </Link>

        <div className="flex shrink-0 items-center gap-0.5 sm:gap-1.5">
          <nav aria-label="主导航" className="flex items-center gap-0.5 sm:gap-1">
            <NavLink to="/" state={returnState} end className={navLinkClass}>
              小屋
            </NavLink>
            <Link
              to="/#rooms"
              state={returnState}
              className="inline-flex min-h-11 items-center gap-1 rounded-button px-2.5 text-sm font-medium text-muted transition-colors duration-200 hover:bg-paper hover:text-ink sm:px-3"
            >
              <span className="sm:hidden">去处</span>
              <span className="hidden sm:inline">看看去处</span>
              <span aria-hidden="true" className="translate-y-px text-xs">
                ↓
              </span>
            </Link>
          </nav>
          <ThemeMenu />
        </div>
      </div>
    </header>
  )
}
