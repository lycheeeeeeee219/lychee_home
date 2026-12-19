import { Link } from 'react-router-dom'
import { buttonClassName } from '../components/ui'
import { useBookhouseHomeTarget } from '../components/layout/BookhouseBackLink'

export function NotFoundPage() {
  const homeTarget = useBookhouseHomeTarget()
  return (
    <section className="page-shell flex min-h-[60vh] flex-col items-center justify-center py-16 text-center sm:py-24">
      <p className="text-sm leading-6 font-medium tracking-[0.12em] text-leaf">404 · 走岔了</p>
      <h1 className="mt-3 max-w-2xl font-display text-3xl leading-tight font-semibold text-ink sm:text-[2.25rem]">
        这条小路没有通向任何房间。
      </h1>
      <p className="mt-4 max-w-md text-[0.98rem] leading-8 text-muted">
        可能是链接旧了，也可能是这里还没布置好。先回小屋坐一会儿吧。
      </p>
      <Link
        to={homeTarget.to}
        state={homeTarget.state}
        className={buttonClassName({ variant: 'primary', className: 'mt-8' })}
      >
        {homeTarget.fromBookhouse ? '回到书屋' : '回到小屋'}
      </Link>
    </section>
  )
}
