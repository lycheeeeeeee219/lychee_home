import { fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { moodById } from '../../content/moods'
import { getDateKeyForOffset } from '../../lib/date'
import {
  MOOD_STORAGE_KEY,
  readMoodEntries,
  writeMoodEntries,
} from '../../lib/mood'
import { MoodPage } from './MoodPage'

function renderMoodPage() {
  return render(
    <MemoryRouter>
      <MoodPage />
    </MemoryRouter>,
  )
}

describe('MoodPage', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date(2026, 6, 21, 10, 0, 0))
    window.localStorage.clear()
  })

  it('首次没有记录；选一个心情后会保存、让小荔枝回应，并在重新打开后记得', () => {
    const { unmount } = renderMoodPage()

    expect(
      screen.getByRole('heading', { level: 1, name: '今天，心里是什么天气？' }),
    ).toBeInTheDocument()
    expect(screen.getByText('今天还没记')).toBeInTheDocument()

    const calmButton = screen.getByRole('button', { name: /^平静/ })
    fireEvent.click(calmButton)

    expect(calmButton).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByText('今天已记下')).toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent(moodById.calm.response)
    expect(screen.getByRole('img', { name: '小荔枝，今天平静的样子' })).toBeInTheDocument()
    expect(readMoodEntries(window.localStorage)).toEqual([
      { date: '2026-07-21', mood: 'calm' },
    ])

    unmount()
    renderMoodPage()

    expect(screen.getByRole('button', { name: /^平静/ })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    expect(screen.getByRole('status')).toHaveTextContent(moodById.calm.response)
  })

  it('当天改选另一个心情只替换当天记录，不增加天数', () => {
    renderMoodPage()
    const calmButton = screen.getByRole('button', { name: /^平静/ })
    const tiredButton = screen.getByRole('button', { name: /^有点累/ })

    fireEvent.click(calmButton)
    fireEvent.click(tiredButton)

    expect(calmButton).toHaveAttribute('aria-pressed', 'false')
    expect(tiredButton).toHaveAttribute('aria-pressed', 'true')
    expect(screen.getByRole('status')).toHaveTextContent(moodById.tired.response)
    expect(readMoodEntries(window.localStorage)).toEqual([
      { date: '2026-07-21', mood: 'tired' },
    ])
    expect(screen.getByRole('heading', { level: 2, name: '最近七天' })).toBeInTheDocument()
  })

  it('最近七天总是七格；只显示真实存过的记录并统计天数', () => {
    const now = new Date()
    writeMoodEntries(
      [
        { date: getDateKeyForOffset(now, -6), mood: 'energy' },
        { date: getDateKeyForOffset(now, -1), mood: 'happy' },
        { date: getDateKeyForOffset(now, 0), mood: 'quiet' },
      ],
      window.localStorage,
    )
    renderMoodPage()

    const list = screen.getByRole('list', { name: '最近七天的心情记录' })
    const items = within(list).getAllByRole('listitem')
    expect(items).toHaveLength(7)
    expect(items[0]).toHaveTextContent('元气')
    expect(items[1]).toHaveTextContent('没记')
    expect(items[5]).toHaveTextContent('开心')
    expect(items[6]).toHaveTextContent('想静静')
    expect(screen.getByText(/这七天记了/)).toHaveTextContent('这七天记了 3 天')
    expect(screen.getByRole('button', { name: /^想静静/ })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
  })

  it('本地心情数据损坏时显示空状态与默认回应，不白屏', () => {
    window.localStorage.setItem(MOOD_STORAGE_KEY, '{not valid json')
    renderMoodPage()

    expect(
      screen.getByRole('heading', { level: 1, name: '今天，心里是什么天气？' }),
    ).toBeInTheDocument()
    expect(screen.getByText('今天还没记')).toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent('今天还没选也没关系')
    expect(screen.getAllByRole('button', { pressed: false })).toHaveLength(5)
  })
})
