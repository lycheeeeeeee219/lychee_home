export type BookhouseArtVariant = 'exterior' | 'interior'

/**
 * 图片还没到或加载失败时，先用这张轻量原创矢量图接住场景。
 * 它不依赖网络、字体或位图；真正的可点击文字与入口都叠在它上面。
 */
export function BookhouseFallbackArt({ variant }: { variant: BookhouseArtVariant }) {
  if (variant === 'exterior') {
    return (
      <svg viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        <defs>
          <linearGradient id="bh-fallback-sky" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#f8e9c9" />
            <stop offset="0.52" stopColor="#a9bea5" />
            <stop offset="1" stopColor="#385443" />
          </linearGradient>
          <radialGradient id="bh-fallback-sun" cx="0.5" cy="0.5" r="0.5">
            <stop offset="0" stopColor="#ffe7ac" stopOpacity="0.95" />
            <stop offset="1" stopColor="#ffe7ac" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="bh-fallback-door" cx="0.5" cy="0.5" r="0.5">
            <stop offset="0" stopColor="#ffd38a" stopOpacity="0.82" />
            <stop offset="1" stopColor="#ffd38a" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="bh-fallback-roof" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#9a7354" />
            <stop offset="1" stopColor="#674834" />
          </linearGradient>
          <linearGradient id="bh-fallback-ground" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#55775a" />
            <stop offset="1" stopColor="#263f35" />
          </linearGradient>
        </defs>

        <rect width="1600" height="900" fill="url(#bh-fallback-sky)" />
        <circle cx="1010" cy="278" r="260" fill="url(#bh-fallback-sun)" />
        <path d="M0 512 Q250 390 500 500 T980 470 T1600 500 V900 H0Z" fill="#678573" opacity="0.55" />
        <path d="M0 568 Q290 440 590 545 T1120 520 T1600 560 V900 H0Z" fill="#486654" opacity="0.72" />
        <path d="M0 110 C150 220 180 430 136 900 H0Z" fill="#354b3b" />
        <path d="M1600 90 C1440 250 1430 520 1470 900 H1600Z" fill="#314737" />
        <g fill="#2f4b3c">
          <ellipse cx="180" cy="100" rx="330" ry="180" />
          <ellipse cx="1430" cy="120" rx="360" ry="200" />
          <ellipse cx="620" cy="62" rx="230" ry="120" />
          <ellipse cx="1080" cy="48" rx="230" ry="125" />
        </g>
        <g fill="#46644b">
          <ellipse cx="280" cy="170" rx="140" ry="76" />
          <ellipse cx="1340" cy="190" rx="160" ry="80" />
          <ellipse cx="910" cy="92" rx="150" ry="66" />
        </g>
        <g fill="#a33f38">
          <circle cx="337" cy="270" r="15" />
          <circle cx="363" cy="300" r="13" />
          <circle cx="1292" cy="236" r="16" />
          <circle cx="1362" cy="274" r="17" />
          <circle cx="1420" cy="216" r="14" />
          <circle cx="1160" cy="106" r="12" />
        </g>

        <path d="M0 650 Q300 580 560 642 T1120 640 T1600 655 V900 H0Z" fill="url(#bh-fallback-ground)" />
        <path d="M928 900 Q900 780 1000 706 Q1150 650 1320 710" fill="none" stroke="#d9bf8e" strokeWidth="40" strokeLinecap="round" opacity="0.65" />
        <path d="M990 900 Q950 790 1040 738 Q1160 696 1270 742" fill="none" stroke="#e9d3a7" strokeWidth="24" strokeLinecap="round" opacity="0.55" />

        <rect x="520" y="438" width="560" height="275" fill="#614431" />
        <rect x="600" y="484" width="400" height="228" fill="#806047" />
        <path d="M400 500 Q570 380 800 348 Q1030 380 1200 500 L1136 544 Q990 458 800 430 Q610 458 464 544Z" fill="url(#bh-fallback-roof)" stroke="#4b3326" strokeWidth="8" strokeLinejoin="round" />
        <path d="M800 348 V430 M800 368 Q710 372 570 410 M800 368 Q890 372 1030 410" fill="none" stroke="#5b3c2b" strokeWidth="7" strokeLinecap="round" opacity="0.65" />
        <path d="M476 552 Q630 486 800 478 Q970 486 1124 552 L1082 588 Q950 531 800 526 Q650 531 518 588Z" fill="#7c5b42" stroke="#4b3326" strokeWidth="7" strokeLinejoin="round" />
        <rect x="596" y="548" width="56" height="67" rx="4" fill="#e9ba72" stroke="#493126" strokeWidth="6" />
        <rect x="948" y="548" width="56" height="67" rx="4" fill="#e9ba72" stroke="#493126" strokeWidth="6" />
        <rect x="742" y="349" width="116" height="48" fill="#e6bd7d" stroke="#493126" strokeWidth="7" />
        <ellipse cx="800" cy="663" rx="220" ry="154" fill="url(#bh-fallback-door)" />
        <rect x="744" y="548" width="112" height="165" fill="#3f2a21" stroke="#3e2a21" strokeWidth="6" />
        <rect x="754" y="557" width="39" height="153" fill="#8f6444" />
        <rect x="807" y="557" width="39" height="153" fill="#8f6444" />
        <rect x="797" y="557" width="7" height="153" fill="#ffdd9e" opacity="0.92" />
        <circle cx="789" cy="638" r="4" fill="#e8c277" />
        <circle cx="813" cy="638" r="4" fill="#e8c277" />
        <path d="M642 714 H958 M664 736 H936 M694 758 H906" fill="none" stroke="#c9a476" strokeWidth="8" strokeLinecap="round" opacity="0.7" />
        <g fill="#294537">
          <ellipse cx="450" cy="710" rx="90" ry="44" />
          <ellipse cx="578" cy="716" rx="64" ry="36" />
          <ellipse cx="1132" cy="710" rx="96" ry="47" />
          <ellipse cx="390" cy="756" rx="110" ry="46" />
        </g>
      </svg>
    )
  }

  return (
    <svg viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <linearGradient id="bh-fallback-interior-wall" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#f0dab7" />
          <stop offset="1" stopColor="#d4b087" />
        </linearGradient>
        <linearGradient id="bh-fallback-interior-floor" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#b28152" />
          <stop offset="1" stopColor="#704a32" />
        </linearGradient>
        <radialGradient id="bh-fallback-interior-lamp" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#ffe9aa" stopOpacity="0.95" />
          <stop offset="1" stopColor="#ffe9aa" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="bh-fallback-interior-window" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#e3f0c5" />
          <stop offset="1" stopColor="#8fbd9b" />
        </linearGradient>
      </defs>

      <rect width="1600" height="900" fill="url(#bh-fallback-interior-wall)" />
      <path d="M0 160 L800 36 L1600 160 V238 L800 112 L0 238Z" fill="#724b35" />
      <path d="M120 238 V900 M330 210 V900 M800 106 V900 M1250 210 V900 M1480 238 V900" stroke="#72503a" strokeWidth="22" opacity="0.88" />
      <path d="M0 650 H1600 V900 H0Z" fill="url(#bh-fallback-interior-floor)" />
      <g stroke="#5e3c2a" strokeWidth="3" opacity="0.5">
        <path d="M0 710 H1600 M0 780 H1600 M0 856 H1600" />
        <path d="M330 650 V710 M520 710 V780 M1200 650 V710 M1030 710 V780 M820 780 V856" />
      </g>
      <ellipse cx="1020" cy="360" rx="260" ry="220" fill="url(#bh-fallback-interior-lamp)" />
      <g fill="url(#bh-fallback-interior-window)" stroke="#694933" strokeWidth="15">
        <rect x="170" y="270" width="220" height="240" rx="5" />
        <rect x="720" y="196" width="160" height="88" rx="4" />
        <rect x="1210" y="270" width="210" height="230" rx="5" />
      </g>
      <g fill="none" stroke="#704b35" strokeWidth="11">
        <path d="M280 270 V510 M170 390 H390 M800 196 V284 M720 240 H880 M1315 270 V500 M1210 385 H1420" />
      </g>
      <g fill="#e8d3ae" opacity="0.88">
        <path d="M150 270 Q190 372 157 510 H195 Q215 366 185 270Z" />
        <path d="M410 270 Q380 385 412 510 H375 Q347 380 375 270Z" />
        <path d="M1190 270 Q1220 380 1196 500 H1160 Q1176 380 1154 270Z" />
        <path d="M1440 270 Q1414 380 1444 500 H1476 Q1492 390 1466 270Z" />
      </g>
      <rect x="908" y="300" width="208" height="334" fill="#573b2c" stroke="#3d2a20" strokeWidth="9" />
      <g fill="#9a6d4b">
        <rect x="925" y="325" width="174" height="52" />
        <rect x="925" y="400" width="174" height="52" />
        <rect x="925" y="475" width="174" height="52" />
        <rect x="925" y="550" width="174" height="58" />
      </g>
      <g fill="#d9b38a">
        <rect x="936" y="336" width="15" height="31" /><rect x="958" y="336" width="14" height="31" /><rect x="980" y="336" width="22" height="31" /><rect x="1010" y="336" width="16" height="31" /><rect x="1037" y="336" width="24" height="31" /><rect x="1073" y="336" width="16" height="31" />
        <rect x="936" y="411" width="22" height="31" /><rect x="966" y="411" width="14" height="31" /><rect x="989" y="411" width="14" height="31" /><rect x="1013" y="411" width="25" height="31" /><rect x="1047" y="411" width="15" height="31" /><rect x="1070" y="411" width="18" height="31" />
        <rect x="936" y="486" width="15" height="31" /><rect x="959" y="486" width="26" height="31" /><rect x="993" y="486" width="16" height="31" /><rect x="1018" y="486" width="15" height="31" /><rect x="1042" y="486" width="20" height="31" /><rect x="1072" y="486" width="18" height="31" />
      </g>
      <path d="M1010 236 V318" stroke="#3d2a20" strokeWidth="8" />
      <path d="M968 318 Q1010 286 1054 318 L1102 368 H920Z" fill="#cf9553" stroke="#5f3e2b" strokeWidth="7" />
      <ellipse cx="1010" cy="368" rx="46" ry="14" fill="#ffe2a3" />

      <rect x="208" y="570" width="300" height="134" rx="18" fill="#b68c6b" stroke="#5c3d2b" strokeWidth="8" />
      <rect x="226" y="545" width="264" height="52" rx="24" fill="#e3cea9" stroke="#6e4b35" strokeWidth="7" />
      <g fill="#a2423e">
        <rect x="334" y="484" width="42" height="54" rx="11" /><rect x="392" y="418" width="58" height="78" rx="14" />
      </g>
      <g fill="#e5c780" opacity="0.85"><rect x="396" y="432" width="50" height="42" rx="10" /><rect x="338" y="500" width="34" height="24" rx="8" /></g>
      <path d="M570 532 Q680 492 778 570 L756 672 Q665 620 580 654Z" fill="#b78e68" stroke="#5d3f2c" strokeWidth="8" />
      <path d="M598 554 Q674 526 744 580" fill="none" stroke="#8c6548" strokeWidth="7" />
      <ellipse cx="676" cy="634" rx="128" ry="32" fill="#c79c74" />
      <g fill="#8d6b52" stroke="#5b3c2a" strokeWidth="6">
        <rect x="582" y="688" width="106" height="32" rx="7" /><rect x="795" y="690" width="100" height="30" rx="7" />
      </g>
      <ellipse cx="660" cy="824" rx="332" ry="93" fill="#d5b892" opacity="0.86" />
      <ellipse cx="660" cy="824" rx="278" ry="72" fill="#e5ceaa" opacity="0.9" />
      <rect x="500" y="760" width="320" height="84" rx="18" fill="#a77853" stroke="#5c3d2c" strokeWidth="8" />
      <rect x="550" y="796" width="24" height="48" rx="5" fill="#805b41" />
      <rect x="744" y="796" width="24" height="48" rx="5" fill="#805b41" />
      <path d="M572 754 Q644 712 710 756Z" fill="#f3e2ba" stroke="#7e5a3c" strokeWidth="6" />
      <g fill="#f7ead0" stroke="#76543c" strokeWidth="5">
        <ellipse cx="710" cy="772" rx="20" ry="12" /><ellipse cx="758" cy="782" rx="18" ry="11" />
      </g>

      <rect x="1120" y="588" width="312" height="116" rx="9" fill="#9b6d49" stroke="#573b2a" strokeWidth="8" />
      <rect x="1154" y="616" width="70" height="50" fill="#f2e6cd" transform="rotate(-8 1154 616)" />
      <rect x="1236" y="608" width="70" height="54" fill="#f2e6cd" transform="rotate(4 1236 608)" />
      <rect x="1320" y="618" width="62" height="46" fill="#f2e6cd" transform="rotate(-5 1320 618)" />
      <path d="M1416 602 Q1432 650 1424 706" fill="none" stroke="#f4e5bd" strokeWidth="11" strokeLinecap="round" />
      <circle cx="1424" cy="704" r="8" fill="#3a2a24" />
      <circle cx="1120" cy="798" r="45" fill="#f0d08e" opacity="0.85" />
      <path d="M1090 686 Q1100 660 1120 660 Q1146 660 1150 686 L1162 780 H1080Z" fill="#d8b16e" stroke="#5c3d2b" strokeWidth="7" />

      <g fill="#b38d68" stroke="#5b3d2b" strokeWidth="7">
        <path d="M1010 760 Q1090 722 1170 742 L1246 764 L1216 842 Q1130 822 1044 834 L1008 810Z" />
        <ellipse cx="1058" cy="850" rx="25" ry="25" fill="#8a6449" />
        <ellipse cx="1196" cy="840" rx="25" ry="25" fill="#8a6449" />
      </g>
      <g stroke="#7b5740" strokeWidth="4">
        <path d="M1050 762 L1060 832 M1090 744 L1104 830 M1130 738 L1144 828" />
      </g>
      <g fill="#b9473f" stroke="#6d3731" strokeWidth="5">
        <rect x="1046" y="698" width="68" height="64" rx="5" /><rect x="1094" y="672" width="64" height="80" rx="5" /><rect x="1136" y="692" width="58" height="62" rx="5" />
      </g>
      <path d="M1080 698 V762 M1114 672 V752 M1148 692 V754 M1086 688 L1122 680" fill="none" stroke="#f1d29a" strokeWidth="8" />
    </svg>
  )
}
