import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { Link, MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { afterEach, describe, expect, it } from 'vitest'
import {
  BookhouseBackLink,
  BookhouseContinueBar,
  hasBookhouseSession,
} from '../../components/layout/BookhouseBackLink'
import { BookhouseExperience, type BookhouseExperienceProps } from './BookhouseExperience'

const props: BookhouseExperienceProps = {
  titleLead: '晚安，',
  greetingLine: '不用急着睡，也不用急着说什么。',
}
const backClass =
  'inline-flex min-h-11 items-center gap-1.5 rounded-md pr-2 text-sm text-muted transition-colors hover:text-ink'

function LocationProbe() {
  const location = useLocation()
  const fromState =
    typeof location.state === 'object' &&
    location.state !== null &&
    (location.state as { fromBookhouse?: unknown }).fromBookhouse === true
      ? '1'
      : '0'
  return <output data-testid="location-probe">{`${location.pathname}|${fromState}`}</output>
}

function FeaturePage({ name }: { name: string }) {
  return (
    <main>
      <h1>{name}</h1>
      <Link to="/letters/new">写信</Link>
      <BookhouseBackLink className={backClass} />
      <BookhouseContinueBar />
    </main>
  )
}

function renderHouse(initialEntries: Parameters<typeof MemoryRouter>[0]['initialEntries']) {
  return render(
    <MemoryRouter initialEntries={initialEntries}>
      <Routes>
        <Route path="/" element={<BookhouseExperience {...props} />} />
        <Route path="/mood" element={<FeaturePage name="心情签到页" />} />
        <Route path="/letters/new" element={<FeaturePage name="写信页" />} />
      </Routes>
      <LocationProbe />
    </MemoryRouter>,
  )
}

afterEach(() => {
  window.sessionStorage.clear()
})

describe('从书屋进入功能后的返回上下文', () => {
  it('室内进入功能页后回到书屋直接显示室内、没有门，并且可以马上点下一个入口', async () => {
    const { container } = renderHouse([{ pathname: '/', state: { fromBookhouse: true } }])
    expect(container.querySelector('#rooms')).toHaveAttribute('data-bookhouse-view', 'interior')
    await waitFor(() =>
      expect(document.activeElement?.classList.contains('bookhouse-hotspot')).toBe(true),
    )
    const moodHotspot = screen
      .getAllByRole('link')
      .find((link) => link.getAttribute('href') === '/mood')
    fireEvent.click(moodHotspot!)
    expect(screen.getByTestId('location-probe')).toHaveTextContent('/mood|1')
    expect(hasBookhouseSession()).toBe(true)
    expect(screen.getByRole('link', { name: '回到书屋' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /回书屋，挑下一个角落/ })).toBeInTheDocument()

    fireEvent.click(screen.getByRole('link', { name: '回到书屋' }))
    await waitFor(() =>
      expect(container.querySelector('#rooms')).toHaveAttribute('data-bookhouse-view', 'interior'),
    )
    expect(screen.queryByRole('button', { name: /轻推木门/ })).not.toBeInTheDocument()
    await waitFor(() =>
      expect(document.activeElement?.classList.contains('bookhouse-hotspot')).toBe(true),
    )

    const secondHotspot = screen
      .getAllByRole('link')
      .find((link) => link.getAttribute('href') === '/mood')
    fireEvent.click(secondHotspot!)
    expect(screen.getByTestId('location-probe')).toHaveTextContent('/mood|1')
  })

  it('二级页面间的普通链接仍保留会话意图，二级页面的“回到书屋”也直接回室内', async () => {
    const { container } = renderHouse([{ pathname: '/', state: { fromBookhouse: true } }])
    const moodHotspot = screen
      .getAllByRole('link')
      .find((link) => link.getAttribute('href') === '/mood')
    fireEvent.click(moodHotspot!)
    fireEvent.click(screen.getByRole('link', { name: '写信' }))
    expect(screen.getByTestId('location-probe')).toHaveTextContent('/letters/new|0')
    expect(hasBookhouseSession()).toBe(true)
    expect(screen.getByRole('link', { name: '回到书屋' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('link', { name: '回到书屋' }))
    await waitFor(() =>
      expect(container.querySelector('#rooms')).toHaveAttribute('data-bookhouse-view', 'interior'),
    )
    expect(screen.queryByRole('button', { name: /轻推木门/ })).not.toBeInTheDocument()
  })

  it('直接打开功能页没有任何书屋意图时，返回仍是外景和木门', () => {
    sessionStorage.clear()
    renderHouse(['/mood'])
    expect(screen.getByRole('link', { name: '回到小屋' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('link', { name: '回到小屋' }))
    expect(screen.getByTestId('location-probe')).toHaveTextContent('/|0')
    expect(screen.getByRole('button', { name: /轻推木门/ })).toBeInTheDocument()
  })

  it('从林间退出会清掉会话意图；之后从功能页直接返回也只能到外景', () => {
    const { container } = renderHouse([{ pathname: '/', state: { fromBookhouse: true } }])
    fireEvent.click(screen.getByRole('button', { name: /回到林间/ }))
    expect(container.querySelector('#rooms')).toHaveAttribute('data-bookhouse-view', 'exterior')
    expect(hasBookhouseSession()).toBe(false)
    expect(screen.getByRole('button', { name: /轻推木门/ })).toBeInTheDocument()
  })
})
