import { Link } from 'react-router-dom'
import { buttonClassName } from '../components/ui'
import { useBookhouseHomeTarget } from '../components/layout/BookhouseBackLink'
import type { PlaceholderPage, RoomTone } from '../content/placeholders'

const toneClass: Record<RoomTone, string> = {
  lychee: 'bg-lychee-soft text-lychee-deep',
  leaf: 'bg-leaf-soft text-leaf',
  honey: 'bg-honey-soft text-on-honey-soft',
}

export function ComingSoonPage({ page }: { page: PlaceholderPage }) {
  const homeTarget = useBookhouseHomeTarget()
  return (
    <section className="page-shell flex min-h-[60vh] items-center py-14 sm:py-20 lg:py-24">
      <div className="mx-auto w-full max-w-2xl rounded-card border border-line bg-paper p-7 text-center shadow-paper sm:p-12">
        <span
          aria-hidden="true"
          className={`mx-auto inline-flex size-16 items-center justify-center rounded-[22px] font-display text-3xl font-semibold leading-none ${toneClass[page.tone]}`}
        >
          {page.glyph}
        </span>

        <p className="mt-5 inline-flex items-center gap-2 rounded-tag bg-honey-soft px-3 py-1 text-xs leading-5 font-medium text-on-honey-soft">
          <span aria-hidden="true" className="size-1.5 rounded-full bg-current" />
          正在布置
        </p>

        <h1 className="mt-4 font-display text-[2rem] leading-tight font-semibold break-words text-ink sm:text-[2.25rem]">
          {page.title}
        </h1>
        <p className="mx-auto mt-4 max-w-lg text-[1.02rem] leading-8 text-muted">{page.blurb}</p>
        <p className="mx-auto mt-3 max-w-lg text-sm leading-7 text-muted">
          这间屋子还没有可以使用的功能，等准备好了再正式开门。
        </p>

        <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
          <Link to={homeTarget.to} state={homeTarget.state} className={buttonClassName({ variant: 'primary' })}>
            {homeTarget.fromBookhouse ? '回到书屋' : '回到小屋'}
          </Link>
          <Link to="/#rooms" state={homeTarget.state} className={buttonClassName({ variant: 'secondary' })}>
            看看别的房间
          </Link>
        </div>
      </div>
    </section>
  )
}
