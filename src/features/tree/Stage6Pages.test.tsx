import { render, screen } from '@testing-library/react'
import { MemoryRouter, Route, Routes } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { AdminCapsulesPage, AdminTreePage } from '../admin/AdminStage6Pages'
import { CapsuleDetailPage, MyCapsulesPage, NewCapsulePage } from '../capsules/CapsulesPages'
import { TreePage } from './TreePage'

function renderAt(path: string, element: React.ReactNode) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path={path} element={element} />
      </Routes>
    </MemoryRouter>,
  )
}

describe('未配置 Supabase 时的阶段 6 页面', () => {
  it('共同荔枝树和糖罐都诚实等待后端，不出现假愿望、假信或假提交', () => {
    const tree = renderAt('/tree', <TreePage />)
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('共同荔枝树')
    expect(screen.getByText('正在布置')).toBeInTheDocument()
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /挂上我的小荔枝/ })).not.toBeInTheDocument()
    tree.unmount()

    const my = renderAt('/capsules', <MyCapsulesPage />)
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('我的时空糖罐')
    expect(screen.queryByText(/封存中/)).not.toBeInTheDocument()
    my.unmount()

    renderAt('/capsules/new', <NewCapsulePage />)
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('写一封给未来的信')
    expect(screen.queryByRole('textbox')).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /封存进时空糖罐/ })).not.toBeInTheDocument()
  })

  it('糖罐详情、树管理和糖罐后台都不显示假数据或偷看入口', () => {
    const detail = renderAt('/capsules/example-id', <CapsuleDetailPage />)
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('糖罐里的信')
    expect(screen.queryByText(/解锁时间：/)).not.toBeInTheDocument()
    detail.unmount()

    const adminTree = renderAt('/admin/tree', <AdminTreePage />)
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('共同荔枝树管理')
    expect(screen.getByText('正在布置')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: '删除' })).not.toBeInTheDocument()
    adminTree.unmount()

    renderAt('/admin/capsules', <AdminCapsulesPage />)
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('已解锁的小荔枝糖罐')
    expect(screen.getByText('正在布置')).toBeInTheDocument()
    expect(screen.queryByText(/偷看/)).not.toBeInTheDocument()
  })
})
