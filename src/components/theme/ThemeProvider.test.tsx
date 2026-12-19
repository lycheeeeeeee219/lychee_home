import { fireEvent, render, screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import {
  readThemePreference,
  writeThemePreference,
} from '../../lib/theme'
import { ThemeMenu } from '../layout/ThemeMenu'
import { ThemeProvider } from './ThemeProvider'

function renderThemeMenu() {
  return render(
    <ThemeProvider>
      <ThemeMenu />
    </ThemeProvider>,
  )
}

describe('小屋的光线切换', () => {
  it('手动选夏夜会立即生效、写入本地并在重新打开后记住', () => {
    writeThemePreference('day', window.localStorage)
    const { unmount } = renderThemeMenu()
    const trigger = screen.getByRole('button', { name: /打开小屋的光线设置/ })

    expect(document.documentElement.dataset.theme).toBe('day')
    expect(trigger).toHaveAccessibleName('白天，打开小屋的光线设置（当前为奶油荔枝汽水）')

    trigger.focus()
    fireEvent.click(trigger)
    const dialog = screen.getByRole('dialog', { name: '小屋的光线' })
    expect(within(dialog).getByRole('radio', { name: '白天' })).toBeChecked()

    fireEvent.click(within(dialog).getByRole('radio', { name: '夏夜' }))
    expect(document.documentElement.dataset.theme).toBe('night')
    expect(within(dialog).getByText(/现在由你手动选择，正显示夏夜果园/)).toBeInTheDocument()
    expect(readThemePreference(window.localStorage)).toBe('night')

    fireEvent.click(within(dialog).getByRole('button', { name: '好了' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(trigger).toHaveFocus()

    unmount()
    renderThemeMenu()
    expect(document.documentElement.dataset.theme).toBe('night')
    expect(
      screen.getByRole('button', { name: '夏夜，打开小屋的光线设置（当前为夏夜果园）' }),
    ).toBeInTheDocument()
  })

  it('自动模式在当地 20:00 切到夏夜，手动改回白天或重新跟随时间都生效', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date(2026, 6, 21, 20, 0, 0))
    renderThemeMenu()

    expect(document.documentElement.dataset.theme).toBe('night')
    fireEvent.click(screen.getByRole('button', { name: /打开小屋的光线设置/ }))
    const dialog = screen.getByRole('dialog', { name: '小屋的光线' })
    expect(within(dialog).getByRole('radio', { name: '跟着时间' })).toBeChecked()
    expect(within(dialog).getByText(/现在是自动换灯，正显示夏夜果园/)).toBeInTheDocument()

    fireEvent.click(within(dialog).getByRole('radio', { name: '白天' }))
    expect(document.documentElement.dataset.theme).toBe('day')
    expect(readThemePreference(window.localStorage)).toBe('day')

    fireEvent.click(within(dialog).getByRole('radio', { name: '跟着时间' }))
    expect(document.documentElement.dataset.theme).toBe('night')
    expect(readThemePreference(window.localStorage)).toBe('auto')
  })
})
