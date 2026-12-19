import { Link } from 'react-router-dom'
import { buttonClassName } from '../ui'
import { BookhouseBackLink, useBookhouseHomeTarget } from '../layout/BookhouseBackLink'

interface BackendUnavailableProps {
  eyebrow: string
  title: string
  description: string
}

/**
 * 没有 Supabase 配置时的统一诚实页面：不白屏、不发假请求、不把未完成说成已发送。
 * 复用它展示页面标题和“正在布置”状态，让书屋导览仍指向真实路由。
 */
export function BackendUnavailable({
  eyebrow,
  title,
  description,
}: BackendUnavailableProps) {
  const homeTarget = useBookhouseHomeTarget()
  return (
    <div className="page-shell pt-5 pb-16 sm:pt-7 sm:pb-20 lg:pt-8 lg:pb-24">
      <div className="mx-auto max-w-2xl">
        <BookhouseBackLink />

        <header className="mt-3 sm:mt-4">
          <p className="text-sm leading-6 font-medium text-leaf">{eyebrow}</p>
          <h1 className="mt-2 text-balance font-display text-[clamp(1.8rem,7.2vw,2.9rem)] leading-[1.2] font-semibold tracking-[0.01em] text-ink">
            {title}
          </h1>
          <p className="mt-4 text-[1.02rem] leading-8 text-muted">{description}</p>
        </header>

        <section
          aria-label="后端配置说明"
          className="mt-7 rounded-card border border-line bg-paper p-5 shadow-paper sm:p-8"
        >
          <p className="inline-flex items-center gap-2 rounded-tag bg-honey-soft px-3 py-1 text-xs leading-5 font-medium text-on-honey-soft">
            <span aria-hidden="true" className="size-1.5 rounded-full bg-current" />
            正在布置
          </p>
          <h2 className="mt-3 font-display text-2xl leading-snug font-semibold text-ink">
            这间屋子还在等后端配置
          </h2>
          <p className="mt-2 text-sm leading-7 text-muted">
            前端页面已经准备好，但真正的保存、登录和权限需要 Supabase。请让小屋主人按
            <span className="mx-1 font-medium text-ink">SETUP.md</span>
            配好两个公开环境变量并执行迁移，再重启预览。
          </p>
          <p className="mt-2 text-sm leading-7 text-ink">
            当前不会发送、保存或假装成功；你的输入也不会被带到服务器。
          </p>

          <div className="mt-5 flex flex-col gap-2.5 sm:flex-row">
            <Link to="/#rooms" state={homeTarget.state} className={buttonClassName({ variant: 'secondary' })}>
              看看别的房间
            </Link>
          </div>
        </section>
      </div>
    </div>
  )
}
