import { Link } from 'react-router-dom'

export function SiteFooter() {
  return (
    <footer className="mt-auto border-t border-line">
      <div className="page-shell flex flex-col gap-4 py-8 md:flex-row md:items-center md:justify-between md:gap-8 md:py-9">
        <p className="flex max-w-2xl items-start gap-3 text-sm leading-7 text-ink">
          <span
            aria-hidden="true"
            className="mt-2.5 size-2.5 shrink-0 rounded-full bg-honey"
          />
          <span>
            <strong className="font-semibold">这是朋友之间的小屋，</strong>
            请不要填写密码、身份证号等敏感信息。
          </span>
        </p>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted">
          <span className="font-display text-[0.95rem] text-ink">小荔枝的夏日小屋</span>
          <span aria-hidden="true" className="text-line-strong">
            ·
          </span>
          <Link
            to="/quiet"
            className="inline-flex min-h-11 items-center gap-1.5 rounded-md px-1 transition-colors hover:text-ink"
          >
            <span aria-hidden="true" className="size-1.5 rounded-full bg-leaf" />
            想安静一会儿
          </Link>
          <Link
            to="/about"
            className="inline-flex min-h-11 items-center rounded-md px-1 transition-colors hover:text-ink"
          >
            小屋说明与隐私
            <span className="ml-1.5 text-xs">（正在布置）</span>
          </Link>
        </div>
      </div>
    </footer>
  )
}
