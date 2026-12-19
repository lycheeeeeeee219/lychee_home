export interface LightChatEnding {
  id: string
  label: string
  response: string
}

export interface LightChatFollowUp {
  prompt: string
  options: LightChatEnding[]
}

export interface LightChatOption {
  id: string
  label: string
  response: string
  followUp?: LightChatFollowUp
}

export interface LightChatTopic {
  id: string
  title: string
  prompt: string
  options: LightChatOption[]
}

/**
 * 阶段 2 的本地预设脚本：示例文案，待小荔枝替换。
 * 所有分支都只在本机运行，不联网、不保存，也不是对真人的模拟。
 */
export const lightChatTopics: readonly LightChatTopic[] = [
  {
    id: 'small-good-thing',
    title: '今天的一件小事',
    prompt: '今天有没有一件很小、但让你觉得“还不错”的事？',
    options: [
      {
        id: 'something-tasty',
        label: '吃到了合口的东西',
        response: '那就把这一口算进今天。很小的事，也值得占一点位置。',
        followUp: {
          prompt: '如果给它留一个味道的词，会是什么？',
          options: [
            {
              id: 'warm',
              label: '暖暖的',
              response: '暖暖的，听起来就像手心还留着一点温度。那就记住这个感觉吧。',
            },
            {
              id: 'fresh',
              label: '清爽的',
              response: '清爽的，像给忙乱的地方开了一扇小窗。今天有这一下，就挺好。',
            },
            {
              id: 'hard-to-say',
              label: '说不上来',
              response: '说不上来也没关系。记得当时还算舒服，就已经够了。',
            },
          ],
        },
      },
      {
        id: 'small-task-done',
        label: '把一件拖着的小事做完了',
        response: '拖了很久的事终于落地，哪怕只做了一点，也值得松一口气。',
        followUp: {
          prompt: '做完的那一刻，你最想做什么？',
          options: [
            {
              id: 'stretch',
              label: '伸个懒腰',
              response: '那就把肩膀放松一点，伸个懒腰。事情做完了，身体也可以下班一小会儿。',
            },
            {
              id: 'drink-water',
              label: '喝口水',
              response: '去喝口水吧。顺便让眼睛也看看远一点的地方。',
            },
            {
              id: 'zone-out',
              label: '先发会儿呆',
              response: '发呆一会儿也很好。刚做完一件事，不急着马上填满下一格。',
            },
          ],
        },
      },
      {
        id: 'not-yet',
        label: '今天暂时还没遇到',
        response: '还没遇到也不用硬找。能平平安安走到这会儿，也算一件不小的事。',
      },
    ],
  },
  {
    id: 'how-to-rest',
    title: '今天想怎样待着',
    prompt: '如果今天可以空出一小段时间，你更想怎样待着？',
    options: [
      {
        id: 'walk-outside',
        label: '出门走一走',
        response: '去有风的地方走几步，不用走远，也不用有目的地。',
        followUp: {
          prompt: '走的时候，想把什么留在家里？',
          options: [
            {
              id: 'leave-phone',
              label: '手机',
              response: '那这一小段路，就只看看树、云和路过的人。',
            },
            {
              id: 'leave-todo',
              label: '待办清单',
              response: '清单先留在家里。路走完了，再决定要不要把它捡起来。',
            },
            {
              id: 'leave-nothing',
              label: '什么都不用留',
              response: '那就轻装出门。不用给这一趟安排一个意义。',
            },
          ],
        },
      },
      {
        id: 'stay-in',
        label: '待在熟悉的地方',
        response: '熟悉的地方也有它的好，不用重新适应什么。',
        followUp: {
          prompt: '你想怎么待着？',
          options: [
            {
              id: 'listen-something',
              label: '窝着听点什么',
              response: '找个舒服的姿势，听一首熟的歌，或者一段不用费心跟上的声音。',
            },
            {
              id: 'small-hands',
              label: '做点不用动脑的小事',
              response: '叠叠衣服、收拾桌面、给杯子添点水，做什么都可以，不用做得漂亮。',
            },
            {
              id: 'just-sit',
              label: '只是坐着',
              response: '坐着就很好。不用把休息也过成一项要完成的事。',
            },
          ],
        },
      },
      {
        id: 'no-idea',
        label: '还没想好',
        response: '还没想好就先不想。等身体有点想动了，它会告诉你。',
      },
    ],
  },
  {
    id: 'leave-room-today',
    title: '给今天留一点空白',
    prompt: '今天想给什么留一点时间？',
    options: [
      {
        id: 'sleep-well',
        label: '好好睡一觉',
        response: '睡一会儿不是偷懒，是给明天留一点力气。',
        followUp: {
          prompt: '睡前想把哪件小事先放下？',
          options: [
            {
              id: 'unfinished',
              label: '还没做完的事',
              response: '没做完的事可以留给明天，它不会因为今晚没被想起就跑掉。',
            },
            {
              id: 'wrong-word',
              label: '今天说错的话',
              response: '今天说错的一句话，先别在夜里反复排练。明天再想也不迟。',
            },
            {
              id: 'not-tonight',
              label: '先不想这个',
              response: '不想也可以。现在只负责休息就好。',
            },
          ],
        },
      },
      {
        id: 'something-enjoyed',
        label: '做一件没什么用、但喜欢的事',
        response: '不为结果，只因为想做，这样的事本来就不用证明价值。',
        followUp: {
          prompt: '它大概会占你多长时间？',
          options: [
            {
              id: 'ten-minutes',
              label: '十分钟',
              response: '十分钟就可以。给喜欢留一小格，今天就不算全是别人的事。',
            },
            {
              id: 'an-afternoon',
              label: '一个下午',
              response: '那就把下午留出来。不用先变得很厉害，喜欢本身就够出场了。',
            },
            {
              id: 'up-to-you',
              label: '看情况',
              response: '看情况也很好。从五分钟开始，不想停再继续。',
            },
          ],
        },
      },
      {
        id: 'daydream',
        label: '只是发呆',
        response: '发呆不是浪费。脑子也需要一小块什么也不用来应付的地方。',
        followUp: {
          prompt: '如果想给发呆找个地方，你会选哪里？',
          options: [
            {
              id: 'window',
              label: '窗边',
              response: '窗边很好。看云也好，看楼下树叶动也好，看什么都不重要。',
            },
            {
              id: 'blanket',
              label: '被子里',
              response: '那就把自己裹舒服一点。几分钟什么都不做，不用向谁交代。',
            },
            {
              id: 'anywhere',
              label: '哪里都行',
              response: '哪里都行。你现在待着的地方，就可以先歇一会儿。',
            },
          ],
        },
      },
    ],
  },
]
