export const postcardIllustrations = [
  {
    key: 'orchard_morning',
    label: '晨光果园',
    description: '远处的山和一棵刚醒来的荔枝树',
  },
  {
    key: 'lychee_tea',
    label: '荔枝汽水',
    description: '一杯冒着小气泡的夏日甜水',
  },
  {
    key: 'rain_window',
    label: '窗边小雨',
    description: '雨点落在窗玻璃上的安静下午',
  },
  {
    key: 'night_lantern',
    label: '晚安灯影',
    description: '夏夜里一盏为晚归的人亮着的灯',
  },
] as const

export type PostcardIllustrationKey = (typeof postcardIllustrations)[number]['key']

export const postcardIllustrationKeys: readonly PostcardIllustrationKey[] =
  postcardIllustrations.map((illustration) => illustration.key)

export function isPostcardIllustrationKey(value: unknown): value is PostcardIllustrationKey {
  return (
    typeof value === 'string' &&
    (postcardIllustrationKeys as readonly string[]).includes(value)
  )
}

export function getPostcardIllustration(key: string) {
  return postcardIllustrations.find((illustration) => illustration.key === key)
}
