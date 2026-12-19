import {
  getTreeFruitPosition,
  getTreeStage,
  type TreeFruitRecord,
} from '../../lib/tree'
import './tree.css'

export function LycheeTree({
  fruits,
  selectedFruitId,
  onSelect,
}: {
  fruits: readonly TreeFruitRecord[]
  selectedFruitId: string | null
  onSelect: (fruitId: string) => void
}) {
  const stage = getTreeStage(fruits.length)
  const scale = [0.42, 0.58, 0.75, 0.92, 1][stage.index] ?? 1
  const sortedFruits = [...fruits].sort((left, right) => left.slot - right.slot)

  return (
    <div
      className={`tree-canvas tree-canvas--${stage.key}`}
      data-tree-stage={stage.key}
      data-tree-count={fruits.length}
    >
      <svg
        viewBox="0 0 480 520"
        className="tree-illustration"
        aria-hidden="true"
        focusable="false"
      >
        <ellipse cx="240" cy="462" rx="188" ry="24" fill="#b7c89f" opacity="0.52" />
        <ellipse cx="240" cy="472" rx="138" ry="13" fill="#8ca578" opacity="0.34" />

        {stage.index >= 3 ? (
          <g className="tree-glow-halo" opacity={stage.index >= 4 ? 0.95 : 0.45}>
            <circle cx="240" cy="198" r="208" fill="#f6d58b" opacity="0.12" />
            <circle cx="240" cy="198" r="162" fill="#f8d996" opacity="0.17" />
            <circle cx="240" cy="198" r="112" fill="#f9df9e" opacity="0.18" />
          </g>
        ) : null}

        <g>
          <path
            d="M214 470c14-42 17-86 13-127-3-29-13-58-19-86l-25-15 26 8c4-27 3-53 4-79l13-1c0 29 3 56 9 81l27-12-22 22c-7 32-8 60-6 92 2 42 10 78 23 116z"
            fill="#8d634d"
          />
          <path
            d="M220 462c13-44 16-82 13-124-2-25-8-49-14-72"
            fill="none"
            stroke="#b98c6d"
            strokeWidth="8"
            strokeLinecap="round"
            opacity="0.52"
          />
          <path
            d="M222 268c-26-24-52-37-83-43m82 46c34-25 63-36 99-39m-101 21c-4-35 7-63 19-86m-18 98c19-21 49-37 82-45"
            fill="none"
            stroke="#86634d"
            strokeWidth="12"
            strokeLinecap="round"
          />
          <path d="M158 474c28-12 56-17 87-16 29-1 50 5 76 17-46 8-116 7-163-1z" fill="#7e5d48" />
        </g>

        <g transform={`translate(240 188) scale(${scale}) translate(-240 -188)`}>
          <circle cx="146" cy="164" r="77" fill="#709a64" />
          <circle cx="214" cy="118" r="87" fill="#7fa96d" />
          <circle cx="302" cy="128" r="84" fill="#6b9765" />
          <circle cx="354" cy="188" r="70" fill="#7ea66d" />
          <circle cx="235" cy="220" r="103" fill="#7ea76c" />
          <circle cx="312" cy="232" r="72" fill="#759e67" />
          <circle cx="170" cy="226" r="62" fill="#6f9862" />
          <path
            d="M132 170c15-24 42-37 68-41m60 103c24-17 35-36 40-61m21-50c18 20 30 44 32 68"
            fill="none"
            stroke="#a1c58e"
            strokeWidth="5"
            strokeLinecap="round"
            opacity="0.45"
          />
          {stage.index >= 3 ? (
            <g fill="#d3e5b9" opacity="0.58">
              <ellipse cx="176" cy="138" rx="12" ry="6" transform="rotate(-34 176 138)" />
              <ellipse cx="315" cy="116" rx="13" ry="6" transform="rotate(28 315 116)" />
              <ellipse cx="364" cy="211" rx="12" ry="6" transform="rotate(42 364 211)" />
              <ellipse cx="278" cy="258" rx="12" ry="6" transform="rotate(-20 278 258)" />
              <ellipse cx="141" cy="245" rx="11" ry="5" transform="rotate(30 141 245)" />
            </g>
          ) : null}
        </g>

        {stage.index >= 4 ? (
          <g className="tree-fireflies" fill="#ffe6a2">
            <circle className="tree-firefly tree-firefly--one" cx="98" cy="104" r="3" />
            <circle className="tree-firefly tree-firefly--two" cx="388" cy="108" r="2.6" />
            <circle className="tree-firefly tree-firefly--three" cx="406" cy="264" r="3.2" />
            <circle className="tree-firefly tree-firefly--four" cx="76" cy="300" r="2.5" />
            <circle className="tree-firefly tree-firefly--five" cx="318" cy="62" r="2.3" />
          </g>
        ) : null}
      </svg>

      {sortedFruits.map((fruit) => {
        const position = getTreeFruitPosition(fruit.slot)
        const selected = selectedFruitId === fruit.id
        return (
          <button
            key={fruit.id}
            type="button"
            className="tree-fruit"
            style={{ left: `${position.xPercent}%`, top: `${position.yPercent}%` }}
            aria-label={`第 ${fruit.slot} 颗小荔枝：${fruit.nickname_snapshot} 的愿望`}
            aria-pressed={selected}
            onClick={() => onSelect(fruit.id)}
          >
            <span className="tree-fruit__dot" aria-hidden="true">
              <span className="tree-fruit__shine" />
            </span>
          </button>
        )
      })}
      <span className="tree-growth-label" aria-hidden="true">
        {stage.label}
      </span>
    </div>
  )
}
