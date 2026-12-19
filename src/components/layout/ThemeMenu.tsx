import { useId, useState } from 'react'
import { getThemeLabel, type ThemePreference } from '../../lib/theme'
import { useTheme } from '../theme/ThemeProvider'
import { Button, Dialog } from '../ui'

const themeOptions: { value: ThemePreference; label: string; detail: string }[] = [
  {
    value: 'auto',
    label: '跟着时间',
    detail: '白天是奶油汽水，19:00 后换上夏夜果园。',
  },
  {
    value: 'day',
    label: '白天',
    detail: '奶油荔枝汽水。',
  },
  {
    value: 'night',
    label: '夏夜',
    detail: '夏夜果园，一盏暖灯。',
  },
]

function SunIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" className="size-[1.15rem]" fill="none">
      <circle cx="10" cy="10" r="3.2" stroke="currentColor" strokeWidth="1.7" />
      <path
        d="M10 2.3v1.6M10 16.1v1.6M2.3 10h1.6M16.1 10h1.6M4.55 4.55l1.15 1.15M14.3 14.3l1.15 1.15M15.45 4.55L14.3 5.7M5.7 14.3l-1.15 1.15"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinecap="round"
      />
    </svg>
  )
}

function MoonIcon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20" className="size-[1.15rem]" fill="none">
      <path
        d="M15.4 12.8A6.4 6.4 0 0 1 7.2 4.6a6.4 6.4 0 1 0 8.2 8.2Z"
        stroke="currentColor"
        strokeWidth="1.7"
        strokeLinejoin="round"
      />
    </svg>
  )
}

export function ThemeMenu() {
  const { theme, preference, setPreference, storageOk } = useTheme()
  const [open, setOpen] = useState(false)
  const groupName = useId()
  const inputIdPrefix = useId()
  const themeLabel = getThemeLabel(theme)
  const isAuto = preference === 'auto'
  const themeShortLabel = theme === 'night' ? '夏夜' : '白天'
  const switchLabel = `${themeShortLabel}，打开小屋的光线设置（当前为${themeLabel}）`

  return (
    <>
      <button
        type="button"
        aria-label={switchLabel}
        aria-haspopup="dialog"
        aria-expanded={open}
        title={`小屋的光线：${themeLabel}`}
        onClick={() => setOpen(true)}
        className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center gap-1.5 rounded-button border border-line bg-paper px-2.5 text-sm font-medium text-muted shadow-paper transition-colors duration-200 hover:border-line-strong hover:text-ink sm:px-3"
      >
        {theme === 'night' ? <MoonIcon /> : <SunIcon />}
        <span className="hidden sm:inline">{themeShortLabel}</span>
      </button>

      <Dialog
        open={open}
        onClose={() => setOpen(false)}
        title="小屋的光线"
        description="小屋会按本地时间换灯，也可以自己选。"
        size="compact"
        footer={
          <Button type="button" variant="secondary" onClick={() => setOpen(false)}>
            好了
          </Button>
        }
      >
        <fieldset>
          <legend className="sr-only">选择小屋的光线</legend>
          <div className="space-y-2.5">
            {themeOptions.map((option) => {
              const inputId = `${inputIdPrefix}-${option.value}`
              const checked = preference === option.value

              return (
                <label
                  key={option.value}
                  htmlFor={inputId}
                  className={`flex cursor-pointer items-start gap-3 rounded-lg border p-3 transition-colors duration-200 ${
                    checked
                      ? 'border-leaf bg-leaf-soft'
                      : 'border-line bg-canvas hover:border-line-strong'
                  }`}
                >
                  <input
                    id={inputId}
                    type="radio"
                    name={groupName}
                    value={option.value}
                    checked={checked}
                    aria-label={option.label}
                    onChange={() => setPreference(option.value)}
                    className="mt-1 size-4 shrink-0 accent-lychee"
                  />
                  <span className="min-w-0">
                    <span className="block text-[0.95rem] leading-6 font-semibold text-ink">
                      {option.label}
                    </span>
                    <span className="mt-0.5 block text-sm leading-6 text-muted">
                      {option.detail}
                    </span>
                  </span>
                </label>
              )
            })}
          </div>
        </fieldset>

        <p className="mt-4 text-sm leading-6 text-muted">
          {isAuto
            ? `现在是自动换灯，正显示${themeLabel}。`
            : `现在由你手动选择，正显示${themeLabel}。`}
        </p>
        {!storageOk ? (
          <p role="status" className="mt-2 text-sm leading-6 text-danger">
            这个浏览器暂时记不住光线选择，不过这一次会先生效。
          </p>
        ) : null}
      </Dialog>
    </>
  )
}
