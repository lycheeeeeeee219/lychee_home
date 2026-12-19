import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { afterEach, vi } from 'vitest'

Object.defineProperty(window, 'scrollTo', {
  value: vi.fn(),
  writable: true,
})

Object.defineProperty(Element.prototype, 'scrollIntoView', {
  value: vi.fn(),
  writable: true,
})

afterEach(() => {
  cleanup()
  window.localStorage.clear()
  window.sessionStorage.clear()
  document.documentElement.dataset.theme = 'day'
  document.title = '小荔枝的夏日小屋'
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', '#FFF8EC')
  vi.unstubAllGlobals()
  vi.useRealTimers()
  vi.restoreAllMocks()
})
