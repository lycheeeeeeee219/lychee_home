import { act, fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { Dialog } from './Dialog'
import { ToastProvider, useToast } from './Toast'

function DialogHarness() {
  const [open, setOpen] = useState(false)

  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>
        打开弹窗
      </button>
      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        title="小屋提示"
        description="这是一段给弹窗的说明。"
        footer={
          <button type="button" onClick={() => setOpen(false)}>
            知道了
          </button>
        }
      >
        <button type="button">内部动作</button>
      </Dialog>
    </>
  )
}

function ToastHarness() {
  const { showToast } = useToast()

  return (
    <button type="button" onClick={() => showToast('称呼已记在这台设备上')}>
      显示提示
    </button>
  )
}

describe('Dialog', () => {
  it('打开后聚焦到弹窗，Tab 留在其中，Esc 关闭并把焦点还给触发器', async () => {
    const user = userEvent.setup()
    render(<DialogHarness />)

    const trigger = screen.getByRole('button', { name: '打开弹窗' })
    await user.click(trigger)

    const dialog = screen.getByRole('dialog', { name: '小屋提示' })
    expect(dialog).toHaveAttribute('aria-modal', 'true')
    expect(dialog).toHaveAccessibleDescription('这是一段给弹窗的说明。')

    const closeButton = screen.getByRole('button', { name: '关闭弹窗' })
    const innerButton = screen.getByRole('button', { name: '内部动作' })
    const footerButton = screen.getByRole('button', { name: '知道了' })
    expect(closeButton).toHaveFocus()

    await user.tab({ shift: true })
    expect(footerButton).toHaveFocus()
    await user.tab()
    expect(closeButton).toHaveFocus()
    await user.tab()
    expect(innerButton).toHaveFocus()

    await user.keyboard('{Escape}')
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(trigger).toHaveFocus()
  })

  it('点击遮罩可请求关闭，但不会因为点击弹窗内部误关闭', async () => {
    const user = userEvent.setup()
    const onClose = vi.fn()
    render(
      <Dialog open onClose={onClose} title="测试弹窗">
        <p>弹窗内容</p>
      </Dialog>,
    )

    await user.click(screen.getByText('弹窗内容'))
    expect(onClose).not.toHaveBeenCalled()

    await user.click(document.querySelector('.bg-overlay') as HTMLElement)
    expect(onClose).toHaveBeenCalledTimes(1)
  })
})

describe('Toast', () => {
  it('用状态区域播报轻提示，并在约 4 秒后自动收起', () => {
    vi.useFakeTimers()
    render(
      <ToastProvider>
        <ToastHarness />
      </ToastProvider>,
    )

    fireEvent.click(screen.getByRole('button', { name: '显示提示' }))
    expect(screen.getByRole('status')).toHaveTextContent('称呼已记在这台设备上')

    act(() => {
      vi.advanceTimersByTime(3999)
    })
    expect(screen.getByRole('status')).toBeInTheDocument()

    act(() => {
      vi.advanceTimersByTime(1)
    })
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })

  it('同一时间最多保留两条，最近的提示会留下', () => {
    render(
      <ToastProvider>
        <ToastHarness />
      </ToastProvider>,
    )

    const trigger = screen.getByRole('button', { name: '显示提示' })
    fireEvent.click(trigger)
    fireEvent.click(trigger)
    fireEvent.click(trigger)

    expect(screen.getAllByRole('status')).toHaveLength(2)
  })
})
