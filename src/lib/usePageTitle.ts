import { useEffect } from 'react'

const HOUSE_TITLE = '小荔枝的夏日小屋'

export function usePageTitle(title: string) {
  useEffect(() => {
    const previousTitle = document.title
    document.title = `${title} · ${HOUSE_TITLE}`
    return () => {
      document.title = previousTitle
    }
  }, [title])
}
