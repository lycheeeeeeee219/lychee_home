import type { MoodId } from '../../content/moods'

const commonStroke = {
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 2.4,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
}

/** 五种心情各自的小插画；不是 emoji，颜色随父级的文字色变化。 */
export function MoodMark({ mood, className = 'size-10' }: { mood: MoodId; className?: string }) {
  return (
    <svg
      viewBox="0 0 48 48"
      className={className}
      aria-hidden="true"
      focusable="false"
    >
      {mood === 'energy' ? (
        <g {...commonStroke}>
          <path d="M10 31a14 14 0 0 1 28 0" />
          <path d="M24 8v4M11.5 14.5l2.8 2.8M36.5 14.5l-2.8 2.8M6 31h4M38 31h4" />
          <path d="M8 37h32" opacity="0.45" />
        </g>
      ) : null}

      {mood === 'happy' ? (
        <>
          <g {...commonStroke}>
            <circle cx="23" cy="27" r="13" />
            <path d="M17 31q6 5 12 0" />
          </g>
          <g fill="currentColor">
            <circle cx="18" cy="24" r="1.5" />
            <circle cx="28" cy="24" r="1.5" />
            <path d="M38 7l1.3 4 4 1.3-4 1.3-1.3 4-1.3-4-4-1.3 4-1.3Z" />
          </g>
        </>
      ) : null}

      {mood === 'calm' ? (
        <g {...commonStroke}>
          <path d="M9 25C13 15 24 11 37 13c-1 11-8 20-19 19-4-1-8-4-9-7Z" />
          <path d="M11 25c7-1 14-4 21-8" opacity="0.7" />
          <path d="M8 38c5-3 9 3 14 0s9-3 16 0" />
        </g>
      ) : null}

      {mood === 'tired' ? (
        <g {...commonStroke}>
          <rect x="7" y="16" width="34" height="23" rx="11" />
          <path d="M15 25q3 2.5 6 0M27 25q3 2.5 6 0" />
          <path d="M17 32q7 4 14 0" />
          <path d="M12 12l2 2M36 12l-2 2" opacity="0.55" />
        </g>
      ) : null}

      {mood === 'quiet' ? (
        <>
          <path
            d="M30 9c-12 3-18 16-11 26 4 6 12 8 19 5-11-4-14-17-8-31Z"
            fill="currentColor"
          />
          <g fill="currentColor">
            <circle cx="36" cy="15" r="1.5" />
            <circle cx="41" cy="24" r="1" />
          </g>
        </>
      ) : null}
    </svg>
  )
}
