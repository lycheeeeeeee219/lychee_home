import { render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { AdminWallPage } from '../admin/AdminWallPage'
import { PostcardsPage } from '../postcards/PostcardsPage'
import { TodayTopicPage } from './TodayTopicPage'
import { WallPage } from './WallPage'

function renderAt(path: string, element: React.ReactNode) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path={path} element={element} />
      </Routes>
    </MemoryRouter>,
  )
}

describe('未配置 Supabase 时的今日话题、留言墙、明信片和审核页', () => {
  it('今日话题诚实等待后端，不显示假回答按钮或会提交的表单', () => {
    renderAt('/topics', <TodayTopicPage />)
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('今日话题')
    expect(screen.getByText('正在布置')).toBeInTheDocument()
    expect(screen.getByText('这间屋子还在等后端配置')).toBeInTheDocument()
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /送去审核/ })).not.toBeInTheDocument()
  })

  it('留言墙与明信片墙没有假内容、假提交或假审核状态', () => {
    const wall = renderAt('/wall', <WallPage />)
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('夸夸与话题留言墙')
    expect(screen.getByText('正在布置')).toBeInTheDocument()
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /送去审核/ })).not.toBeInTheDocument()
    wall.unmount()

    renderAt('/postcards', <PostcardsPage />)
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('明信片墙')
    expect(screen.getByText('正在布置')).toBeInTheDocument()
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument()
    expect(screen.queryByText(/待审核/)).not.toBeInTheDocument()
  })

  it('公开内容审核页也诚实等待后端，不显示假审核队列', () => {
    renderAt('/admin/wall', <AdminWallPage />)
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('公开内容审核')
    expect(screen.getByText('正在布置')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: '通过' })).not.toBeInTheDocument()
  })
})
