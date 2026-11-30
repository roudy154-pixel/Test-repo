import { game } from '../../engine/GameContext'
import Character from '../characters/Character'

const MOODS = {
  forever: ['laugh', 'smile'],
  spark: ['blush', 'smile'],
  friends: ['smile', 'blush'],
}

// Polaroid jako čisté SVG (aby šel exportovat do PNG i offline).
export default function Polaroid({ svgRef, mOutfit, pOutfit, ending = 'spark', caption = 'První a poslední rande', sub = 'pátek · U Zlaté kachny' }) {
  const [mm, pm] = MOODS[ending] || MOODS.spark
  const bokeh = [[70, 90, 26, '#ff7ab8'], [150, 60, 18, '#ffc857'], [390, 80, 30, '#7cb8ff'], [330, 150, 16, '#ff7ab8'], [420, 200, 22, '#ffc857'], [60, 220, 20, '#7cb8ff'], [110, 150, 12, '#fff']]
  return (
    <svg ref={svgRef} xmlns="http://www.w3.org/2000/svg" viewBox="0 0 480 580" width="480" height="580">
      <defs>
        <linearGradient id="polBg" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#2a1450" />
          <stop offset="0.55" stopColor="#8a2f7a" />
          <stop offset="1" stopColor="#ffb06a" />
        </linearGradient>
        <radialGradient id="polGlow"><stop offset="0" stopColor="#ffd98a" stopOpacity="0.9" /><stop offset="1" stopColor="#ffd98a" stopOpacity="0" /></radialGradient>
        <clipPath id="polClip"><rect x="30" y="30" width="420" height="420" rx="3" /></clipPath>
      </defs>
      <rect x="12" y="16" width="462" height="560" rx="10" fill="#000" opacity="0.28" />
      <rect x="6" y="6" width="468" height="568" rx="10" fill="#fbf8f1" />
      <g clipPath="url(#polClip)">
        <rect x="30" y="30" width="420" height="420" fill="url(#polBg)" />
        {bokeh.map(([x, y, r, c], i) => <circle key={i} cx={x} cy={y} r={r} fill={c} opacity="0.4" />)}
        <circle cx="240" cy="190" r="190" fill="url(#polGlow)" opacity="0.5" />
        <rect x="30" y="396" width="420" height="60" fill="#1d0f35" opacity="0.7" />
        <rect x="372" y="150" width="6" height="250" fill="#120a24" />
        <ellipse cx="383" cy="150" rx="16" ry="9" fill="#ffe2a8" />
        <Character char="maja" outfit={mOutfit} mood={mm} pose="hugR" tilt={3} x="118" y="76" width="180" height="360" />
        <Character char="peta" outfit={pOutfit} mood={pm} pose="hugL" tilt={-2} x="170" y="76" width="180" height="360" />
      </g>
      <rect x="30" y="30" width="420" height="420" fill="none" stroke="#000" strokeOpacity="0.12" />
      <text x="240" y="506" textAnchor="middle" fontFamily="'Segoe Script','Bradley Hand','Comic Sans MS',cursive" fontSize="31" fill="#3a2f4a">{caption}</text>
      <text x="240" y="544" textAnchor="middle" fontFamily="'Segoe UI',Arial,sans-serif" fontSize="15" letterSpacing="2" fill="#8b7fa0">{sub.toUpperCase()}</text>
    </svg>
  )
}

export function downloadPolaroid(svgEl, name = 'peta-a-maja-polaroid.png') {
  try {
    const xml = new XMLSerializer().serializeToString(svgEl)
    const url = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(xml)}`
    const img = new Image()
    img.onload = () => {
      const c = document.createElement('canvas')
      c.width = 960
      c.height = 1160
      const g = c.getContext('2d')
      g.drawImage(img, 0, 0, c.width, c.height)
      c.toBlob((b) => {
        if (!b) return
        const a = document.createElement('a')
        a.href = URL.createObjectURL(b)
        a.download = name
        a.click()
        setTimeout(() => URL.revokeObjectURL(a.href), 2000)
      }, 'image/png')
    }
    img.src = url
  } catch { /* export je jen bonus */ }
}
export { game }
