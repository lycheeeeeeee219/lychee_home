import { useEffect, useState } from 'react'

/** 给时段问候、夜间光线和跨零点日期共用的本地时钟。 */
export function useNow(refreshMs = 30_000): Date {
  const [now, setNow] = useState(() => new Date())

  useEffect(() => {
    const refresh = () => setNow(new Date())
    const timer = window.setInterval(refresh, refreshMs)
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') refresh()
    }

    document.addEventListener('visibilitychange', handleVisibilityChange)
    return () => {
      window.clearInterval(timer)
      document.removeEventListener('visibilitychange', handleVisibilityChange)
    }
  }, [refreshMs])

  return now
}
