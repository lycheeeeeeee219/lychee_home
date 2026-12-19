import { Link, useLocation } from 'react-router-dom'
import { buttonClassName } from '../ui'

export const BOOKHOUSE_RETURN_STATE = { fromBookhouse: true } as const
const BOOKHOUSE_SESSION_KEY = 'xlz-house:from-bookhouse'

export function markBookhouseEntry(): void {
  try {
    window.sessionStorage.setItem(BOOKHOUSE_SESSION_KEY, '1')
  } catch {
    // 会话存储不可用时仍可依靠 Link state 完成当前这次返回。
  }
}

export function clearBookhouseEntry(): void {
  try {
    window.sessionStorage.removeItem(BOOKHOUSE_SESSION_KEY)
  } catch {
    // 没有可清理的会话状态时也不影响“回到林间”。
  }
}

export function hasBookhouseSession(): boolean {
  try {
    return window.sessionStorage.getItem(BOOKHOUSE_SESSION_KEY) === '1'
  } catch {
    return false
  }
}

export function isBookhouseEntryState(state: unknown): boolean {
  return (
    typeof state === 'object' &&
    state !== null &&
    'fromBookhouse' in state &&
    (state as { fromBookhouse?: unknown }).fromBookhouse === true
  )
}

/** 当前页面是否带着“从书屋室内来”的意图：链接 state 优先，同时由会话级标记穿过子页面。 */
export function hasBookhouseIntent(state?: unknown): boolean {
  return isBookhouseEntryState(state) || hasBookhouseSession()
}

export function useBookhouseHomeTarget() {
  const location = useLocation()
  const fromBookhouse = hasBookhouseIntent(location.state)
  return {
    fromBookhouse,
    to: '/',
    state: fromBookhouse ? BOOKHOUSE_RETURN_STATE : undefined,
    label: fromBookhouse ? '回到书屋' : '回到小屋',
  } as const
}

const DEFAULT_BACK_CLASS =
  'inline-flex min-h-11 items-center gap-1.5 rounded-md pr-2 text-sm text-muted transition-colors hover:text-ink'

/** 功能页顶部统一的“回到书屋 / 回到小屋”链接。 */
export function BookhouseBackLink({ className = DEFAULT_BACK_CLASS }: { className?: string }) {
  const target = useBookhouseHomeTarget()
  return (
    <Link to={target.to} state={target.state} className={className}>
      <span aria-hidden="true">←</span>
      {target.label}
    </Link>
  )
}

/** 成功 / 完成状态里的醒目收尾按钮：不强制跳转，让用户自己回到室内挑下一个。 */
export function ReturnToBookhouseButton({
  className = '',
  variant = 'primary',
}: {
  className?: string
  variant?: 'primary' | 'secondary'
}) {
  const target = useBookhouseHomeTarget()
  return (
    <Link
      to={target.to}
      state={target.state}
      className={buttonClassName({ variant, className })}
    >
      回书屋，挑下一个角落
      <span aria-hidden="true">→</span>
    </Link>
  )
}

/**
 * 所有公开功能页底部统一留一个醒目的收尾按钮；在成功 / 完成状态后不用去页脚找。
 * 首页和管理后台不显示；它只是普通链接，不会强制跳转，也不会在返回时开门。
 */
export function BookhouseContinueBar() {
  const location = useLocation()
  if (location.pathname === '/' || location.pathname.startsWith('/admin')) return null
  return (
    <div className="page-shell pt-2 pb-10 sm:pb-12">
      <div className="mx-auto flex max-w-[68rem] justify-end">
        <ReturnToBookhouseButton className="w-full sm:w-auto" />
      </div>
    </div>
  )
}
