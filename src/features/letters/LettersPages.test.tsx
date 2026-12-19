import { render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { AdminHomePage, AdminInboxPage, AdminLoginPage } from '../admin/AdminPages'
import { LetterDetailPage } from './LetterDetailPage'
import { LettersPage } from './LettersPage'
import { NewLetterPage } from './NewLetterPage'

function renderAt(path: string, element: React.ReactNode) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path={path} element={element} />
      </Routes>
    </MemoryRouter>,
  )
}

describe('未配置 Supabase 时的信箱与后台', () => {
  it('信箱明确说明正在布置，不显示假信、不出现会提交的表单', () => {
    renderAt('/letters', <LettersPage />)
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('小荔枝信箱')
    expect(screen.getByText('正在布置')).toBeInTheDocument()
    expect(screen.getByText('这间屋子还在等后端配置')).toBeInTheDocument()
    expect(screen.getByText('SETUP.md')).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: '写一封信' })).not.toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: /这里有一封信/ })).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: '回到小屋' })).toHaveAttribute('href', '/')
  })

  it('写信页和信件详情页没有假提交按钮、没有裂图或假回信', () => {
    const newLetter = renderAt('/letters/new', <NewLetterPage />)
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('写一封信')
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /寄出这封信/ })).not.toBeInTheDocument()
    newLetter.unmount()

    renderAt('/letters/example-id', <LetterDetailPage />)
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('一封信')
    expect(screen.queryByText(/回信/)).not.toBeInTheDocument()
    expect(screen.getByText('正在布置')).toBeInTheDocument()
  })

  it('主人登录、后台总览和收件箱都诚实地等待后端，不暴露假数据或假登录表单', () => {
    const login = renderAt('/admin/login', <AdminLoginPage />)
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('主人登录')
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument()
    login.unmount()

    const home = renderAt('/admin', <AdminHomePage />)
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('主人后台')
    expect(screen.getByText('正在布置')).toBeInTheDocument()
    home.unmount()

    renderAt('/admin/inbox', <AdminInboxPage />)
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('信箱与小心意')
    expect(screen.getByText('正在布置')).toBeInTheDocument()
    expect(screen.queryByText(/这封信/)).not.toBeInTheDocument()
  })
})
