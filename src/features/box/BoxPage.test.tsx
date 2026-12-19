import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it, vi } from 'vitest'
import { boxItems } from '../../content/box'
import { BOX_STORAGE_KEY } from '../../lib/box'
import { BoxPage } from './BoxPage'

function renderBox() {
  return render(
    <MemoryRouter initialEntries={['/box']}>
      <BoxPage />
    </MemoryRouter>,
  )
}

function drawButton() {
  return screen.getByRole('button', { name: /从口袋里摸一份|再摸一份/ })
}

function storedProgress() {
  return JSON.parse(window.localStorage.getItem(BOX_STORAGE_KEY) ?? 'null')
}

describe('随机盲盒页面', () => {
  it('初始是空口袋说明和真实收集数；没有音频、没有假播放按钮', () => {
    const { container } = renderBox()

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(
      '小荔枝的口袋，今天摸到什么？',
    )
    expect(screen.getByRole('note')).toHaveTextContent('这是本地的小盲盒')
    expect(drawButton()).toBeEnabled()
    expect(screen.getByText(`口袋里还有 ${boxItems.length} 份没摸过`)).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 2, name: '收集到哪儿了？' })).toBeInTheDocument()
    expect(screen.getByText('这一轮已摸过').parentElement).toHaveTextContent(
      `0 / ${boxItems.length}`,
    )
    expect(screen.getByText('累计认识')).toBeInTheDocument()
    expect(screen.getByText('总共摸过')).toBeInTheDocument()
    expect(container.querySelectorAll('audio').length).toBe(0)
    expect(screen.queryByRole('button', { name: /播放|试听|录音/ })).not.toBeInTheDocument()
  })

  it('一轮抽完不重复；抽完可重置，本轮清单清空但累计认识不清空', async () => {
    vi.spyOn(Math, 'random').mockReturnValue(0)
    renderBox()

    for (let index = 0; index < boxItems.length; index += 1) {
      fireEvent.click(index === 0 ? drawButton() : screen.getByRole('button', { name: '再摸一份' }))
      await waitFor(() =>
        expect(screen.getByRole('heading', { level: 3, name: boxItems[index].title })).toBeInTheDocument(),
      )
      expect(screen.getByRole('status')).toHaveTextContent(`摸到了第 ${index + 1} 份：${boxItems[index].title}`)
      expect(storedProgress()).toMatchObject({
        totalDraws: index + 1,
        seenInRound: boxItems.slice(0, index + 1).map((item) => item.id),
      })
    }

    expect(screen.getByRole('button', { name: '这一轮摸完了' })).toBeDisabled()
    expect(screen.getByText(/这一轮已经全部摸过啦/)).toBeInTheDocument()
    expect(storedProgress()).toMatchObject({
      round: 1,
      totalDraws: boxItems.length,
      seenInRound: boxItems.map((item) => item.id),
      allTimeSeen: boxItems.map((item) => item.id),
    })

    fireEvent.click(screen.getByRole('button', { name: '重新准备一轮' }))
    expect(drawButton()).toBeEnabled()
    expect(screen.getByText(`口袋里还有 ${boxItems.length} 份没摸过`)).toBeInTheDocument()
    expect(screen.queryByRole('heading', { level: 3, name: boxItems[boxItems.length - 1].title })).not.toBeInTheDocument()
    expect(storedProgress()).toMatchObject({
      round: 2,
      totalDraws: boxItems.length,
      seenInRound: [],
      allTimeSeen: boxItems.map((item) => item.id),
      lastItemId: boxItems[boxItems.length - 1].id,
    })

    fireEvent.click(drawButton())
    // 新一轮避开上一份：上一份是最后一条，第一份不能紧接着还是它。
    expect(screen.getByRole('heading', { level: 3, name: boxItems[0].title })).toBeInTheDocument()
    expect(storedProgress()).toMatchObject({
      round: 2,
      totalDraws: boxItems.length + 1,
      seenInRound: [boxItems[0].id],
    })
  })

  it('真照片加载失败不显示裂图；语音只留占位；缺照片显示“还在准备”', async () => {
    vi.spyOn(Math, 'random').mockReturnValue(0)
    const { container } = renderBox()

    // 第 1～3 份是文字 / 冷笑话 / 歌曲；第 4 份是一张有真实站内图片的照片。
    for (let index = 0; index < 4; index += 1) {
      fireEvent.click(drawButton())
      await waitFor(() =>
        expect(screen.getByRole('heading', { level: 3, name: boxItems[index].title })).toBeInTheDocument(),
      )
    }
    const photo = screen.getByRole('img', { name: /窗边的木桌上放着一杯热茶/ })
    expect(photo).toHaveAttribute('src', '/images/box-window-light.svg')
    const article = photo.closest('article')
    expect(article).toContainElement(screen.getByText('窗边的一小格光'))
    fireEvent.error(photo)
    expect(screen.queryByRole('img', { name: /窗边的木桌上放着一杯热茶/ })).not.toBeInTheDocument()
    expect(container.querySelectorAll('article img').length).toBe(0)
    expect(within(article as HTMLElement).getByText('还在准备')).toBeInTheDocument()
    expect(within(article as HTMLElement).getByText(/这张照片还在准备/)).toBeInTheDocument()

    // 第 5 份是只有文字的语音占位；第 6 份是没有 image 的缺照片条目。
    fireEvent.click(screen.getByRole('button', { name: '再摸一份' }))
    await waitFor(() =>
      expect(screen.getByRole('heading', { level: 3, name: boxItems[4].title })).toBeInTheDocument(),
    )
    expect(screen.getByText('语音还在准备')).toBeInTheDocument()
    expect(screen.getByText(/晚安，今天辛苦了/)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /播放|试听/ })).not.toBeInTheDocument()
    expect(container.querySelectorAll('audio').length).toBe(0)

    fireEvent.click(screen.getByRole('button', { name: '再摸一份' }))
    await waitFor(() =>
      expect(screen.getByRole('heading', { level: 3, name: boxItems[5].title })).toBeInTheDocument(),
    )
    expect(screen.queryByRole('img', { name: /窗边的木桌上放着一杯热茶/ })).not.toBeInTheDocument()
    expect(container.querySelectorAll('article img').length).toBe(0)
    expect(screen.getByText(/这张照片还在准备/)).toBeInTheDocument()
    expect(screen.getByText('还在准备')).toBeInTheDocument()
  })

  it('损坏的本地进度回到空口袋；写不进去时仍展示这一份，并诚实提示没有记住', async () => {
    window.localStorage.setItem(BOX_STORAGE_KEY, '{broken')
    vi.spyOn(Math, 'random').mockReturnValue(0)
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('quota exceeded')
    })
    renderBox()

    expect(screen.getByText(`口袋里还有 ${boxItems.length} 份没摸过`)).toBeInTheDocument()
    fireEvent.click(drawButton())
    expect(await screen.findByRole('heading', { level: 3, name: boxItems[0].title })).toBeInTheDocument()
    expect(
      screen.getByText('这个浏览器暂时记不住口袋里的进度，不过刚才摸到的这一份会先给你看。'),
    ).toBeInTheDocument()
  })
})
