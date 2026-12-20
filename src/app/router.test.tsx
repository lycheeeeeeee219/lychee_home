import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { ThemeProvider } from '../components/theme/ThemeProvider'
import { placeholderPages } from '../content/placeholders'
import { AppRoutes } from './router'

function renderAt(path: string) {
  return render(
    <ThemeProvider>
      <MemoryRouter initialEntries={[path]}>
        <AppRoutes />
      </MemoryRouter>
    </ThemeProvider>,
  )
}

describe('小屋路由', () => {
  it('每个占位页都能直接打开，明确说明正在布置，并提供回首页的有效链接', () => {
    for (const page of placeholderPages) {
      const { unmount } = renderAt(page.path)

      expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(page.title)
      expect(screen.getByText('正在布置')).toBeInTheDocument()
      expect(screen.getByRole('link', { name: '回到小屋' })).toHaveAttribute('href', '/')
      expect(screen.getByRole('link', { name: '看看别的房间' })).toHaveAttribute(
        'href',
        '/#rooms',
      )

      unmount()
    }
  })

  it('首页包含页脚隐私提醒和可访问的导览入口', () => {
    renderAt('/')

    expect(screen.getByRole('heading', { level: 1 })).toBeInTheDocument()
    expect(screen.getByText(/请不要填写密码、身份证号等敏感信息/)).toBeInTheDocument()
    expect(screen.getByRole('navigation', { name: '主导航' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: '跳到主要内容' })).toHaveAttribute(
      'href',
      '#main-content',
    )
    expect(screen.getByRole('link', { name: '小屋说明与隐私' })).toHaveAttribute('href', '/about')
  })

  it('阶段 8 的 /about 是真实的小屋说明与隐私页，不再显示正在布置', async () => {
    renderAt('/about')
    expect(
      await screen.findByRole('heading', { level: 1, name: '小屋说明与隐私' }),
    ).toBeInTheDocument()
    expect(screen.getByText(/不需要邮箱或手机号/)).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 2, name: '怎样删除内容' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 2, name: '只留在你的浏览器里' })).toBeInTheDocument()
    expect(screen.queryByText('正在布置')).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: '回到小屋' })).toHaveAttribute('href', '/')
  })

  it('未知地址显示 404 说明并可以回首页', () => {
    renderAt('/no-such-room')

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
      '这条小路没有通向任何房间。',
    )
    expect(screen.getByRole('link', { name: '回到小屋' })).toHaveAttribute('href', '/')
  })

  it('仍在的三个角落已从占位页换成真实页面', async () => {
    const cases = [
      ['/mood', '今天，心里是什么天气？'],
      ['/quiet', '不想说话，也没关系。'],
      ['/box', '小荔枝的口袋，今天摸到什么？'],
    ] as const

    for (const [path, heading] of cases) {
      const { unmount } = renderAt(path)
      expect(await screen.findByRole('heading', { level: 1, name: heading })).toBeInTheDocument()
      expect(screen.queryByText('这间屋子还没有可以使用的功能，等准备好了再正式开门。')).not.toBeInTheDocument()
      unmount()
    }
  })

  it('已下线的轻聊天 / 默契测验旧地址不再展示旧功能，而是 404 并可回书屋', () => {
    for (const path of ['/chat', '/quiz']) {
      const { unmount } = renderAt(path)
      expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
        '这条小路没有通向任何房间。',
      )
      expect(screen.queryByText('聊两句，不用想太多。')).not.toBeInTheDocument()
      expect(screen.queryByText('来猜猜小荔枝的小习惯。')).not.toBeInTheDocument()
      expect(screen.getByRole('link', { name: '回到小屋' })).toHaveAttribute('href', '/')
      unmount()
    }
  })
})
