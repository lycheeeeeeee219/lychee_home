import { act, fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter, useLocation } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { isRoomOpen, roomGroups } from '../../content/placeholders'
import {
  BookhouseExperience,
  type BookhouseExperienceProps,
} from './BookhouseExperience'
import { bookhouseCornerPaths, bookhouseCorners } from './bookhouseRooms'

const props: BookhouseExperienceProps = {
  titleLead: '晚安，',
  greetingLine: '不用急着睡，也不用急着说什么。',
}

const allRooms = roomGroups.flatMap((group) => group.rooms)
const pendingRooms = allRooms.filter(
  (room) => !bookhouseCornerPaths.includes(room.path) && !isRoomOpen(room.path),
)

function renderBookhouse(initialState?: unknown) {
  const initialEntries = initialState
    ? [{ pathname: '/', state: initialState }]
    : ['/']

  return render(
    <MemoryRouter initialEntries={initialEntries}>
      <BookhouseExperience {...props} />
    </MemoryRouter>,
  )
}

function stubMatchMedia(desktop: boolean, reducedMotion: boolean) {
  const media = vi.fn((query: string) => ({
    matches: query === '(min-width: 1024px)' ? desktop : reducedMotion,
    media: query,
    onchange: null,
    addListener: vi.fn(),
    removeListener: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    dispatchEvent: vi.fn(),
  }))
  vi.stubGlobal('matchMedia', media)
  Object.defineProperty(window, 'matchMedia', {
    value: media,
    writable: true,
    configurable: true,
  })
}

afterEach(() => {
  Reflect.deleteProperty(window, 'matchMedia')
  window.sessionStorage.clear()
})

describe('森林里的荔枝书屋', () => {
  it('首屏是外景；点击轻推木门后会经过暖光与镜头推进，再进入室内五个角落', () => {
    vi.useFakeTimers()
    const { container } = renderBookhouse()
    const section = container.querySelector('#rooms')
    const door = screen.getByRole('button', { name: /轻推木门/ })

    expect(section).toHaveAttribute('data-bookhouse-view', 'exterior')
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('晚安，来坐一会儿吧。')
    expect(screen.queryByRole('navigation', { name: '书屋里的五个角落' })).not.toBeInTheDocument()

    fireEvent.click(door)
    expect(door).toBeDisabled()
    expect(door).toHaveTextContent('门正在打开')
    expect(container.querySelector('.bookhouse-opening-veil')).toBeInTheDocument()

    act(() => {
      vi.advanceTimersByTime(760)
    })

    expect(section).toHaveAttribute('data-bookhouse-view', 'interior')
    expect(
      screen.getByRole('heading', { level: 1, name: '森林里的荔枝书屋' }),
    ).toHaveFocus()
    const hotspots = within(
      screen.getByRole('navigation', { name: '书屋里的五个角落' }),
    ).getAllByRole('link')
    expect(hotspots).toHaveLength(5)
    expect(new Set(hotspots.map((link) => link.getAttribute('href')))).toEqual(
      new Set(bookhouseCorners.map((corner) => corner.path)),
    )
    expect(container.querySelector('.bookhouse-interior-curtain')).toBeInTheDocument()

    act(() => {
      vi.advanceTimersByTime(800)
    })
    expect(container.querySelector('.bookhouse-interior-curtain')).not.toBeInTheDocument()
  })

  it('五个角落分别标明真实状态；其余 8 个仍在布置的入口从场景里的纸签打开，不丢原路由', () => {
    vi.useFakeTimers()
    renderBookhouse()
    fireEvent.click(screen.getByRole('button', { name: /轻推木门/ }))
    act(() => {
      vi.advanceTimersByTime(800)
    })

    const hotspots = within(
      screen.getByRole('navigation', { name: '书屋里的五个角落' }),
    ).getAllByRole('link')
    for (const corner of bookhouseCorners) {
      const room = allRooms.find((candidate) => candidate.path === corner.path)
      expect(room).toBeDefined()
      if (!room) continue
      const status = isRoomOpen(room.path) ? '可以进去' : '正在布置'
      expect(
        screen.getByRole('link', { name: new RegExp(`^${room.title}.*${status}`) }),
      ).toHaveAttribute('href', room.path)
    }
    expect(hotspots.map((link) => link.getAttribute('style'))).toEqual(
      bookhouseCorners.map((corner) =>
        expect.stringContaining(`left: ${corner.left}%`),
      ),
    )
    expect(screen.getByRole('link', { name: /^心情签到.*可以进去/ })).toHaveClass(
      'bookhouse-hotspot--mood',
    )
    expect(screen.getByRole('link', { name: /^默契测验.*可以进去/ })).toHaveClass(
      'bookhouse-hotspot--quiz',
    )
    expect(screen.getByRole('link', { name: /^随机盲盒.*可以进去/ })).toHaveClass(
      'bookhouse-hotspot--box',
    )

    fireEvent.click(screen.getByRole('button', { name: /还有 8 间正在布置/ }))
    const dialog = screen.getByRole('dialog', { name: '书屋还在添置的房间' })
    const pendingLinks = within(dialog).getAllByRole('link')
    expect(pendingLinks).toHaveLength(8)
    expect(new Set(pendingLinks.map((link) => link.getAttribute('href')))).toEqual(
      new Set(pendingRooms.map((room) => room.path)),
    )
    for (const link of pendingLinks) {
      expect(link).toHaveTextContent('正在布置')
    }

    const allPaths = screen
      .getAllByRole('link')
      .map((link) => link.getAttribute('href'))
      .filter((href): href is string => allRooms.some((room) => room.path === href))
    expect([...new Set(allPaths)].sort()).toEqual(allRooms.map((room) => room.path).sort())
  })

  it('减少动效时点门直接到室内；回到林间会切回外景并把焦点还给木门按钮', () => {
    stubMatchMedia(true, true)
    const { container } = renderBookhouse()
    fireEvent.click(screen.getByRole('button', { name: /轻推木门/ }))

    expect(container.querySelector('#rooms')).toHaveAttribute(
      'data-bookhouse-view',
      'interior',
    )
    expect(container.querySelector('.bookhouse-opening-veil')).not.toBeInTheDocument()
    expect(
      screen.getByRole('heading', { level: 1, name: '森林里的荔枝书屋' }),
    ).toHaveFocus()

    fireEvent.click(screen.getByRole('button', { name: '回到林间' }))
    expect(container.querySelector('#rooms')).toHaveAttribute(
      'data-bookhouse-view',
      'exterior',
    )
    expect(screen.getByRole('button', { name: /轻推木门/ })).toHaveFocus()
    expect(container.querySelector('.bookhouse-hotspot')).not.toBeInTheDocument()
  })

  it('从小屋里的功能返回首页时，会直接回到已经推开的室内', () => {
    stubMatchMedia(true, false)
    const { container } = renderBookhouse({ fromBookhouse: true })

    expect(container.querySelector('#rooms')).toHaveAttribute(
      'data-bookhouse-view',
      'interior',
    )
    expect(screen.queryByRole('button', { name: /轻推木门/ })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: '回到林间' })).toBeInTheDocument()
    expect(
      screen.getByRole('navigation', { name: '书屋里的五个角落' }),
    ).toBeInTheDocument()
  })

  it('开门时把室内状态写进当前首页历史条目，回到林间时清掉，浏览器后退才不会又关上门', () => {
    stubMatchMedia(true, true)

    function LocationProbe() {
      const location = useLocation()
      return <pre data-testid="location-state">{JSON.stringify(location.state)}</pre>
    }

    render(
      <MemoryRouter initialEntries={['/']}>
        <BookhouseExperience {...props} />
        <LocationProbe />
      </MemoryRouter>,
    )

    fireEvent.click(screen.getByRole('button', { name: /轻推木门/ }))
    expect(screen.getByTestId('location-state')).toHaveTextContent('"fromBookhouse":true')
    fireEvent.click(screen.getByRole('button', { name: '回到林间' }))
    expect(screen.getByTestId('location-state')).not.toHaveTextContent('fromBookhouse')
  })

  it('小屏不渲染难点的图上热点，改为场景主视觉 + 可读的房间导览清单', () => {
    stubMatchMedia(false, true)
    const { container } = renderBookhouse()
    fireEvent.click(screen.getByRole('button', { name: /轻推木门/ }))

    expect(container.querySelector('.bookhouse-hotspot')).not.toBeInTheDocument()
    const directory = container.querySelector('[data-bookhouse-directory]')
    expect(directory).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: '从哪个角落开始？' })).toBeInTheDocument()
    const links = Array.from(directory?.querySelectorAll('a') ?? [])
    expect(links).toHaveLength(allRooms.length)
    expect(new Set(links.map((link) => link.getAttribute('href')))).toEqual(
      new Set(allRooms.map((room) => room.path)),
    )
    expect(directory).toHaveTextContent('还有 8 间正在布置')
    expect(directory?.querySelector('details')).toHaveAttribute('open')
    expect(within(directory as HTMLElement).getAllByRole('link')).toHaveLength(allRooms.length)
    expect(within(directory as HTMLElement).getByRole('link', { name: /^心情签到/ })).toHaveAttribute(
      'href',
      '/mood',
    )
  })

  it('图片加载前有可读场景兜底，加载失败时不出现裂图，开门和房间入口仍可用', () => {
    const { container } = renderBookhouse()
    const image = screen.getByAltText(/初夏傍晚，一棵结满荔枝的大树/)
    const art = container.querySelector('.bookhouse-art')

    expect(art).toHaveAttribute('data-image-status', 'loading')
    expect(screen.getByText('正在点亮书屋里的灯…')).toBeInTheDocument()

    fireEvent.load(image)
    expect(art).toHaveAttribute('data-image-status', 'loaded')
    expect(screen.queryByText('正在点亮书屋里的灯…')).not.toBeInTheDocument()

    fireEvent.error(image)
    expect(art).toHaveAttribute('data-image-status', 'error')
    expect(screen.queryByAltText(/初夏傍晚，一棵结满荔枝的大树/)).not.toBeInTheDocument()
    expect(
      screen.getByText('书屋的插画暂时没加载出来，入口和房间导览仍然可以用。'),
    ).toBeInTheDocument()
    expect(screen.getByRole('button', { name: /轻推木门/ })).toBeEnabled()
  })

  it('桌面取 16:9 横图，手机取独立的 9:16 竖图，不把横图硬缩成小图', () => {
    const { container } = renderBookhouse()
    const source = container.querySelector('.bookhouse-art picture source')
    const image = screen.getByAltText(/初夏傍晚，一棵结满荔枝的大树/)

    expect(source).toHaveAttribute('media', '(max-width: 767px)')
    expect(source?.getAttribute('srcset')).toContain('bookhouse-exterior-mobile-810.webp')
    expect(image).toHaveAttribute('src', '/images/bookhouse-exterior-2000.webp')
    expect(image.getAttribute('srcset')).toContain('bookhouse-exterior-1200.webp 1200w')
    expect(image.getAttribute('srcset')).toContain('bookhouse-exterior-2000.webp 2000w')
  })

  it('五个角落的百分比锚点都在舞台内、不贴边、彼此不重叠，高度有变化', () => {
    for (const corner of bookhouseCorners) {
      expect(corner.left).toBeGreaterThanOrEqual(2)
      expect(corner.top).toBeGreaterThanOrEqual(2)
      expect(corner.left + corner.width).toBeLessThanOrEqual(98)
      expect(corner.top + corner.height).toBeLessThanOrEqual(98)
    }

    for (let leftIndex = 0; leftIndex < bookhouseCorners.length; leftIndex += 1) {
      for (let rightIndex = leftIndex + 1; rightIndex < bookhouseCorners.length; rightIndex += 1) {
        const left = bookhouseCorners[leftIndex]
        const right = bookhouseCorners[rightIndex]
        const overlapX =
          Math.min(left.left + left.width, right.left + right.width) -
          Math.max(left.left, right.left)
        const overlapY =
          Math.min(left.top + left.height, right.top + right.height) -
          Math.max(left.top, right.top)
        expect(overlapX > 0 && overlapY > 0).toBe(false)
      }
    }

    const tops = new Set(bookhouseCorners.map((corner) => corner.top))
    expect(tops.size).toBeGreaterThanOrEqual(4)
  })
})
