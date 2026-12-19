import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { quizQuestions, quizTiers } from '../../content/quiz'
import { QUIZ_STORAGE_KEY } from '../../lib/quiz'
import { QuizPage } from './QuizPage'

function renderQuiz() {
  return render(
    <MemoryRouter initialEntries={['/quiz']}>
      <QuizPage />
    </MemoryRouter>,
  )
}

function optionButtons() {
  return within(screen.getByRole('group', { name: '这道题的选择' })).getAllByRole('button')
}

async function finishWithOptionIndex(
  pickIndex: (questionIndex: number) => number,
): Promise<void> {
  for (let questionIndex = 0; questionIndex < quizQuestions.length; questionIndex += 1) {
    fireEvent.click(optionButtons()[pickIndex(questionIndex)])
    const isLast = questionIndex === quizQuestions.length - 1
    fireEvent.click(
      screen.getByRole('button', { name: isLast ? /看看结果/ : /下一题/ }),
    )
    if (!isLast) {
      await waitFor(() =>
        expect(
          screen.getByRole('heading', {
            level: 2,
            name: quizQuestions[questionIndex + 1].prompt,
          }),
        ).toHaveFocus(),
      )
    }
  }
}

afterEach(() => {
  Reflect.deleteProperty(navigator, 'clipboard')
  Reflect.deleteProperty(navigator, 'share')
})

describe('默契测验页面', () => {
  it('一次只显示一题，有进度、上一题和下一题；没选答案前不能继续', () => {
    const { container } = renderQuiz()

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
      '来猜猜小荔枝的小习惯。',
    )
    expect(
      screen.getByRole('heading', { level: 2, name: quizQuestions[0].prompt }),
    ).toBeInTheDocument()
    const progressbar = screen.getByRole('progressbar', { name: '答题进度' })
    expect(progressbar).toHaveAttribute('aria-valuemin', '1')
    expect(progressbar).toHaveAttribute('aria-valuemax', String(quizQuestions.length))
    expect(progressbar).toHaveAttribute('aria-valuenow', '1')
    expect(progressbar).toHaveAttribute(
      'aria-valuetext',
      `第 1 题，共 ${quizQuestions.length} 题`,
    )
    expect(optionButtons()).toHaveLength(quizQuestions[0].options.length)
    expect(screen.getByRole('button', { name: /上一题/ })).toBeDisabled()
    expect(screen.getByRole('button', { name: /下一题/ })).toBeDisabled()
    expect(screen.getByText('题目、解析和“小荔枝的悄悄话”都是示例，待小荔枝替换。')).toBeInTheDocument()
    expect(screen.getByText('还没有')).toBeInTheDocument()
    expect(screen.getByText(/已解锁/)).toHaveTextContent('已解锁 0 / 4 种称号')
    expect(screen.getByText(/最高 0 分，已玩 0 轮/)).toBeInTheDocument()
    for (const tier of quizTiers) {
      expect(screen.getByText(new RegExp(`${tier.title}.*未解锁`))).toBeInTheDocument()
    }
    expect(container.querySelectorAll('audio')).toHaveLength(0)
  })

  it('可以回上一题改答案；完成页显示得分、解析与悄悄话，并把最高分和称号记到本地', async () => {
    renderQuiz()
    fireEvent.click(optionButtons()[0])
    expect(screen.getByRole('button', { name: /下一题/ })).toBeEnabled()
    expect(screen.getByText('小荔枝的小纸条 · 示例解析，待替换')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /下一题/ }))

    await waitFor(() =>
      expect(
        screen.getByRole('heading', { level: 2, name: quizQuestions[1].prompt }),
      ).toHaveFocus(),
    )
    expect(screen.getByRole('progressbar', { name: '答题进度' })).toHaveAttribute(
      'aria-valuenow',
      '2',
    )
    expect(screen.getByRole('button', { name: /上一题/ })).toBeEnabled()

    fireEvent.click(screen.getByRole('button', { name: /上一题/ }))
    await waitFor(() =>
      expect(
        screen.getByRole('heading', { level: 2, name: quizQuestions[0].prompt }),
      ).toHaveFocus(),
    )
    expect(optionButtons()[0]).toHaveAttribute('aria-pressed', 'true')

    // 改选第一题最后一项：这一题从 2 分变成 1 分，其余五题都选最高分，合计 11 分。
    fireEvent.click(optionButtons()[quizQuestions[0].options.length - 1])
    fireEvent.click(screen.getByRole('button', { name: /下一题/ }))
    await waitFor(() =>
      expect(
        screen.getByRole('heading', { level: 2, name: quizQuestions[1].prompt }),
      ).toHaveFocus(),
    )

    for (let questionIndex = 1; questionIndex < quizQuestions.length; questionIndex += 1) {
      fireEvent.click(optionButtons()[0])
      const isLast = questionIndex === quizQuestions.length - 1
      fireEvent.click(
        screen.getByRole('button', { name: isLast ? /看看结果/ : /下一题/ }),
      )
      if (!isLast) {
        await waitFor(() =>
          expect(
            screen.getByRole('heading', {
              level: 2,
              name: quizQuestions[questionIndex + 1].prompt,
            }),
          ).toHaveFocus(),
        )
      }
    }

    const resultHeading = await screen.findByRole('heading', {
      level: 2,
      name: '这一轮，同坐一会儿的默契。',
    })
    await waitFor(() => expect(resultHeading).toHaveFocus())
    const resultSection = resultHeading.closest('section')
    expect(resultSection).not.toBeNull()
    if (!resultSection) return

    expect(
      within(resultSection).getByText(
        (_, element) =>
          element?.tagName === 'P' &&
          (element.textContent ?? '').replace(/\s+/g, ' ').trim() === '11 / 12',
      ),
    ).toBeInTheDocument()
    expect(within(resultSection).getByText('最高 11 / 12')).toBeInTheDocument()
    expect(within(resultSection).getByText(quizTiers[0].summary)).toBeInTheDocument()
    expect(
      within(resultSection).getByText(
        (_, element) =>
          element?.tagName === 'P' &&
          (element.textContent ?? '').includes(quizTiers[0].whisper),
      ),
    ).toBeInTheDocument()
    expect(within(resultSection).getByText(/新解锁了一种默契/)).toBeInTheDocument()
    expect(within(resultSection).getByText(/已记进小屋记分牌/)).toBeInTheDocument()
    expect(within(resultSection).getByRole('button', { name: /复制结果文字/ })).toBeInTheDocument()
    expect(within(resultSection).getByRole('button', { name: '再玩一次' })).toBeInTheDocument()
    expect(within(resultSection).getByRole('textbox', { name: '纯文字测验结果' })).toBeInTheDocument()

    const stored = JSON.parse(window.localStorage.getItem(QUIZ_STORAGE_KEY) ?? '{}')
    expect(stored).toMatchObject({
      version: 1,
      attempts: 1,
      bestScore: 11,
      unlockedTierIds: ['same-page'],
    })
  })

  it('重玩低分不会丢掉最高分和已解锁称号；再玩一次会清空这一轮的答案', async () => {
    window.localStorage.setItem(
      QUIZ_STORAGE_KEY,
      JSON.stringify({
        version: 1,
        attempts: 2,
        bestScore: 11,
        unlockedTierIds: ['same-page', 'getting-close'],
      }),
    )
    renderQuiz()

    expect(screen.getByText(/当前进度：最高 11 分，已玩 2 轮/)).toBeInTheDocument()
    expect(screen.getByText(/已解锁/)).toHaveTextContent('已解锁 2 / 4 种称号')

    await finishWithOptionIndex((questionIndex) =>
      quizQuestions[questionIndex].options.findIndex((option) => option.points === 0),
    )

    const resultHeading = await screen.findByRole('heading', {
      level: 2,
      name: '这一轮，刚碰面的默契。',
    })
    await waitFor(() => expect(resultHeading).toHaveFocus())
    const resultSection = resultHeading.closest('section')
    expect(resultSection).not.toBeNull()
    if (!resultSection) return
    expect(
      within(resultSection).getByText(
        (_, element) =>
          element?.tagName === 'P' &&
          (element.textContent ?? '').replace(/\s+/g, ' ').trim() === '0 / 12',
      ),
    ).toBeInTheDocument()
    expect(within(resultSection).getByText('最高 11 / 12')).toBeInTheDocument()
    expect(within(resultSection).getByText(/新解锁了一种默契/)).toBeInTheDocument()

    const stored = JSON.parse(window.localStorage.getItem(QUIZ_STORAGE_KEY) ?? '{}')
    expect(stored).toMatchObject({
      version: 1,
      attempts: 3,
      bestScore: 11,
      unlockedTierIds: ['same-page', 'getting-close', 'just-met'],
    })

    fireEvent.click(within(resultSection).getByRole('button', { name: '再玩一次' }))
    await waitFor(() =>
      expect(
        screen.getByRole('heading', { level: 2, name: quizQuestions[0].prompt }),
      ).toHaveFocus(),
    )
    expect(screen.getByRole('progressbar', { name: '答题进度' })).toHaveAttribute(
      'aria-valuenow',
      '1',
    )
    expect(
      within(screen.getByRole('group', { name: '这道题的选择' }))
        .getAllByRole('button')
        .some((button) => button.getAttribute('aria-pressed') === 'true'),
    ).toBe(false)
    expect(screen.queryByRole('heading', { name: '这一轮，刚碰面的默契。' })).not.toBeInTheDocument()
    expect(JSON.parse(window.localStorage.getItem(QUIZ_STORAGE_KEY) ?? '{}').attempts).toBe(3)
  })

  it('可复制纯文字结果，不调用分享；复制失败时给出手动复制的退路', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined)
    const share = vi.fn()
    Object.defineProperty(navigator, 'clipboard', {
      configurable: true,
      value: { writeText },
    })
    Object.defineProperty(navigator, 'share', {
      configurable: true,
      value: share,
    })
    renderQuiz()

    await finishWithOptionIndex(() => 0)
    const resultHeading = await screen.findByRole('heading', {
      level: 2,
      name: '这一轮，同坐一会儿的默契。',
    })
    await waitFor(() => expect(resultHeading).toHaveFocus())
    fireEvent.click(screen.getByRole('button', { name: /复制结果文字/ }))

    await waitFor(() => expect(writeText).toHaveBeenCalledTimes(1))
    expect(String(writeText.mock.calls[0][0])).toContain('这一轮默契分：12 / 12')
    expect(String(writeText.mock.calls[0][0])).toContain('小荔枝的悄悄话（示例，待小荔枝替换）')
    expect(await screen.findByText(/已复制纯文字结果/)).toBeInTheDocument()
    expect(share).not.toHaveBeenCalled()
    expect(screen.queryByRole('button', { name: /分享/ })).not.toBeInTheDocument()
    expect(screen.getByRole('textbox', { name: '纯文字测验结果' })).toHaveValue(
      writeText.mock.calls[0][0],
    )
    Reflect.deleteProperty(navigator, 'share')
  })
})
