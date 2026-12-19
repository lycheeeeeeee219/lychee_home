import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { mascotReplies } from '../../content/mascot'
import { greetingCopy } from '../../content/greetings'
import {
  readVisitorMemory,
  VISITOR_STORAGE_KEY,
  writeVisitorMemory,
} from '../../lib/storage'
import { HomePage } from './HomePage'

function renderHome() {
  return render(
    <MemoryRouter>
      <HomePage />
    </MemoryRouter>,
  )
}

describe('HomePage', () => {
  beforeEach(() => {
    window.localStorage.clear()
  })

  it('首次到访可以不填称呼；保存后标题变化，再次打开仍然记得', async () => {
    const user = userEvent.setup()
    const { unmount } = renderHome()

    const heading = screen.getByRole('heading', { level: 1 })
    expect(heading).toHaveTextContent(/(早安|午安|傍晚好|晚安)/)
    expect(screen.getByRole('textbox', { name: '称呼' })).toBeInTheDocument()

    await user.type(screen.getByRole('textbox', { name: '称呼' }), '  小满  ')
    await user.click(screen.getByRole('button', { name: '记住' }))

    expect(heading).toHaveTextContent('小满，')
    expect(screen.queryByRole('textbox', { name: '称呼' })).not.toBeInTheDocument()
    expect(readVisitorMemory(window.localStorage)).toEqual({
      nickname: '小满',
      nicknameSkipped: false,
    })

    unmount()
    renderHome()

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('小满，')
    expect(screen.getByRole('button', { name: '改个称呼' })).toBeInTheDocument()
    expect(screen.queryByRole('textbox', { name: '称呼' })).not.toBeInTheDocument()
  })

  it('先跳过后刷新仍记得；后来也可以再留称呼', async () => {
    const user = userEvent.setup()
    const { unmount } = renderHome()

    await user.click(screen.getByRole('button', { name: '先跳过' }))
    expect(screen.queryByRole('textbox', { name: '称呼' })).not.toBeInTheDocument()
    expect(screen.getByText(/那就先不称呼你/)).toBeInTheDocument()
    expect(readVisitorMemory(window.localStorage)).toEqual({
      nickname: null,
      nicknameSkipped: true,
    })

    unmount()
    renderHome()

    expect(screen.queryByRole('textbox', { name: '称呼' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: '想留个称呼' })).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: '想留个称呼' }))
    await user.type(screen.getByRole('textbox', { name: '称呼' }), '小满')
    await user.click(screen.getByRole('button', { name: '取消' }))
    expect(screen.queryByRole('textbox', { name: '称呼' })).not.toBeInTheDocument()
    expect(readVisitorMemory(window.localStorage)).toEqual({
      nickname: null,
      nicknameSkipped: true,
    })
  })

  it('空称呼会就近说明，不写入本地记录', async () => {
    const user = userEvent.setup()
    renderHome()

    const input = screen.getByRole('textbox', { name: '称呼' })
    await user.type(input, '   ')
    await user.click(screen.getByRole('button', { name: '记住' }))

    expect(screen.getByRole('alert')).toHaveTextContent('写一个称呼')
    expect(input).toHaveAttribute('aria-invalid', 'true')
    expect(input).toHaveAccessibleDescription(/写一个称呼/)
    expect(window.localStorage.getItem(VISITOR_STORAGE_KEY)).toBeNull()
    expect(readVisitorMemory(window.localStorage)).toEqual({
      nickname: null,
      nicknameSkipped: false,
    })
  })

  it('称呼按纯文本显示，不把输入当作 HTML', () => {
    writeVisitorMemory(
      { nickname: '<b>小满</b>', nicknameSkipped: false },
      window.localStorage,
    )
    const { container } = renderHome()

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('<b>小满</b>')
    expect(container.querySelector('h1 b')).not.toBeInTheDocument()
  })

  it('小荔枝的回应会按顺序更新，点击和键盘都能触发', async () => {
    const user = userEvent.setup()
    renderHome()

    const mascotButton = screen.getByRole('button', {
      name: '小荔枝，点一下打个招呼',
    })
    const liveRegion = screen.getByRole('status')

    await user.click(mascotButton)
    expect(liveRegion).toHaveTextContent(mascotReplies[0].text)
    expect(mascotButton).toHaveAttribute('data-mood', mascotReplies[0].mood)

    mascotButton.focus()
    await user.keyboard('{Enter}')
    expect(liveRegion).toHaveTextContent(mascotReplies[1].text)

    await user.keyboard(' ')
    expect(liveRegion).toHaveTextContent(mascotReplies[2].text)
  })

  it('首页首屏是森林书屋外景，不直接铺开原来的白卡片房间网格', () => {
    const { container } = renderHome()
    const bookhouse = container.querySelector('#rooms')

    expect(bookhouse).toHaveAttribute('data-bookhouse-view', 'exterior')
    expect(screen.getByRole('button', { name: /轻推木门/ })).toBeInTheDocument()
    expect(screen.queryByRole('navigation', { name: '书屋里的五个角落' })).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /^心情签到/ })).not.toBeInTheDocument()
    expect(container.querySelector('.bookhouse-directory')).not.toBeInTheDocument()
  })

  it('按设备本地时间显示对应问候语', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date(2026, 6, 21, 8, 30, 0))
    const { unmount } = renderHome()

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('早安，来坐一会儿吧。')
    expect(screen.getByText(greetingCopy.morning.line)).toBeInTheDocument()

    unmount()
  })
})
