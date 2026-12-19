import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { QuietPage } from './QuietPage'

function renderQuietPage() {
  return render(
    <MemoryRouter>
      <QuietPage />
    </MemoryRouter>,
  )
}

describe('QuietPage', () => {
  it('领一个抱抱或小荔枝时诚实说只是先装进口袋，不假称已经送出', () => {
    const { container } = renderQuietPage()

    expect(
      screen.getByRole('heading', { level: 1, name: '不想说话，也没关系。' }),
    ).toBeInTheDocument()
    expect(container.querySelectorAll('.quiet-token')).toHaveLength(0)

    fireEvent.click(screen.getByRole('button', { name: '领一个抱抱' }))
    const status = screen.getByRole('status')
    expect(status).toHaveTextContent('先装进你的口袋')
    expect(status).toHaveTextContent('还没有发给小荔枝')
    expect(status).not.toHaveTextContent('已经发给小荔枝')
    expect(container.querySelectorAll('.quiet-token')).toHaveLength(1)

    fireEvent.click(screen.getByRole('button', { name: '给自己一颗小荔枝' }))
    expect(status).toHaveTextContent('先放进你的口袋')
    expect(status).toHaveTextContent('还没有送到小荔枝那里')
    expect(container.querySelectorAll('.quiet-token')).toHaveLength(2)
    expect(
      screen.getByText(/此刻，抱抱和小荔枝都只留在这台设备上，没有发给小荔枝。/),
    ).toBeInTheDocument()
  })

  it('呼吸动效可以手动暂停再打开', () => {
    const { container } = renderQuietPage()
    const orb = container.querySelector('.quiet-breath')

    expect(orb).toHaveClass('quiet-breath--active')
    fireEvent.click(screen.getByRole('button', { name: '暂停呼吸动效' }))
    expect(orb).not.toHaveClass('quiet-breath--active')
    expect(screen.getByRole('button', { name: '打开呼吸动效' })).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: '打开呼吸动效' }))
    expect(orb).toHaveClass('quiet-breath--active')
    expect(screen.getByRole('button', { name: '暂停呼吸动效' })).toBeInTheDocument()
  })
})
