import type { HTMLAttributes } from 'react'

export type CardTone = 'paper' | 'soft'

export interface CardStyleOptions {
  tone?: CardTone
  interactive?: boolean
  className?: string
}

export function cardClassName({
  tone = 'paper',
  interactive = false,
  className = '',
}: CardStyleOptions = {}): string {
  return [
    'rounded-card border border-line shadow-paper',
    tone === 'soft' ? 'bg-paper-deep' : 'bg-paper',
    interactive
      ? 'transition-[transform,box-shadow,background-color,border-color] duration-200 hover:-translate-y-0.5 hover:border-line-strong hover:shadow-lifted active:translate-y-0 motion-reduce:transform-none'
      : '',
    className,
  ]
    .filter(Boolean)
    .join(' ')
}

export interface CardProps extends HTMLAttributes<HTMLDivElement>, CardStyleOptions {}

export function Card({ tone = 'paper', interactive = false, className = '', ...props }: CardProps) {
  return <div {...props} className={cardClassName({ tone, interactive, className })} />
}
