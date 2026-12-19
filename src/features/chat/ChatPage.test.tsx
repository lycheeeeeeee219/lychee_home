import { fireEvent, render, screen, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { lightChatTopics } from '../../content/lightChat'
import { getDailyTopicIndex } from '../../lib/chat'
import { ChatPage } from './ChatPage'

function renderChatPage() {
  return render(
    <MemoryRouter>
      <ChatPage />
    </MemoryRouter>,
  )
}

function currentTopic() {
  return lightChatTopics[getDailyTopicIndex(new Date(), lightChatTopics.length)]
}

describe('ChatPage', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date(2026, 6, 21, 12, 0, 0))
  })

  it('清楚写明是本地预设回复，并给出当前话题的 2～4 个选项', () => {
    const topic = currentTopic()
    renderChatPage()

    const notice = screen.getByRole('note')
    expect(notice).toHaveTextContent('预设回复')
    expect(notice).toHaveTextContent('不联网')
    expect(notice).toHaveTextContent('不是真人')
    expect(notice).toHaveTextContent('不是通用 AI')
    expect(notice).toHaveTextContent('换页后不会记得')
    expect(screen.getByText('示例脚本 · 待小荔枝替换')).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 2, name: topic.prompt })).toBeInTheDocument()

    const group = screen.getByRole('group', { name: '可选回答' })
    const options = within(group).getAllByRole('button')
    expect(options).toHaveLength(topic.options.length)
    expect(options.length).toBeGreaterThanOrEqual(2)
    expect(options.length).toBeLessThanOrEqual(4)
  })

  it('选完后给出预设回应，再追问一轮，最后能停下或重来', () => {
    const topic = currentTopic()
    const firstOption = topic.options[0]
    const followUp = firstOption.followUp
    expect(followUp).toBeDefined()
    if (!followUp) return

    renderChatPage()
    fireEvent.click(
      within(screen.getByRole('group', { name: '可选回答' })).getAllByRole('button')[0],
    )

    expect(screen.getByText(firstOption.response)).toBeInTheDocument()
    expect(screen.getByText(followUp.prompt)).toBeInTheDocument()
    const followUpGroup = screen.getByRole('group', { name: '可选回答' })
    const followUpButtons = within(followUpGroup).getAllByRole('button')
    expect(followUpButtons).toHaveLength(followUp.options.length)
    expect(followUpButtons.length).toBeLessThanOrEqual(4)
    expect(followUpButtons[0]).toHaveFocus()

    fireEvent.click(followUpButtons[0])
    const ending = followUp.options[0]
    expect(screen.getByText(ending.response)).toBeInTheDocument()
    expect(screen.queryByRole('group', { name: '可选回答' })).not.toBeInTheDocument()
    const retry = screen.getByRole('button', { name: '再聊一次' })
    expect(retry).toHaveFocus()
    expect(screen.getByRole('button', { name: '下一张话题' })).toBeInTheDocument()

    fireEvent.click(retry)
    expect(screen.queryByText(firstOption.response)).not.toBeInTheDocument()
    expect(screen.getByRole('group', { name: '可选回答' })).toBeInTheDocument()
  })

  it('选到没有追问的分支就直接结束；“下一张话题”和页首“换一张话题”都会重置对话', () => {
    const topic = currentTopic()
    const plainIndex = topic.options.findIndex((option) => !option.followUp)
    expect(plainIndex).toBeGreaterThanOrEqual(0)
    const plainOption = topic.options[plainIndex]
    const nextTopic = lightChatTopics[(lightChatTopics.indexOf(topic) + 1) % lightChatTopics.length]

    renderChatPage()
    fireEvent.click(
      within(screen.getByRole('group', { name: '可选回答' })).getAllByRole('button')[plainIndex],
    )

    expect(screen.getByText(plainOption.response)).toBeInTheDocument()
    expect(screen.queryByRole('group', { name: '可选回答' })).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: '下一张话题' }))
    expect(screen.getByRole('heading', { level: 2, name: nextTopic.prompt })).toBeInTheDocument()
    expect(screen.queryByText(plainOption.response)).not.toBeInTheDocument()
    expect(screen.getByRole('group', { name: '可选回答' })).toBeInTheDocument()

    fireEvent.click(
      within(screen.getByRole('group', { name: '可选回答' })).getAllByRole('button')[0],
    )
    expect(screen.getByText(nextTopic.options[0].response)).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: /换一张话题/ }))
    const afterManualSwitch =
      lightChatTopics[(lightChatTopics.indexOf(nextTopic) + 1) % lightChatTopics.length]
    expect(
      screen.getByRole('heading', { level: 2, name: afterManualSwitch.prompt }),
    ).toBeInTheDocument()
    expect(screen.queryByText(nextTopic.options[0].response)).not.toBeInTheDocument()
  })
})
