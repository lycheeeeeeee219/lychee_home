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
  {
    key: 'firefly_forest',
    label: '林间萤火',
    description: '夏夜的小路，被萤火虫轻轻点亮',
  },
  {
    key: 'seaside_letter',
    label: '海边来信',
    description: '蓝得像刚洗过的海，和一朵慢慢走的云',
  },
  {
    key: 'hill_train',
    label: '山间小火车',
    description: '穿过绿色山坡的一列慢车',
  },
  {
    key: 'corner_flower_shop',
    label: '街角花店',
    description: '拐个弯，遇见一间开在上午的花店',
  },
  {
    key: 'ginkgo_autumn',
    label: '银杏大道',
    description: '秋天把一条路铺成了金色',
  },
  {
    key: 'rooftop_sunset',
    label: '天台晚霞',
    description: '城市楼顶，一场粉橘色的日落',
  },
  {
    key: 'snowy_window',
    label: '初雪暖窗',
    description: '窗外落着雪，屋里亮着一盏暖灯',
  },
  {
    key: 'starlit_camp',
    label: '星空露营',
    description: '把帐篷搭在星星下面',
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
