import { Link } from 'react-router-dom'
import type { ReactNode } from 'react'
import { buttonClassName } from '../../components/ui'

function Section({
  title,
  children,
}: {
  title: string
  children: ReactNode
}) {
  return (
    <section className="rounded-card border border-line bg-paper p-5 shadow-paper sm:p-7">
      <h2 className="font-display text-xl leading-snug font-semibold text-ink sm:text-2xl">
        {title}
      </h2>
      <div className="mt-3 space-y-3 text-[0.98rem] leading-8 text-muted">{children}</div>
    </section>
  )
}

export function AboutPage() {
  return (
    <article className="page-shell max-w-3xl py-10 sm:py-14">
      <header>
        <p className="text-sm leading-6 font-medium tracking-[0.12em] text-leaf">关于这间小屋</p>
        <h1 className="mt-2 font-display text-3xl leading-tight font-semibold text-ink sm:text-[2.25rem]">
          小屋说明与隐私
        </h1>
        <p className="mt-4 max-w-2xl text-[1.02rem] leading-8 text-muted">
          用朋友能读懂的话，说明这间小屋会留下什么、不会留下什么，以及你可以怎么删掉它。
        </p>
      </header>

      <div className="mt-8 grid gap-5">
        <Section title="你留下的东西">
          <p>
            第一次写信、留言、挂果子或写糖罐时，Supabase
            会为这个浏览器创建一个随机匿名身份——<strong className="font-semibold text-ink">不需要邮箱或手机号</strong>。换设备或清理站点数据后，这个匿名身份就无法找回。
          </p>
          <p>
            信箱里的昵称、正文、心情标签与回信只有你和主人能看到；待审核、被驳回或已隐藏的公开内容只对你和主人可见，通过审核后其他来到小屋的人也能看到。共同荔枝树会公开愿望、昵称和固定位置；隐藏或删除的愿望不再公开。时空糖罐给未来的自己永远不对主人开放，给小荔枝的糖罐要到了解锁时间才由主人通过受控函数读到。
          </p>
        </Section>

        <Section title="只留在你的浏览器里">
          <p>
            门廊称呼、每天的心情签到、光线偏好、盲盒一轮进度、游戏角的本机最好成绩和上次速度档位，只存在这台设备的
            localStorage。它们不会自动上传，也不会被公开内容覆盖。
          </p>
          <p>
            小游戏只有你主动点击“把本机最好成绩放上小屋榜”并确认公开昵称后才会提交；提交后公开显示昵称、成绩和大致时间，不会显示
            Supabase user id、邮箱、手机号或设备标识。接荔枝五档速度分别排名，不混在一起。清除站点数据或换浏览器后会得到新的匿名身份，原身份的小屋榜成绩就无法找回或撤回。
          </p>
        </Section>

        <Section title="小荔枝能看到什么">
          <p>
            主人的邮箱只用于后台登录与白名单校验，不会出现在公开墙上。主人可以查看信件、回信、抱抱、待审核内容、树上所有愿望，以及已解锁且写给小荔枝的糖罐。
          </p>
          <p>
            主人不能读未解锁的糖罐或写给未来的自己的糖罐，也不能把匿名朋友当成实名用户——朋友本来就没有填写邮箱或手机号。管理员隐藏或删除内容时，数据库会记录操作账号与时间，只用于管理与权限。
          </p>
        </Section>

        <Section title="怎样删除内容">
          <ul className="list-disc space-y-2 pl-5">
            <li>自己的信、树上的果子和糖罐，可以在页面上的删除 / 取下按钮里处理。</li>
            <li>公开留言、话题回答、明信片或已分享的糖罐没有自助删除按钮时，请让主人在后台隐藏或删除。</li>
            <li>本机数据可在浏览器站点设置里清除；清除后匿名身份不可恢复。</li>
            <li>管理员删除是永久性的，不能从页面恢复；被隐藏的内容不再公开。</li>
          </ul>
          <p>
            需要更正或删除公开内容时，可以请主人在后台处理；私密信件和糖罐请在原浏览器里处理。本站不提供通用聊天、自动提醒或邮件通知。
          </p>
        </Section>

        <Section title="数据放在哪里、留多久">
          <p>
            数据存在 Supabase（Postgres）项目里，网页由 Vercel 提供；它们是第三方云服务。数据会保留到作者或主人删除，或按主人的手动备份
            / 清理策略处理。没有自动到期删除，也没有承诺自动备份。
          </p>
          <p>
            免费项目有数据库、Auth 用户数、Storage 与带宽额度；长期不活跃可能被暂停，超过额度可能受限或计费。正式使用前请在
            Supabase 控制台核对当期额度与计费设置。小屋不接广告、第三方统计、定位或通讯录；请不要在任何输入框填写密码、身份证号等敏感信息。
          </p>
        </Section>

        <Section title="这只是朋友之间的小屋">
          <p>
            小屋不会自动发邮件或短信提醒，也不保证云服务永久在线。发现不合适的内容时，主人可以在后台立即隐藏或删除。本站规则不是法律条款，具体实现与数据库约束以项目内的
            DEPLOY.md、PRIVACY.md、BACKUP.md 与迁移文件为准。
          </p>
        </Section>
      </div>

      <div className="mt-8 flex flex-wrap gap-3">
        <Link to="/" className={buttonClassName({ variant: 'primary' })}>
          回到小屋
        </Link>
        <Link to="/quiet" className={buttonClassName({ variant: 'secondary' })}>
          想安静一会儿
        </Link>
      </div>
    </article>
  )
}
