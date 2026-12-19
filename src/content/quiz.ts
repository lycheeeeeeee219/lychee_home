export type QuizTierId = 'same-page' | 'getting-close' | 'still-learning' | 'just-met'

export interface QuizOption {
  id: string
  label: string
  /** 0～2 的贴近程度，只用于这个小游戏计分，不代表对错或人的价值。 */
  points: number
}

export interface QuizQuestion {
  id: string
  prompt: string
  options: QuizOption[]
  /** 选完后出现的小纸条；不指出“正确答案”，只解释这一题的示例设定。 */
  note: string
}

export interface QuizTier {
  id: QuizTierId
  minScore: number
  title: string
  summary: string
  whisper: string
}

/**
 * 阶段 3 的本地默契测验：题目、解析和悄悄话都是可替换的示例，待小荔枝确认 / 替换。
 * 不冒充真实经历，也不联网、不上传答案。
 */
export const quizIntro =
  '六道轻轻的小题，没有标准人生答案，也没有红叉。选第一眼觉得像的那个，就好。'

export const quizQuestions: readonly QuizQuestion[] = [
  {
    id: 'evening-company',
    prompt: '初夏傍晚，小荔枝最想怎么待着？',
    options: [
      { id: 'porch-lychee', label: '坐在门槛上，陪你慢慢剥一颗荔枝', points: 2 },
      { id: 'stone-path', label: '沿着石阶走一小圈，听见风就停一停', points: 1 },
      { id: 'loud-crowd', label: '去最热闹的地方，把声音开得大大的', points: 0 },
      { id: 'separate-window', label: '各自在窗边坐着，偶尔说一句', points: 1 },
    ],
    note: '小荔枝喜欢不赶时间的陪伴：同一级台阶、同一阵风，就够坐一会儿。这只是它的示例小习惯。',
  },
  {
    id: 'favourite-chair',
    prompt: '如果给小荔枝留一把椅子，你会放在哪儿？',
    options: [
      { id: 'breezy-window', label: '窗边有风、能看见树影的位置', points: 2 },
      { id: 'beside-books', label: '书架旁，伸手就够得着一本书', points: 1 },
      { id: 'centre-stage', label: '屋子正中间，最显眼的位置', points: 0 },
      { id: 'door-stool', label: '门口换鞋的小凳旁', points: 1 },
    ],
    note: '它偏爱窗边不远、光线柔和的地方：能晒到一点太阳，也能随时躲进书页里。',
  },
  {
    id: 'must-have',
    prompt: '小荔枝的小书屋里，哪一样东西最不能少？',
    options: [
      { id: 'warm-lamp', label: '一盏不刺眼的暖灯', points: 2 },
      { id: 'hug-jar', label: '一个装得下碎碎念的玻璃罐', points: 1 },
      { id: 'always-tv', label: '一台一直亮着的电视', points: 0 },
      { id: 'map-and-sweets', label: '一张摊开的地图和几颗糖', points: 1 },
    ],
    note: '在示例设定里，暖灯比什么都重要：光不刺眼，书页才敢慢慢摊开。',
  },
  {
    id: 'tired-reply',
    prompt: '你说“今天有点累”的时候，小荔枝最可能怎么回？',
    options: [
      { id: 'sit-first', label: '“那就先坐一会儿，什么都不用解释。”', points: 2 },
      { id: 'keep-going', label: '“加油，再坚持一下就好了。”', points: 0 },
      { id: 'drink-water', label: '“要不要先喝口水，再慢慢说？”', points: 1 },
      { id: 'tell-joke', label: '“我来讲个笑话，把你逗开心。”', points: 1 },
    ],
    note: '它不会催你振作。累的时候，先被允许歇一会儿，比一句“加油”更靠近它。',
  },
  {
    id: 'tiny-gift',
    prompt: '想给小荔枝带一份小礼物，你觉得哪一份最合它心意？',
    options: [
      { id: 'tiny-note', label: '一张写着今天小事的便签', points: 2 },
      { id: 'slow-candy', label: '一颗要剥很久的糖', points: 1 },
      { id: 'loud-gift', label: '一件很贵、包装很响的东西', points: 0 },
      { id: 'shared-lychee', label: '一颗刚摘下来的荔枝，你一颗它一颗', points: 1 },
    ],
    note: '对示例里的小荔枝来说，被认真记住的一件小事，比热闹的礼物更珍贵。',
  },
  {
    id: 'goodnight-style',
    prompt: '夜深了，你觉得小荔枝会用什么方式说晚安？',
    options: [
      { id: 'dim-light', label: '把灯调暗一点，留一句“明天见”', points: 2 },
      { id: 'task-list', label: '把明天的麻烦先列成一张清单', points: 0 },
      { id: 'quiet-company', label: '关掉所有声音，安安静静地陪你坐一会儿', points: 1 },
      { id: 'loud-stickers', label: '发一大串响亮的表情包', points: 1 },
    ],
    note: '它的晚安不催促，也不黏人：灯暗一点，话少一点，“明天见”就很好。',
  },
]

/** 按 minScore 从高到低排列；映射函数会取第一个达到门槛的档位。 */
export const quizTiers: readonly QuizTier[] = [
  {
    id: 'same-page',
    minScore: 10,
    title: '同坐一会儿的默契',
    summary:
      '你挺懂它那些没说出口的小习惯。就算不总是猜中，也已经很愿意和它坐在同一边了。',
    whisper: '和你坐在一起，不用一直找话题。荔枝壳在桌上轻轻响，也算一种聊天。',
  },
  {
    id: 'getting-close',
    minScore: 7,
    title: '慢慢靠近的默契',
    summary:
      '有些题你一眼就懂了，有些还要再熟悉一点。这样刚刚好，默契本来就不是抢答。',
    whisper: '不用急着把每道题都答对。愿意多问一句“那你呢”，就已经在靠近了。',
  },
  {
    id: 'still-learning',
    minScore: 4,
    title: '还在熟悉的默契',
    summary:
      '有些地方你猜得挺准，有些地方还挺新鲜。把小纸条收好，下一次再来看看。',
    whisper: '不认识的地方，可以留着以后慢慢发现。我又不会跑，就在这里。',
  },
  {
    id: 'just-met',
    minScore: 0,
    title: '刚碰面的默契',
    summary:
      '也许你还在认识它的小习惯。没关系的，第一次见面，本来就有很多可以聊。',
    whisper: '先从一壶热茶、一颗荔枝开始吧。熟了以后，你会知道它其实很好哄。',
  },
]

export const MAX_QUIZ_SCORE = quizQuestions.reduce(
  (total, question) => total + Math.max(...question.options.map((option) => option.points)),
  0,
)
