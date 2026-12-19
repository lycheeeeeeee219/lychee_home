import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { LycheeMascot } from './LycheeMascot'

describe('LycheeMascot', () => {
  it('是可聚焦的真正按钮，点击以及 Enter / 空格都能触发互动', async () => {
    const user = userEvent.setup()
    const onInteract = vi.fn()
    render(<LycheeMascot onInteract={onInteract} />)

    const mascotButton = screen.getByRole('button', {
      name: '小荔枝，点一下打个招呼',
    })
    expect(mascotButton).toHaveAttribute('type', 'button')

    await user.tab()
    expect(mascotButton).toHaveFocus()
    await user.keyboard('{Enter}')
    await user.keyboard(' ')
    expect(onInteract).toHaveBeenCalledTimes(2)

    await user.click(mascotButton)
    expect(onInteract).toHaveBeenCalledTimes(3)
  })

  it('把表情状态交给原创 SVG，而不是依赖外部图片', () => {
    const { container, rerender } = render(
      <LycheeMascot onInteract={() => undefined} mood="calm" />,
    )

    expect(container.querySelector('svg')).toBeInTheDocument()
    expect(container.querySelector('img')).not.toBeInTheDocument()
    expect(container.querySelector('svg')?.querySelectorAll('path').length).toBeGreaterThan(5)

    rerender(<LycheeMascot onInteract={() => undefined} mood="happy" />)
    expect(
      screen.getByRole('button', { name: '小荔枝，点一下打个招呼' }),
    ).toHaveAttribute('data-mood', 'happy')
  })

  it('不传 onInteract 时是静态角色，不再是可点击按钮', () => {
    render(<LycheeMascot mood="calm" label="小荔枝，安静地陪着你" />)

    const mascot = screen.getByRole('img', { name: '小荔枝，安静地陪着你' })
    expect(mascot).toHaveAttribute('data-mood', 'calm')
    expect(screen.queryByRole('button')).not.toBeInTheDocument()
  })
})
