import { useId } from 'react'
import type { MascotMood } from '../../content/mascot'
import './lychee-mascot.css'

const BODY_PATH =
  'M 102 70.3 C 108.74 70.3, 116.26 66.41, 122.21 67.52 C 128.16 68.63, 131.87 74.62, 137.7 76.96 C 143.54 79.3, 152.85 78.55, 157.2 81.58 C 161.56 84.61, 160.48 91.09, 163.84 95.15 C 167.21 99.21, 175.82 101.8, 177.41 105.94 C 179 110.08, 173.41 115.31, 173.41 120 C 173.41 124.69, 179 129.92, 177.41 134.06 C 175.82 138.2, 167.21 140.79, 163.84 144.85 C 160.48 148.91, 161.56 155.39, 157.2 158.42 C 152.85 161.45, 143.54 160.7, 137.7 163.04 C 131.87 165.38, 128.16 171.37, 122.21 172.48 C 116.26 173.59, 108.74 169.7, 102 169.7 C 95.26 169.7, 87.74 173.59, 81.79 172.48 C 75.84 171.37, 72.13 165.38, 66.3 163.04 C 60.46 160.7, 51.15 161.45, 46.8 158.42 C 42.44 155.39, 43.52 148.91, 40.16 144.85 C 36.79 140.79, 28.18 138.2, 26.59 134.06 C 25 129.92, 30.59 124.69, 30.59 120 C 30.59 115.31, 25 110.08, 26.59 105.94 C 28.18 101.8, 36.79 99.21, 40.16 95.15 C 43.52 91.09, 42.44 84.61, 46.8 81.58 C 51.15 78.55, 60.46 79.3, 66.29 76.96 C 72.13 74.62, 75.84 68.63, 81.79 67.52 C 87.74 66.41, 95.26 70.3, 102 70.3 Z'

const shellArcs = [
  'M 45 98 Q 49 92 56 93',
  'M 38 115 Q 42 110 49 112',
  'M 37 132 Q 43 127 50 129',
  'M 49 148 Q 54 143 61 145',
  'M 65 160 Q 70 155 77 157',
  'M 151 91 Q 158 92 162 98',
  'M 160 110 Q 167 113 169 119',
  'M 163 130 Q 169 133 169 140',
  'M 153 149 Q 159 152 159 158',
  'M 127 160 Q 132 156 138 158',
]

const partTransforms: Record<
  MascotMood,
  { figure?: string; leaves?: string; stems?: string; leftArm?: string; rightArm?: string }
> = {
  calm: {},
  happy: {
    leaves: 'rotate(-4 123 73)',
    stems: 'translate(0 -1.2)',
  },
  sleepy: {
    figure: 'translate(0 2)',
  },
  listening: {
    figure: 'rotate(1.6 102 150)',
    leaves: 'rotate(4 124 74)',
    leftArm: 'rotate(-28 34 132)',
  },
  shy: {
    leaves: 'rotate(6 124 74)',
  },
  cheer: {
    leaves: 'rotate(-7 123 73)',
    stems: 'translate(0 -2)',
    leftArm: 'rotate(-18 34 132)',
    rightArm: 'rotate(18 170 132)',
  },
}

export interface LycheeMascotProps {
  mood?: MascotMood
  onInteract?: () => void
  pulseKey?: number
  label?: string
  className?: string
}

/**
 * 小荔枝是原创的 SVG 角色：三根枝梗、剥壳奶油环、两片朝右的绿叶、
 * 带小壳点的果身，以及细线一样的手脚。所有部件都由路径和形状绘制。
 */
export function LycheeMascot({
  mood = 'calm',
  onInteract,
  pulseKey = 0,
  label,
  className = '',
}: LycheeMascotProps) {
  const rawId = useId()
  const uid = `lychee-${rawId.replace(/[^a-zA-Z0-9_-]/g, '')}`
  const shellGradientId = `${uid}-shell`
  const shellShadeId = `${uid}-shade`
  const shellClipId = `${uid}-clip`
  const part = partTransforms[mood]
  const cheeksAreBrighter = mood === 'happy' || mood === 'shy' || mood === 'cheer'
  const isInteractive = typeof onInteract === 'function'
  const accessibleLabel = label ?? (isInteractive ? '小荔枝，点一下打个招呼' : '小荔枝')

  const visual = (
    <>
      <span className="mascot__breath" aria-hidden="true">
        <span
          key={pulseKey}
          className={`mascot__tap ${pulseKey > 0 ? 'mascot__tap--active' : ''}`}
        >
          <svg
            viewBox="0 0 200 200"
            className="mascot__canvas"
            role="presentation"
            focusable="false"
          >
            <defs>
              <linearGradient
                id={shellGradientId}
                gradientUnits="userSpaceOnUse"
                x1="88"
                y1="68"
                x2="118"
                y2="174"
              >
                <stop offset="0" stopColor="var(--xlz-mascot-shell-top)" />
                <stop offset="0.48" stopColor="var(--xlz-mascot-shell-mid)" />
                <stop offset="1" stopColor="var(--xlz-mascot-shell-bottom)" />
              </linearGradient>
              <radialGradient
                id={shellShadeId}
                gradientUnits="userSpaceOnUse"
                cx="58"
                cy="164"
                r="86"
              >
                <stop offset="0" stopColor="var(--xlz-mascot-shell-shade)" stopOpacity="0.5" />
                <stop offset="0.58" stopColor="var(--xlz-mascot-shell-shade)" stopOpacity="0.12" />
                <stop offset="1" stopColor="var(--xlz-mascot-shell-shade)" stopOpacity="0" />
              </radialGradient>
              <clipPath id={shellClipId}>
                <path d={BODY_PATH} />
              </clipPath>
            </defs>

            <g transform={part.figure}>
              {/* 两片叶子都朝右，上大下小；藏在枝梗后面。 */}
              <g transform={part.leaves}>
                <path
                  d="M 120 68 C 133 48 156 35 184 33 C 183 54 164 74 123 77 Z"
                  fill="var(--xlz-mascot-leaf)"
                  stroke="var(--xlz-mascot-leaf-vein)"
                  strokeWidth="3"
                  strokeLinejoin="round"
                />
                <path
                  d="M 131 67 C 145 55 159 45 173 39"
                  fill="none"
                  stroke="var(--xlz-mascot-leaf-vein)"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  opacity="0.72"
                />
                <path
                  d="M 153 51 L 156 44 M 145 56 L 147 49"
                  fill="none"
                  stroke="var(--xlz-mascot-leaf-vein)"
                  strokeWidth="1.8"
                  strokeLinecap="round"
                  opacity="0.58"
                />
                <path
                  d="M 123 76 C 144 70 171 72 189 83 C 171 98 145 98 121 86 Z"
                  fill="var(--xlz-mascot-leaf)"
                  stroke="var(--xlz-mascot-leaf-vein)"
                  strokeWidth="3"
                  strokeLinejoin="round"
                />
                <path
                  d="M 131 82 C 146 78 162 79 177 83"
                  fill="none"
                  stroke="var(--xlz-mascot-leaf-vein)"
                  strokeWidth="2.1"
                  strokeLinecap="round"
                  opacity="0.72"
                />
              </g>

              {/* 剥开的奶油色壳环藏在枝梗和果身后面。 */}
              <path
                d="M 70 79 C 67 57 82 45 101 45 C 121 45 135 58 134 79"
                fill="none"
                stroke="var(--xlz-mascot-ring)"
                strokeWidth="8.5"
                strokeLinecap="round"
              />

              <g transform={part.stems}>
                <g fill="none" strokeLinecap="round">
                  <path
                    d="M 84 73 Q 76 58 66.5 43.8"
                    stroke="var(--xlz-mascot-outline)"
                    strokeWidth="12"
                  />
                  <path
                    d="M 84 73 Q 76 58 66.5 43.8"
                    stroke="var(--xlz-mascot-branch)"
                    strokeWidth="7.4"
                  />
                  <path
                    d="M 102 73 Q 101 48 99.2 29.6"
                    stroke="var(--xlz-mascot-outline)"
                    strokeWidth="12"
                  />
                  <path
                    d="M 102 73 Q 101 48 99.2 29.6"
                    stroke="var(--xlz-mascot-branch)"
                    strokeWidth="7.4"
                  />
                  <path
                    d="M 118 73 Q 126 57 134.5 45"
                    stroke="var(--xlz-mascot-outline)"
                    strokeWidth="12"
                  />
                  <path
                    d="M 118 73 Q 126 57 134.5 45"
                    stroke="var(--xlz-mascot-branch)"
                    strokeWidth="7.4"
                  />
                </g>
                <g fill="var(--xlz-mascot-branch-cut)" stroke="var(--xlz-mascot-outline)" strokeWidth="2.7">
                  <ellipse cx="64.8" cy="41.6" rx="5.5" ry="6.7" transform="rotate(-28 64.8 41.6)" />
                  <ellipse cx="99" cy="27.2" rx="5.7" ry="6.2" />
                  <ellipse cx="136.3" cy="43.2" rx="5.4" ry="6.6" transform="rotate(32 136.3 43.2)" />
                </g>
              </g>

              {/* 细线四肢先从果身后面伸出。 */}
              <g fill="none" stroke="var(--xlz-mascot-outline)" strokeWidth="4.3" strokeLinecap="round">
                <path d="M 84 169 L 84 183 C 84 187 81 187.5 77 186.5" />
                <path d="M 120 169 L 120 183 C 120 187 123 187.5 127 186.5" />
              </g>

              <g transform={part.leftArm}>
                <g fill="none" stroke="var(--xlz-mascot-outline)" strokeWidth="4.1" strokeLinecap="round">
                  <path d="M 35 132 Q 25 133 18 139" />
                </g>
                <circle cx="16.6" cy="140.1" r="3.2" fill="var(--xlz-mascot-outline)" />
              </g>
              <g transform={part.rightArm}>
                <g fill="none" stroke="var(--xlz-mascot-outline)" strokeWidth="4.1" strokeLinecap="round">
                  <path d="M 169 132 Q 179 132 186 138.5" />
                </g>
                <circle cx="188" cy="139.6" r="3.2" fill="var(--xlz-mascot-outline)" />
              </g>

              {/* 有波瓣的果身和暖色渐变。 */}
              <path
                d={BODY_PATH}
                fill={`url(#${shellGradientId})`}
                stroke="var(--xlz-mascot-outline)"
                strokeWidth="4.4"
                strokeLinejoin="round"
              />
              <g clipPath={`url(#${shellClipId})`}>
                <ellipse cx="64" cy="166" rx="70" ry="44" fill={`url(#${shellShadeId})`} />
                <ellipse
                  cx="116"
                  cy="160"
                  rx="48"
                  ry="15"
                  fill="var(--xlz-mascot-shell-bottom)"
                  opacity="0.3"
                />
                <path
                  d="M 47 90 C 55 79 68 74 80 73"
                  fill="none"
                  stroke="var(--xlz-mascot-shell-top)"
                  strokeWidth="7"
                  strokeLinecap="round"
                  opacity="0.58"
                />
              </g>

              {/* 壳纹只留在脸的两侧。 */}
              <g fill="none" stroke="var(--xlz-mascot-shell-arc)" strokeWidth="3.1" strokeLinecap="round" opacity="0.68">
                {shellArcs.map((arc) => (
                  <path key={arc} d={arc} />
                ))}
              </g>

              <g
                className="mascot__cheeks"
                fill="var(--xlz-mascot-cheek)"
                style={{ opacity: cheeksAreBrighter ? 0.52 : 0.16 }}
              >
                <ellipse cx="63" cy="126.5" rx="10" ry="5.4" />
                <ellipse cx="141" cy="126.5" rx="10" ry="5.4" />
              </g>

              {/* 两只竖椭圆眼，右眼右下方保留一颗小壳点。 */}
              {mood === 'happy' ? (
                <g fill="none" stroke="var(--xlz-mascot-face)" strokeWidth="4.3" strokeLinecap="round">
                  <path d="M 71 113 Q 78.5 104.8 86 113" />
                  <path d="M 118 113 Q 125.5 104.8 133 113" />
                </g>
              ) : null}
              {mood === 'shy' ? (
                <g fill="none" stroke="var(--xlz-mascot-face)" strokeWidth="4.2" strokeLinecap="round">
                  <path d="M 71.5 112 Q 78.5 118.5 85.5 112" />
                  <path d="M 118.5 112 Q 125.5 118.5 132.5 112" />
                </g>
              ) : null}
              {mood === 'calm' || mood === 'listening' ? (
                <g className="mascot__eye" fill="var(--xlz-mascot-face)">
                  <ellipse
                    cx="78.5"
                    cy="112.5"
                    rx={mood === 'listening' ? 5.7 : 5.2}
                    ry={mood === 'listening' ? 9.2 : 8.2}
                  />
                  <ellipse
                    cx="125.5"
                    cy="112.5"
                    rx={mood === 'listening' ? 5.7 : 5.2}
                    ry={mood === 'listening' ? 9.2 : 8.2}
                  />
                </g>
              ) : null}
              {mood === 'sleepy' ? (
                <g>
                  <g fill="var(--xlz-mascot-face)">
                    <ellipse cx="78.5" cy="114" rx="5.4" ry="3.1" />
                    <ellipse cx="125.5" cy="114" rx="5.4" ry="3.1" />
                  </g>
                  <g fill="none" stroke="var(--xlz-mascot-face)" strokeWidth="3.6" strokeLinecap="round">
                    <path d="M 71 110.5 Q 78.5 107.5 86 110.5" />
                    <path d="M 118 110.5 Q 125.5 107.5 133 110.5" />
                  </g>
                </g>
              ) : null}
              {mood === 'cheer' ? (
                <g>
                  <g fill="var(--xlz-mascot-face)">
                    <ellipse cx="78.5" cy="112.5" rx="5.5" ry="9" />
                    <ellipse cx="125.5" cy="112.5" rx="5.5" ry="9" />
                  </g>
                  <g fill="var(--xlz-mascot-branch-cut)">
                    <circle cx="76.7" cy="109.2" r="1.35" />
                    <circle cx="123.7" cy="109.2" r="1.35" />
                  </g>
                </g>
              ) : null}

              <circle cx="137.5" cy="123" r="2.3" fill="var(--xlz-mascot-face)" />

              {mood === 'sleepy' ? (
                <ellipse cx="102" cy="131" rx="3.6" ry="4.4" fill="var(--xlz-mascot-face)" />
              ) : null}
              {mood === 'cheer' ? (
                <path
                  d="M 94 126 Q 102 140 110 126 Z"
                  fill="var(--xlz-mascot-face)"
                  stroke="var(--xlz-mascot-face)"
                  strokeWidth="2.4"
                  strokeLinejoin="round"
                />
              ) : null}
              {mood === 'calm' || mood === 'listening' ? (
                <path
                  d="M 94 128 Q 102 135 110 128"
                  fill="none"
                  stroke="var(--xlz-mascot-face)"
                  strokeWidth="3.8"
                  strokeLinecap="round"
                />
              ) : null}
              {mood === 'happy' ? (
                <path
                  d="M 92 126 Q 102 140 112 126"
                  fill="none"
                  stroke="var(--xlz-mascot-face)"
                  strokeWidth="3.8"
                  strokeLinecap="round"
                />
              ) : null}
              {mood === 'shy' ? (
                <path
                  d="M 96 128 Q 102 133 108 128"
                  fill="none"
                  stroke="var(--xlz-mascot-face)"
                  strokeWidth="3.8"
                  strokeLinecap="round"
                />
              ) : null}
            </g>
          </svg>
        </span>
      </span>
    </>
  )

  if (!isInteractive) {
    return (
      <div
        role="img"
        className={`mascot mascot--static ${className}`}
        data-mood={mood}
        aria-label={accessibleLabel}
      >
        {visual}
      </div>
    )
  }

  return (
    <button
      type="button"
      className={`mascot ${className}`}
      data-mood={mood}
      aria-label={accessibleLabel}
      onClick={onInteract}
    >
      {visual}
    </button>
  )
}
