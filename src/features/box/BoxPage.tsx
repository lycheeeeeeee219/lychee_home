import { BookhouseBackLink } from '../../components/layout/BookhouseBackLink.tsx'
import { useEffect, useState } from 'react'
import { Button } from '../../components/ui'
import {
  boxItems,
  type BoxItem,
  type BoxItemType,
  type PhotoBoxItem,
} from '../../content/box'
import {
  applyBoxDraw,
  BOX_ITEM_IDS,
  countBoxRoundSeen,
  isBoxRoundComplete,
  pickBoxItem,
  readBoxProgress,
  startNewBoxRound,
  writeBoxProgress,
} from '../../lib/box'
import { usePageTitle } from '../../lib/usePageTitle'
import { applyBoxOverrides } from '../../lib/contentOverrides'

const itemTypeMeta: Record<
  BoxItemType,
  { label: string; glyph: string; tone: string }
> = {
  text: { label: '一张小纸条', glyph: '纸', tone: 'bg-leaf-soft text-leaf' },
  joke: { label: '一颗冷笑话', glyph: '笑', tone: 'bg-honey-soft text-on-honey-soft' },
  song: { label: '一首歌的推荐', glyph: '歌', tone: 'bg-lychee-soft text-lychee-deep' },
  photo: { label: '一张照片', glyph: '照', tone: 'bg-leaf-soft text-leaf' },
  voice: { label: '一句语音的占位', glyph: '声', tone: 'bg-dusk-soft text-dusk' },
}

function PhotoPanel({ item }: { item: PhotoBoxItem }) {
  const [imageFailed, setImageFailed] = useState(false)
  const showImage = Boolean(item.image) && !imageFailed

  return (
    <figure className="mt-4">
      {showImage && item.image ? (
        <div className="overflow-hidden rounded-[20px] border border-line bg-paper-deep">
          <img
            src={item.image.src}
            alt={item.image.alt}
            width={800}
            height={600}
            loading="lazy"
            decoding="async"
            className="aspect-[4/3] w-full object-cover"
            onError={() => setImageFailed(true)}
          />
        </div>
      ) : (
        <div className="flex min-h-[11rem] flex-col items-center justify-center rounded-[20px] border border-dashed border-line-strong bg-paper-deep p-5 text-center">
          <span
            aria-hidden="true"
            className="inline-flex size-12 items-center justify-center rounded-[16px] bg-leaf-soft font-display text-2xl font-semibold text-leaf"
          >
            照
          </span>
          <p className="mt-2 max-w-md text-sm leading-7 text-ink">还在准备</p>
          <p className="mt-0.5 max-w-md text-sm leading-7 text-muted">{item.placeholder}</p>
        </div>
      )}
      <figcaption className="mt-2 text-sm leading-7 text-muted">{item.caption}</figcaption>
    </figure>
  )
}

function BoxItemBody({ item }: { item: BoxItem }) {
  switch (item.type) {
    case 'text':
      return <p className="text-base leading-8 text-ink">{item.body}</p>
    case 'joke':
      return (
        <div className="space-y-3">
          <p className="text-base leading-8 text-ink">{item.setup}</p>
          <p className="rounded-[18px] border border-line bg-paper-deep px-4 py-3 text-[1rem] leading-8 text-ink">
            <span className="mb-1 block text-xs leading-5 font-semibold text-leaf">后半句</span>
            {item.punchline}
          </p>
        </div>
      )
    case 'song':
      return (
        <div className="rounded-[20px] border border-line bg-paper-deep p-4 sm:p-5">
          <p className="text-xs leading-5 font-semibold tracking-[0.04em] text-leaf">
            歌曲推荐 · 只有文字
          </p>
          <p className="mt-1.5 font-display text-2xl leading-snug font-semibold text-ink">
            {item.songTitle}
          </p>
          <p className="mt-1 text-sm leading-6 text-muted">{item.artist}</p>
          <p className="mt-3 text-sm leading-7 text-muted">{item.note}</p>
        </div>
      )
    case 'photo':
      return <PhotoPanel item={item} />
    case 'voice':
      return (
        <div className="rounded-[20px] border border-dashed border-line-strong bg-paper-deep p-4 sm:p-5">
          <div className="flex items-center gap-3">
            <span
              aria-hidden="true"
              className="inline-flex size-10 shrink-0 items-center justify-center rounded-[14px] bg-dusk-soft font-display text-lg font-semibold text-dusk"
            >
              声
            </span>
            <p className="text-sm leading-6 font-semibold text-ink">语音还在准备</p>
          </div>
          <p className="mt-3 text-sm leading-7 text-muted">{item.placeholder}</p>
          <p className="mt-4 text-xs leading-5 font-semibold tracking-[0.04em] text-leaf">
            先把这句话放在这里
          </p>
          <p className="mt-1 text-[0.98rem] leading-8 text-ink">“{item.transcript}”</p>
          <p className="mt-3 text-xs leading-5 text-muted">
            没有音频文件，所以这里没有播放按钮，也不会自动播放。
          </p>
        </div>
      )
  }
}

function BoxItemCard({ item, drawNumber }: { item: BoxItem; drawNumber: number }) {
  const meta = itemTypeMeta[item.type]

  return (
    <article
      aria-labelledby={`box-item-${item.id}`}
      className="mt-5 rounded-card border border-line bg-canvas p-4 sm:p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span
          className={`inline-flex items-center gap-1.5 rounded-tag px-2.5 py-1 text-xs leading-5 font-medium ${meta.tone}`}
        >
          <span aria-hidden="true" className="font-display font-semibold">
            {meta.glyph}
          </span>
          {meta.label}
        </span>
        <span className="text-xs leading-5 text-muted">第 {drawNumber} 次抽取</span>
      </div>

      <h3
        id={`box-item-${item.id}`}
        className="mt-3 font-display text-[1.37rem] leading-snug font-semibold text-ink"
      >
        {item.title}
      </h3>
      <div className="mt-3">
        <BoxItemBody item={item} />
      </div>
    </article>
  )
}

export function BoxPage() {
  usePageTitle('随机盲盒')
  const [progress, setProgress] = useState(() => readBoxProgress())
  const [current, setCurrent] = useState<BoxItem | null>(null)
  const [activeItems, setActiveItems] = useState<BoxItem[]>(() => [...boxItems])
  const [announcement, setAnnouncement] = useState('')
  const [storageNotice, setStorageNotice] = useState('')

  useEffect(() => {
    let active = true
    void import('../../lib/supabase').then(({ getSupabaseClient }) => {
      const supabase = getSupabaseClient()
      if (!supabase) return
      void supabase
        .from('site_content_settings')
        .select('value')
        .eq('key', 'box_items')
        .maybeSingle()
        .then(({ data, error }) => {
          if (active && !error && data) setActiveItems(applyBoxOverrides(boxItems, data.value))
        })
    })
    return () => {
      active = false
    }
  }, [])

  const total = BOX_ITEM_IDS.length
  const roundSeenCount = countBoxRoundSeen(progress)
  const allTimeSeenCount = BOX_ITEM_IDS.filter((id) =>
    progress.allTimeSeen.includes(id),
  ).length
  const roundComplete = isBoxRoundComplete(progress)

  function handleDraw() {
    if (roundComplete) return
    const nextItem = pickBoxItem(activeItems, progress.seenInRound, progress.lastItemId)
    if (!nextItem) return

    const nextProgress = applyBoxDraw(progress, nextItem.id)
    const persisted = writeBoxProgress(nextProgress)
    const completesRound = isBoxRoundComplete(nextProgress)
    setProgress(nextProgress)
    setCurrent(nextItem)
    setStorageNotice(
      persisted
        ? ''
        : '这个浏览器暂时记不住口袋里的进度，不过刚才摸到的这一份会先给你看。',
    )
    setAnnouncement(
      `摸到了第 ${nextProgress.totalDraws} 份：${nextItem.title}。${
        completesRound ? '这一轮的全部小东西都摸过了，可以重新准备一轮。' : ''
      }`,
    )
  }

  function handleResetRound() {
    if (progress.seenInRound.length === 0) return
    const nextProgress = startNewBoxRound(progress)
    const persisted = writeBoxProgress(nextProgress)
    setProgress(nextProgress)
    setCurrent(null)
    setStorageNotice(
      persisted ? '' : '这个浏览器暂时记不住新一轮的进度，不过这次重置会先在这页生效。',
    )
    setAnnouncement('新一轮准备好了：口袋里又是没有摸过的小东西。')
  }

  const drawLabel = roundComplete
    ? '这一轮摸完了'
    : progress.seenInRound.length > 0
      ? '再摸一份'
      : '从口袋里摸一份'

  return (
    <div className="page-shell pt-5 pb-16 sm:pt-7 sm:pb-20 lg:pt-8 lg:pb-24">
      <div className="mx-auto max-w-[56rem]">
        <BookhouseBackLink />

        <header className="mt-3 sm:mt-4">
          <p className="text-sm leading-6 font-medium text-leaf">随机盲盒</p>
          <h1 className="mt-2 font-display text-[clamp(2rem,7.5vw,3rem)] leading-[1.2] font-semibold tracking-[0.01em] text-ink">
            小荔枝的口袋，今天摸到什么？
          </h1>
          <p className="mt-4 max-w-2xl text-[1.02rem] leading-8 text-muted">
            像接过一只纸口袋，摸出一份小惊喜。里面有纸条、歌、照片和冷笑话；一轮里每一份只会出现一次，不用赶着集齐。
          </p>
        </header>

        <div
          role="note"
          className="mt-6 flex items-start gap-3 rounded-card border border-line bg-leaf-soft px-4 py-3 text-sm leading-7 text-ink sm:px-5"
        >
          <span
            aria-hidden="true"
            className="mt-1.5 inline-flex size-6 shrink-0 items-center justify-center rounded-full bg-paper font-display text-sm font-semibold text-leaf"
          >
            盒
          </span>
          <p>
            <strong className="font-semibold">这是本地的小盲盒：</strong>
            内容都是示例，待小荔枝替换；不联网、不自动播放声音。缺素材时会如实说“还在准备”，不放空播放器，也不塞假图片。
          </p>
        </div>

        <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1.12fr)_minmax(19rem,0.88fr)] lg:items-start lg:gap-8">
          <section
            aria-labelledby="box-draw-title"
            className="rounded-card border border-line bg-paper p-5 shadow-paper sm:p-8"
          >
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <p className="text-sm leading-6 font-medium text-leaf">小荔枝的口袋</p>
                <h2
                  id="box-draw-title"
                  className="mt-1 font-display text-2xl leading-snug font-semibold text-ink sm:text-[1.7rem]"
                >
                  今天摸到什么？
                </h2>
              </div>
              <span className="rounded-tag bg-honey-soft px-2.5 py-1 text-xs leading-5 font-medium text-on-honey-soft">
                第 {progress.round} 轮
              </span>
            </div>

            <p className="mt-2 text-[0.97rem] leading-7 text-muted">
              口袋没有保底，也没有“一定要抽到最好的”那种规则。摸到什么，就先看看什么。
            </p>

            <Button
              type="button"
              variant="primary"
              size="lg"
              fullWidth
              className="mt-4"
              onClick={handleDraw}
              disabled={roundComplete}
            >
              <span aria-hidden="true">✦</span>
              {drawLabel}
            </Button>

            <p
              role="status"
              aria-live="polite"
              aria-atomic="true"
              className="mt-3 min-h-6 text-sm leading-7 text-ink"
            >
              {announcement || '口袋里安安静静的。准备好时，就摸一份。'}
            </p>

            {roundComplete ? (
              <div className="mt-2 rounded-[18px] border border-line bg-leaf-soft px-4 py-3 text-sm leading-7 text-ink">
                <strong className="font-semibold">这一轮已经全部摸过啦。</strong>
                想再看一遍，可以“重新准备一轮”；累计认识的小东西不会被清空。
              </div>
            ) : null}

            {current ? (
              <BoxItemCard
                key={`${current.id}-${progress.totalDraws}`}
                item={current}
                drawNumber={progress.totalDraws}
              />
            ) : !roundComplete ? (
              <div className="mt-5 flex min-h-[15rem] flex-col items-center justify-center rounded-[24px] border border-dashed border-line-strong bg-paper-deep p-6 text-center">
                <span
                  aria-hidden="true"
                  className="inline-flex size-16 items-center justify-center rounded-[22px] bg-honey-soft font-display text-3xl font-semibold text-on-honey-soft"
                >
                  盒
                </span>
                <p className="mt-3 font-display text-xl leading-snug font-semibold text-ink">
                  口袋里还有 {total - roundSeenCount} 份没摸过
                </p>
                <p className="mt-1 max-w-md text-sm leading-7 text-muted">
                  轻轻点一下上面的按钮。不用集齐才开心，摸到哪一份都算数。
                </p>
              </div>
            ) : null}

            {progress.seenInRound.length > 0 ? (
              <div className="mt-4 flex flex-col items-start gap-2 sm:flex-row sm:items-center">
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={handleResetRound}
                >
                  重新准备一轮
                </Button>
                <p className="text-xs leading-5 text-muted">
                  只清空“这一轮摸过的”清单，累计认识的小东西不会丢。
                </p>
              </div>
            ) : null}

            {storageNotice ? (
              <p role="status" className="mt-3 text-sm leading-7 text-danger">
                {storageNotice}
              </p>
            ) : null}
          </section>

          <aside
            aria-labelledby="box-collection-title"
            className="rounded-card border border-line bg-paper p-5 shadow-paper sm:p-6"
          >
            <p className="text-sm leading-6 font-medium text-leaf">口袋收集记录</p>
            <h2
              id="box-collection-title"
              className="mt-1 font-display text-2xl leading-snug font-semibold text-ink"
            >
              收集到哪儿了？
            </h2>

            <div className="mt-4 rounded-[20px] bg-paper-deep p-4">
              <p className="text-sm leading-6 font-medium text-ink">
                第 {progress.round} 轮
              </p>
              <p className="mt-2 font-display text-4xl leading-none font-semibold text-ink">
                {roundSeenCount}
                <span className="text-lg font-normal text-muted"> / {total}</span>
              </p>
              <p className="mt-1.5 text-sm leading-6 text-muted">这一轮已摸过</p>
              <div aria-hidden="true" className="mt-3 flex flex-wrap gap-1.5">
                {BOX_ITEM_IDS.map((itemId) => (
                  <span
                    key={itemId}
                    className={`size-2.5 rounded-full ${
                      progress.seenInRound.includes(itemId)
                        ? 'bg-leaf'
                        : 'border border-line-strong bg-canvas'
                    }`}
                  />
                ))}
              </div>
            </div>

            <dl className="mt-3 grid grid-cols-2 gap-3">
              <div className="rounded-[18px] border border-line bg-canvas p-3">
                <dt className="text-xs leading-5 text-muted">累计认识</dt>
                <dd className="mt-0.5 font-display text-2xl leading-tight font-semibold text-ink">
                  {allTimeSeenCount}
                  <span className="text-sm font-normal text-muted"> / {total}</span>
                </dd>
              </div>
              <div className="rounded-[18px] border border-line bg-canvas p-3">
                <dt className="text-xs leading-5 text-muted">总共摸过</dt>
                <dd className="mt-0.5 font-display text-2xl leading-tight font-semibold text-ink">
                  {progress.totalDraws}
                  <span className="text-sm font-normal text-muted"> 次</span>
                </dd>
              </div>
            </dl>

            <p className="mt-4 text-sm leading-7 text-muted">
              一轮里每一份只会出现一次；同一轮摸完 {total} 份后，可以重新准备一轮。这里的数字按这台设备上真实抽到的份数来算，不写假的“已收集”。
            </p>
            <p className="mt-2 text-xs leading-5 text-muted">
              这些记录只在这个浏览器里，不会上传给谁。
            </p>
          </aside>
        </div>
      </div>
    </div>
  )
}
