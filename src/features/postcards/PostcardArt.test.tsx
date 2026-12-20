import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { getPostcardIllustration } from '../../content/postcards'
import { PostcardArt } from './PostcardArt'

describe('明信片插画组件', () => {
  it('新 key 渲染本地 WebP，alt 用 label：description，保留传入类和懒加载属性', () => {
    const label = getPostcardIllustration('firefly_forest')
    render(<PostcardArt illustrationKey="firefly_forest" className="h-20 w-32 rounded-[10px]" />)
    const image = screen.getByRole('img', {
      name: `${label?.label}：${label?.description}`,
    })
    expect(image.tagName).toBe('IMG')
    expect(image).toHaveAttribute('src', '/images/postcards/firefly_forest.webp')
    expect(image).toHaveAttribute('width', '1280')
    expect(image).toHaveAttribute('height', '720')
    expect(image).toHaveAttribute('loading', 'lazy')
    expect(image).toHaveAttribute('decoding', 'async')
    expect(image).toHaveAttribute('draggable', 'false')
    expect(image.getAttribute('class')).toContain('h-20')
    expect(image.getAttribute('class')).toContain('w-32')
    expect(image.getAttribute('class')).toContain('object-cover')
  })

  it('decorative 时新图 alt 为空且 aria-hidden；不是装饰时读得到名称', () => {
    const { container, rerender } = render(
      <PostcardArt illustrationKey="seaside_letter" decorative className="w-full" />,
    )
    const hidden = container.querySelector('img')
    expect(hidden).toHaveAttribute('alt', '')
    expect(hidden).toHaveAttribute('aria-hidden', 'true')
    expect(screen.queryByRole('img')).not.toBeInTheDocument()

    rerender(<PostcardArt illustrationKey="seaside_letter" className="w-full" />)
    expect(screen.getByRole('img', { name: /海边来信：蓝得像刚洗过的海/ })).toBeInTheDocument()
  })

  it('原有四张仍走内联 SVG，旧 key 的可访问名称保留', () => {
    for (const [key, name] of [
      ['orchard_morning', /晨光果园：/],
      ['lychee_tea', /荔枝汽水：/],
      ['rain_window', /窗边小雨：/],
      ['night_lantern', /晚安灯影：/],
    ] as const) {
      const { unmount } = render(<PostcardArt illustrationKey={key} />)
      expect(screen.getByRole('img', { name })).toBeInTheDocument()
      expect(screen.queryByRole('img')).not.toHaveAttribute('src')
      unmount()
    }
  })

  it('新图加载失败时回退到带标签的 SVG 占位，不出现裂图；未知 key 仍安全回退', () => {
    const { container } = render(<PostcardArt illustrationKey="starlit_camp" />)
    const image = screen.getByRole('img', { name: /星空露营：/ })
    fireEvent.error(image)
    expect(container.querySelector('img')).not.toBeInTheDocument()
    expect(screen.getByRole('img', { name: /星空露营：/ }).tagName).toBe('svg')
    expect(screen.getByText('星空露营')).toBeInTheDocument()
    expect(screen.getByText('插画暂时没加载出来')).toBeInTheDocument()

    const unknown = render(
      <PostcardArt illustrationKey={'unknown_illustration' as never} />,
    )
    expect(unknown.container.querySelector('img')).not.toBeInTheDocument()
    expect(unknown.getByText('明信片插画')).toBeInTheDocument()
  })

  it('同一组件切换到另一 key 会清掉上一张图片的失败状态', () => {
    const { container, rerender } = render(<PostcardArt illustrationKey="snowy_window" />)
    fireEvent.error(screen.getByRole('img', { name: /初雪暖窗：/ }))
    expect(container.querySelector('img')).not.toBeInTheDocument()
    rerender(<PostcardArt illustrationKey="rooftop_sunset" />)
    expect(screen.getByRole('img', { name: /天台晚霞：/ }).tagName).toBe('IMG')
  })
})
