import { useState } from 'react'
import {
  getTreeFruitPosition,
  getTreeFruitSprite,
  getTreeFruitSpriteTransform,
  getTreeStage,
  TREE_STAGE_SCALES,
  type TreeFruitRecord,
} from '../../lib/tree'
import { TreeFallbackSvg } from './TreeFallbackSvg'
import './tree.css'

const TREE_IMAGE_DESKTOP = '/images/tree/tree-lychee-desktop-1600.webp'
const TREE_IMAGE_MOBILE = '/images/tree/tree-lychee-mobile-800.webp'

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
  const scale = TREE_STAGE_SCALES[stage.index] ?? 1
  const [imageState, setImageState] = useState<'loading' | 'ready' | 'error'>('loading')
  const [imageAttempt, setImageAttempt] = useState(0)
  const sortedFruits = [...fruits].sort((left, right) => left.slot - right.slot)

  return (
    <div
      className={`tree-canvas tree-canvas--${stage.key}`}
      data-tree-stage={stage.key}
      data-tree-count={fruits.length}
      data-tree-image-state={imageState}
    >
      <div
        className="tree-image-stage"
        style={{ transform: `scale(${scale})` }}
        aria-hidden="true"
      >
        <picture key={imageAttempt}>
          <source
            media="(max-width: 767px)"
            srcSet={`${TREE_IMAGE_MOBILE}?v=${imageAttempt}`}
            width={800}
            height={450}
          />
          <img
            key={imageAttempt}
            src={`${TREE_IMAGE_DESKTOP}?v=${imageAttempt}`}
            width={1600}
            height={900}
            alt=""
            aria-hidden="true"
            className={`tree-photo ${imageState === 'ready' ? 'is-ready' : ''}`}
            loading="eager"
            decoding="async"
            draggable={false}
            onLoad={() => setImageState('ready')}
            onError={() => setImageState('error')}
          />
        </picture>
      </div>

      {imageState !== 'ready' ? (
        <div
          className="tree-fallback-stage"
          style={{ transform: `scale(${scale})` }}
          aria-hidden="true"
        >
          <TreeFallbackSvg stageIndex={stage.index} scale={scale} />
        </div>
      ) : null}

      {imageState === 'loading' ? (
        <p className="tree-image-note" role="status">树正在长出来，先用原来的手绘小树…</p>
      ) : null}
      {imageState === 'error' ? (
        <div className="tree-image-error" role="status">
          <span>新树插画暂时没加载出来，先用原来的手绘小树；所有愿望仍然可以点。</span>
          <button
            type="button"
            onClick={() => {
              setImageState('loading')
              setImageAttempt((value) => value + 1)
            }}
          >
            再试一次插画
          </button>
        </div>
      ) : null}

      {stage.index >= 3 ? (
        <div className="tree-photo-glow" aria-hidden="true" />
      ) : null}
      {stage.index >= 4 ? (
        <div className="tree-photo-fireflies" aria-hidden="true">
          <span /><span /><span /><span /><span />
        </div>
      ) : null}

      {sortedFruits.map((fruit) => {
        const position = getTreeFruitPosition(fruit.slot)
        const selected = selectedFruitId === fruit.id
        const sprite = getTreeFruitSprite(fruit.slot)
        const { rotation, visualScale } = getTreeFruitSpriteTransform(fruit.slot)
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
              <img
                className="tree-fruit__photo"
                src={sprite}
                alt=""
                aria-hidden="true"
                width={160}
                height={160}
                loading="eager"
                decoding="async"
                draggable={false}
                style={{ transform: `rotate(${rotation}deg) scale(${visualScale})` }}
                onError={(event) => {
                  event.currentTarget.style.display = 'none'
                  event.currentTarget.closest('button')?.classList.add('tree-fruit--image-failed')
                }}
              />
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
