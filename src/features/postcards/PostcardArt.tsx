import { useEffect, useState } from 'react'
import {
  getPostcardIllustration,
  type PostcardIllustrationKey,
} from '../../content/postcards'

interface PostcardArtProps {
  illustrationKey: PostcardIllustrationKey
  className?: string
  decorative?: boolean
}

const INLINE_SVG_KEYS = new Set<string>([
  'orchard_morning',
  'lychee_tea',
  'rain_window',
  'night_lantern',
])

/** 原有 4 张为内联 SVG，新 8 张为本地 WebP；都不加载外链或用户上传图片。 */
export function PostcardArt({ illustrationKey, className = '', decorative = false }: PostcardArtProps) {
  const [imageFailed, setImageFailed] = useState(false)
  useEffect(() => {
    setImageFailed(false)
  }, [illustrationKey])

  const illustration = getPostcardIllustration(illustrationKey)
  const label = illustration
    ? `${illustration.label}：${illustration.description}`
    : '小荔枝的明信片插画'
  const isRaster = illustration !== undefined && !INLINE_SVG_KEYS.has(illustrationKey)

  if (isRaster && !imageFailed) {
    return (
      <img
        src={`/images/postcards/${illustrationKey}.webp`}
        className={`${className} object-cover`}
        alt={decorative ? '' : label}
        role={decorative ? undefined : 'img'}
        aria-hidden={decorative ? 'true' : undefined}
        width={1280}
        height={720}
        loading="lazy"
        decoding="async"
        draggable={false}
        onError={() => setImageFailed(true)}
      />
    )
  }

  return (
    <svg
      viewBox="0 0 320 180"
      className={className}
      role={decorative ? undefined : 'img'}
      aria-label={decorative ? undefined : label}
      aria-hidden={decorative ? 'true' : undefined}
      focusable="false"
    >
      {illustrationKey === 'orchard_morning' ? (
        <>
          <rect width="320" height="180" rx="18" fill="#f8e6c5" />
          <circle cx="248" cy="45" r="26" fill="#f6c56d" />
          <path d="M0 128c52-22 102-18 148 3 46-25 104-31 172-4v53H0z" fill="#adc79f" />
          <path d="M0 153c62-17 106-12 151 4 47-14 104-15 169-2v25H0z" fill="#84a97b" />
          <path d="M84 154V99m0 17-25-18m25 9 27-25m-27 37 25-16" stroke="#6a503d" strokeWidth="7" strokeLinecap="round" fill="none" />
          <circle cx="54" cy="74" r="30" fill="#5f8a64" />
          <circle cx="92" cy="64" r="34" fill="#6b9a6b" />
          <circle cx="116" cy="91" r="25" fill="#58815d" />
          <g fill="#c95d5a">
            <circle cx="48" cy="82" r="5.5" />
            <circle cx="71" cy="67" r="5" />
            <circle cx="94" cy="78" r="6" />
            <circle cx="112" cy="86" r="4.5" />
            <circle cx="63" cy="95" r="4.5" />
          </g>
          <path d="M152 50q8-7 16 0 8-7 16 0" stroke="#7a6853" strokeWidth="2.5" fill="none" strokeLinecap="round" />
          <path d="M202 72q5-4 10 0 5-4 10 0" stroke="#7a6853" strokeWidth="2" fill="none" strokeLinecap="round" />
        </>
      ) : null}
      {illustrationKey === 'lychee_tea' ? (
        <>
          <rect width="320" height="180" rx="18" fill="#fff0df" />
          <circle cx="72" cy="48" r="34" fill="#f8d9cb" />
          <circle cx="266" cy="129" r="49" fill="#f5c8bc" />
          <ellipse cx="160" cy="155" rx="109" ry="15" fill="#e7c8aa" />
          <path d="M111 72h98l-12 76c-1.5 9-8 14-17 14h-40c-9 0-15.5-5-17-14z" fill="#fffdf7" stroke="#c69d86" strokeWidth="3" />
          <path d="M121 99h78l-7 43c-1 7-5 11-11 11h-42c-6 0-10-4-11-11z" fill="#d88772" />
          <rect x="123" y="106" width="21" height="19" rx="4" fill="#f9e7d8" opacity="0.86" />
          <rect x="155" y="112" width="18" height="17" rx="4" fill="#f9e7d8" opacity="0.7" />
          <circle cx="194" cy="119" r="5" fill="#f9e7d8" opacity="0.78" />
          <circle cx="139" cy="139" r="4" fill="#f9e7d8" opacity="0.6" />
          <circle cx="167" cy="144" r="3" fill="#f9e7d8" opacity="0.6" />
          <path d="M174 72V31m0 0 20 8-20 10" stroke="#91a97d" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" fill="none" />
          <circle cx="88" cy="135" r="17" fill="#bd5d61" />
          <path d="M81 122c5-9 13-10 19-6m-15 11-6-7m23 0 6-6" stroke="#6a8b64" strokeWidth="4" strokeLinecap="round" fill="none" />
          <path d="M225 58q-18 12-16 32" stroke="#d4ad98" strokeWidth="3" strokeLinecap="round" strokeDasharray="3 8" fill="none" />
        </>
      ) : null}
      {illustrationKey === 'rain_window' ? (
        <>
          <rect width="320" height="180" rx="18" fill="#dfe9e2" />
          <rect x="53" y="18" width="172" height="121" rx="10" fill="#f8f3e7" stroke="#b39d82" strokeWidth="5" />
          <rect x="68" y="32" width="142" height="92" rx="4" fill="#b8d1c8" />
          <path d="M138 32v92m-70-46h142" stroke="#f8f3e7" strokeWidth="7" />
          <g stroke="#eaf4ee" strokeWidth="2.5" strokeLinecap="round">
            <path d="M85 45v15m16 6v20m14-17v10m23 6v14m16-33v12m15 8v17m14-31v16m-62 10v16m68-7v12" />
          </g>
          <path d="M188 59c15 0 23 9 23 19s-8 19-23 19" fill="#88b0a3" />
          <path d="M253 139V86l-16-10v63m33 10V87l14-9v61" stroke="#886b55" strokeWidth="7" strokeLinecap="round" fill="none" />
          <path d="M246 92c-16-3-21-18-12-29 9 5 15 16 12 29zm0 0c16-2 24-15 19-27-8 2-17 12-19 27z" fill="#6e966c" />
          <rect x="43" y="139" width="224" height="14" rx="7" fill="#b88f6c" />
          <rect x="92" y="137" width="58" height="34" rx="7" fill="#c77862" />
          <path d="M119 137V97" stroke="#6e966c" strokeWidth="4" />
          <path d="M119 121c-21-10-25-26-12-36 13 7 18 21 12 36zm0 0c21-7 26-23 16-35-12 5-19 20-16 35z" fill="#6e966c" />
          <circle cx="208" cy="154" r="10" fill="#f4d2a0" opacity="0.7" />
        </>
      ) : null}
      {illustrationKey === 'night_lantern' ? (
        <>
          <rect width="320" height="180" rx="18" fill="#2d3f59" />
          <circle cx="258" cy="44" r="22" fill="#f9e5b4" />
          <circle cx="264" cy="38" r="21" fill="#2d3f59" />
          <g fill="#f9e5b4">
            <circle cx="34" cy="32" r="2" />
            <circle cx="77" cy="56" r="1.7" />
            <circle cx="122" cy="34" r="2.3" />
            <circle cx="201" cy="62" r="1.8" />
            <circle cx="294" cy="91" r="2" />
            <circle cx="166" cy="49" r="1.5" />
          </g>
          <path d="M0 150c51-30 99-32 153-5 46-27 105-26 167 3v32H0z" fill="#233247" />
          <path d="M0 164c59-16 107-12 152 7 61-15 111-13 168 1v8H0z" fill="#1b293b" />
          <path d="M86 45c39 12 70 13 105 4" stroke="#9e8769" strokeWidth="2" fill="none" />
          <circle cx="144" cy="82" r="42" fill="#f4bf68" opacity="0.15" />
          <circle cx="144" cy="82" r="27" fill="#f4bf68" opacity="0.19" />
          <path d="M144 52v17" stroke="#ebc78e" strokeWidth="2" />
          <rect x="127" y="68" width="34" height="43" rx="10" fill="#efaa5a" />
          <rect x="127" y="68" width="34" height="9" rx="4" fill="#a96e41" />
          <rect x="127" y="103" width="34" height="8" rx="4" fill="#a96e41" />
          <path d="M140 79h8l4 26h-16z" fill="#ffe7b3" opacity="0.86" />
          <path d="M160 110v19" stroke="#d9b079" strokeWidth="2" strokeLinecap="round" />
          <path d="M67 128v36m0-22 29-13" stroke="#526573" strokeWidth="5" strokeLinecap="round" fill="none" />
          <circle cx="64" cy="118" r="26" fill="#3d5c5a" />
        </>
      ) : null}
      {!INLINE_SVG_KEYS.has(illustrationKey) || imageFailed ? (
        <g>
          <rect width="320" height="180" rx="18" fill="#f4ead7" />
          <rect x="74" y="38" width="172" height="104" rx="12" fill="#fffaf0" stroke="#cdb99a" strokeWidth="2" />
          <path d="M74 78h172" stroke="#e4d3b7" strokeWidth="2" />
          <text
            x="160"
            y="103"
            textAnchor="middle"
            fill="#6d5d4f"
            fontSize="18"
            fontFamily="serif"
          >
            {illustration?.label ?? '明信片插画'}
          </text>
          <text
            x="160"
            y="124"
            textAnchor="middle"
            fill="#8d7b66"
            fontSize="10"
            fontFamily="sans-serif"
          >
            插画暂时没加载出来
          </text>
        </g>
      ) : null}
    </svg>
  )
}
