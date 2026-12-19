import { useEffect } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import { SiteFooter } from './SiteFooter'
import { SiteHeader } from './SiteHeader'
import { BookhouseContinueBar } from './BookhouseBackLink'

function RouteScrollManager() {
  const location = useLocation()

  useEffect(() => {
    const targetId = location.hash.slice(1)
    if (targetId) {
      const frame = window.requestAnimationFrame(() => {
        document.getElementById(targetId)?.scrollIntoView?.({ block: 'start' })
      })
      return () => window.cancelAnimationFrame(frame)
    }

    window.scrollTo(0, 0)
  }, [location.hash, location.pathname])

  return null
}

export function AppShell() {
  return (
    <div className="flex min-h-dvh flex-col">
      <a href="#main-content" className="skip-link">
        跳到主要内容
      </a>
      <RouteScrollManager />
      <SiteHeader />
      <main id="main-content" tabIndex={-1} className="flex-1 focus:outline-none">
        <Outlet />
        <BookhouseContinueBar />
      </main>
      <SiteFooter />
    </div>
  )
}
