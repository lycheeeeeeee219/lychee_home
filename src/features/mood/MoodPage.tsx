import { BookhouseBackLink } from '../../components/layout/BookhouseBackLink.tsx'
import { useState } from 'react'
import { LycheeMascot } from '../../components/mascot/LycheeMascot'
import { MoodMark } from '../../components/mood/MoodMark'
import { moodById, moods, type MoodId } from '../../content/moods'
import { getLocalDateKey, parseDateKey } from '../../lib/date'
import {
  countRecordedDays,
  getMoodForDate,
  getRecentMoodDays,
  readMoodEntries,
  setMoodForDate,
  writeMoodEntries,
  type MoodEntry,
} from '../../lib/mood'
import { useNow } from '../../lib/useNow'
import { usePageTitle } from '../../lib/usePageTitle'

const moodToneClass: Record<MoodId, string> = {
  energy: 'bg-honey-soft text-on-honey-soft',
  happy: 'bg-lychee-soft text-lychee-deep',
  calm: 'bg-leaf-soft text-leaf',
  tired: 'bg-sand-soft text-sand',
  quiet: 'bg-dusk-soft text-dusk',
}

const weekdayNames = ['周日', '周一', '周二', '周三', '周四', '周五', '周六']

function CheckIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 16 16" className="size-3.5" fill="none">
      <path
        d="M3.4 8.2l2.9 2.8 6.3-6.2"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}

function getRelativeDayLabel(
  dateKey: string,
  todayKey: string,
  yesterdayKey: string,
): string {
  if (dateKey === todayKey) return '今天'
  if (dateKey === yesterdayKey) return '昨天'

  const parts = parseDateKey(dateKey)
  if (!parts) return ''
  return weekdayNames[new Date(parts.year, parts.month - 1, parts.day, 12).getDay()]
}

export function MoodPage() {
  usePageTitle('心情签到')
  const now = useNow()
  const todayKey = getLocalDateKey(now)
  const [entries, setEntries] = useState<MoodEntry[]>(() => readMoodEntries())
  const [storageNotice, setStorageNotice] = useState('')

  const todayMood = getMoodForDate(entries, todayKey)
  const currentMood = todayMood ? moodById[todayMood] : null
  const recentDays = getRecentMoodDays(entries, now, 7)
  const recordedDays = countRecordedDays(recentDays)

  function handleChooseMood(mood: MoodId) {
    const nextEntries = setMoodForDate(entries, todayKey, mood)
    const persisted = writeMoodEntries(nextEntries)
    setEntries(nextEntries)
    setStorageNotice(
      persisted
        ? ''
        : '这个浏览器暂时记不住心情，不过这一次会先按你的选择来。',
    )
  }

  return (
    <div className="page-shell pt-5 pb-16 sm:pt-7 sm:pb-20 lg:pt-8 lg:pb-24">
      <BookhouseBackLink />

      <header className="mt-3 max-w-2xl sm:mt-4">
        <p className="text-sm leading-6 font-medium text-leaf">心情签到</p>
        <h1 className="mt-2 text-balance font-display text-[clamp(1.8rem,7.2vw,2.9rem)] leading-[1.2] font-semibold tracking-[0.01em] text-ink">
          今天，心里是什么天气？
        </h1>
        <p className="mt-4 text-[1.02rem] leading-8 text-muted">
          不用想得太准确，选一个靠近的就好。没有哪种心情更好；想改，也可以随时改。
        </p>
      </header>

      <div className="mt-8 grid gap-6 lg:grid-cols-[minmax(0,1.06fr)_minmax(19rem,0.94fr)] lg:grid-rows-[auto_auto] lg:items-start lg:gap-x-10">
        <section
          aria-label="今天的心情和回应"
          className="rounded-card border border-line bg-paper p-5 shadow-paper sm:p-6 lg:col-start-2 lg:row-span-2 lg:row-start-1"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm leading-6 font-medium text-leaf">今天的小荔枝</p>
            <span
              className={`inline-flex items-center gap-1.5 rounded-tag px-2.5 py-1 text-xs leading-5 font-medium ${
                todayMood ? 'bg-leaf-soft text-leaf' : 'bg-paper-deep text-muted'
              }`}
            >
              {todayMood ? (
                <CheckIcon />
              ) : (
                <span aria-hidden="true" className="size-1.5 rounded-full bg-current" />
              )}
              {todayMood ? '今天已记下' : '今天还没记'}
            </span>
          </div>

          <div className="relative mx-auto mt-1 flex w-full flex-col items-center">
            <div
              aria-hidden="true"
              className="hero-halo pointer-events-none absolute top-1/2 left-1/2 h-[14rem] w-[14rem] -translate-x-1/2 -translate-y-1/2 rounded-full sm:h-[16rem] sm:w-[16rem]"
            />
            <LycheeMascot
              mood={currentMood?.mascotMood ?? 'calm'}
              label={
                currentMood
                  ? `小荔枝，今天${currentMood.label}的样子`
                  : '小荔枝，安静地陪着你'
              }
              className="mascot--compact relative z-10"
            />

            <div
              role="status"
              aria-live="polite"
              aria-atomic="true"
              className="relative z-10 mt-1 w-full rounded-[18px] border border-line bg-canvas px-4 py-3 text-center text-[0.95rem] leading-7 text-ink"
            >
              <span className="mr-2 font-display font-semibold text-leaf">小荔枝</span>
              {currentMood
                ? currentMood.response
                : '今天还没选也没关系。挑一个此刻最接近的就好。'}
            </div>
          </div>

          <p className="mt-4 text-center text-sm leading-6 text-muted">
            {currentMood
              ? `今天是「${currentMood.label}」。选好后只记在这台设备上，不会发给小荔枝。`
              : '选好后只记在这台设备上，不会发给小荔枝。'}
          </p>
          <p className="mt-1 text-center text-xs leading-5 text-muted">
            回应是示例文案，待小荔枝替换。
          </p>

          {storageNotice ? (
            <p role="status" className="mt-2 text-center text-sm leading-6 text-danger">
              {storageNotice}
            </p>
          ) : null}
        </section>

        <section
          aria-labelledby="mood-picker-title"
          className="lg:col-start-1 lg:row-start-1"
        >
          <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-1">
            <h2
              id="mood-picker-title"
              className="font-display text-2xl leading-snug font-semibold text-ink"
            >
              选一个靠近的
            </h2>
            <p className="text-sm leading-6 text-muted">今天只占一格</p>
          </div>
          <p className="mt-1.5 text-sm leading-7 text-muted">
            每种心情都会让小荔枝换一个样子。选中后还可以再改。
          </p>

          <div
            role="group"
            aria-label="选择今天的心情"
            className="mt-4 grid grid-cols-2 gap-3"
          >
            {moods.map((mood, index) => {
              const selected = todayMood === mood.id
              const isLastOddCard = index === moods.length - 1

              return (
                <button
                  key={mood.id}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => handleChooseMood(mood.id)}
                  className={`flex min-h-[6.5rem] items-start gap-3 rounded-[20px] border bg-paper p-4 text-left transition-[border-color,box-shadow,background-color] duration-200 sm:p-5 ${
                    isLastOddCard ? 'col-span-2 flex-row items-center sm:gap-4' : 'flex-col'
                  } ${
                    selected
                      ? 'border-transparent shadow-lifted ring-2 ring-ink'
                      : 'border-line hover:border-line-strong hover:shadow-paper'
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className={`inline-flex size-12 shrink-0 items-center justify-center rounded-[16px] ${moodToneClass[mood.id]}`}
                  >
                    <MoodMark mood={mood.id} className="size-9" />
                  </span>

                  <span className="block min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <span className="font-display text-xl leading-tight font-semibold text-ink">
                        {mood.label}
                      </span>
                      {selected ? (
                        <span className="inline-flex items-center gap-1 rounded-tag bg-leaf-soft px-2 py-0.5 text-[0.7rem] leading-5 font-medium text-leaf">
                          <CheckIcon />
                          今天已选
                        </span>
                      ) : null}
                    </span>
                    <span className="mt-1 block text-sm leading-6 text-muted">
                      {mood.subline}
                    </span>
                  </span>
                </button>
              )
            })}
          </div>
        </section>

        <section
          aria-labelledby="mood-week-title"
          className="rounded-card border border-line bg-paper p-4 shadow-paper sm:p-6 lg:col-start-1 lg:row-start-2"
        >
          <div className="flex flex-wrap items-end justify-between gap-x-4 gap-y-1">
            <div>
              <p className="text-sm leading-6 font-medium text-leaf">慢慢记</p>
              <h2
                id="mood-week-title"
                className="mt-1 font-display text-2xl leading-snug font-semibold text-ink"
              >
                最近七天
              </h2>
            </div>
            <p className="text-sm leading-6 text-muted">
              这七天记了 <span className="font-semibold text-ink">{recordedDays}</span> 天
            </p>
          </div>

          <ol
            aria-label="最近七天的心情记录"
            className="mt-4 grid grid-cols-7 gap-1 sm:mt-5 sm:gap-2"
          >
            {recentDays.map((day) => {
              const mood = day.mood ? moodById[day.mood] : null
              const relativeLabel = getRelativeDayLabel(
                day.date,
                todayKey,
                recentDays[recentDays.length - 2]?.date ?? '',
              )
              const isToday = day.date === todayKey

              return (
                <li key={day.date} className="min-w-0 text-center">
                  <time
                    dateTime={day.date}
                    title={day.date}
                    className={`block text-[0.68rem] leading-5 sm:text-xs ${
                      isToday ? 'font-semibold text-ink' : 'text-muted'
                    }`}
                  >
                    {relativeLabel}
                  </time>
                  <span
                    aria-hidden="true"
                    className={`mx-auto mt-1.5 flex size-8 items-center justify-center rounded-full sm:size-10 ${
                      day.mood
                        ? moodToneClass[day.mood]
                        : 'border border-dashed border-line-strong text-muted'
                    }`}
                  >
                    {day.mood ? (
                      <MoodMark mood={day.mood} className="size-5 sm:size-7" />
                    ) : (
                      <span className="text-sm leading-none">—</span>
                    )}
                  </span>
                  <span
                    className={`mt-1 block text-[0.65rem] leading-5 whitespace-nowrap min-[380px]:text-[0.7rem] sm:text-xs ${
                      mood ? 'text-ink' : 'text-muted'
                    }`}
                  >
                    {mood ? mood.label : '没记'}
                  </span>
                </li>
              )
            })}
          </ol>

          <p className="mt-4 text-sm leading-7 text-muted">
            不用每天都来。想起来的时候，记一笔就好。
          </p>
        </section>
      </div>
    </div>
  )
}
