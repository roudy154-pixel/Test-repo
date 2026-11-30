import { useId } from 'react'
import { ITEMS } from '../../data'

// Stylizované 2D vektorové postavy (viewBox 240×480) skládané z vrstev:
// vlasy vzadu → nohy → boty/spodek → trup → vršek → hlava → obličej → vlasy vpředu → pokrývka hlavy.

const CX = 120
const SHY = 126 // ramena
const WAISTY = 196
const HIPY = 252
const FLOOR = 462

const BODY = {
  maja: { sw: 31, waist: 22, hip: 33, armW: 13, legOff: 14, legW: 21, hx: 33, hy: 35, neck: 8, skin: '#f8d3b6', skinShade: '#e8b793', hair: '#69391f', hairLight: '#8b5634', scale: 0.92 },
  peta: { sw: 42, waist: 34, hip: 35, armW: 17, legOff: 17, legW: 27, hx: 32, hy: 37, neck: 11, skin: '#efc19c', skinShade: '#d9a57a', hair: '#2a211d', hairLight: '#43342c', scale: 1 },
}
const MANNEQUIN = { skin: '#4a3d78', skinShade: '#3a2f62' }
const INK = '#2a1b2e'

const lerp = (a, b, t) => a + (b - a) * t
const torsoHalf = (y, g) => {
  if (y <= SHY) return g.sw
  if (y <= WAISTY) return lerp(g.sw, g.waist, (y - SHY) / (WAISTY - SHY))
  return lerp(g.waist, g.hip, Math.min(1, (y - WAISTY) / (HIPY - WAISTY)))
}

export function shade(hex, amt) {
  const h = hex.replace('#', '')
  const f = h.length === 3 ? h.split('').map((c) => c + c).join('') : h
  const n = parseInt(f, 16)
  const ch = (v) => Math.max(0, Math.min(255, Math.round(v + 255 * amt)))
  const r = ch((n >> 16) & 255)
  const g = ch((n >> 8) & 255)
  const b = ch(n & 255)
  return `#${((1 << 24) + (r << 16) + (g << 8) + b).toString(16).slice(1)}`
}

// Catmull-Rom → kubické Bézierovy segmenty (aktuální bod = pts[0])
function curve(pts) {
  let d = ''
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] || pts[i]
    const p1 = pts[i]
    const p2 = pts[i + 1]
    const p3 = pts[i + 2] || p2
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6]
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6]
    d += ` C ${c1[0]} ${c1[1]} ${c2[0]} ${c2[1]} ${p2[0]} ${p2[1]}`
  }
  return d
}

function armPts(g, pose, side) {
  const sx = CX + side * (g.sw - 5)
  const sy = SHY + 10
  if (pose === 'hugL' && side === -1) return [[sx, sy], [sx - 30, sy + 14], [sx - 74, sy + 2]]
  if (pose === 'hugR' && side === 1) return [[sx, sy], [sx + 22, sy + 42], [sx + 52, sy + 76]]
  return [[sx, sy], [sx + side * 7, sy + 62], [sx + side * 5, sy + 118]]
}

// ---------- pozice pro tělo: tvarové šablony oblečení ----------
function Pattern({ id, kind, color }) {
  if (kind === 'plaid')
    return (
      <pattern id={id} width="16" height="16" patternUnits="userSpaceOnUse">
        <rect x="0" y="6" width="16" height="3" fill={color} opacity="0.85" />
        <rect x="6" y="0" width="3" height="16" fill={color} opacity="0.85" />
      </pattern>
    )
  if (kind === 'dots')
    return (
      <pattern id={id} width="14" height="14" patternUnits="userSpaceOnUse">
        <circle cx="4" cy="4" r="2.2" fill={color} />
        <circle cx="11" cy="11" r="2.2" fill={color} />
      </pattern>
    )
  return (
    <pattern id={id} width="12" height="12" patternUnits="userSpaceOnUse">
      <rect x="0" y="0" width="4" height="12" fill={color} />
    </pattern>
  )
}

const TOP_CFG = {
  tee: { hem: 250, ease: 2, sleeve: 'short', sw: 5 },
  tank: { hem: 246, ease: 0, sleeve: 'none', sw: 0 },
  shirt: { hem: 262, ease: 3, sleeve: 'long', sw: 4 },
  hoodie: { hem: 270, ease: 7, sleeve: 'long', sw: 8 },
  sweater: { hem: 264, ease: 6, sleeve: 'long', sw: 7 },
  jacket: { hem: 264, ease: 4, sleeve: 'long', sw: 5 },
  blazer: { hem: 278, ease: 4, sleeve: 'long', sw: 5 },
}

function torsoClothPath(g, hem, ease) {
  const w = (y) => torsoHalf(y, g) + ease
  const L = [[CX - w(SHY), SHY - 2], [CX - w(160), 160], [CX - w(WAISTY), WAISTY], [CX - w(228) - 1, 228], [CX - w(hem) - 2, hem]]
  const R = L.map(([x, y]) => [2 * CX - x, y]).reverse()
  return `M ${L[0][0]} ${L[0][1]}${curve(L)} L ${R[0][0]} ${R[0][1]}${curve(R)} Z`
}

function sleevePoints(pts, sleeve) {
  const [S, E, H] = pts
  if (sleeve === 'short') return [S, [lerp(S[0], E[0], 0.7), lerp(S[1], E[1], 0.7)]]
  return [S, E, [lerp(E[0], H[0], 0.9), lerp(E[1], H[1], 0.9)]]
}
const poly = (pts) => pts.map((p) => p.join(',')).join(' ')

function Top({ item, g, pose, patId, skin }) {
  const cfg = TOP_CFG[item.kind] || TOP_CFG.tee
  const { main, accent } = item.colors
  const dark = shade(main, -0.14)
  const body = torsoClothPath(g, cfg.hem, cfg.ease)
  const pat = item.pattern ? `url(#${patId})` : null
  const hem = cfg.hem
  const sleeves = cfg.sleeve === 'none' ? [] : [-1, 1].map((side) => ({ side, pts: sleevePoints(armPts(g, pose, side), cfg.sleeve) }))
  const fills = pat ? [main, pat] : [main]
  return (
    <g>
      {/* rukávy */}
      {sleeves.map(({ side, pts }) => (
        <g key={side}>
          {fills.map((f, i) => (
            <polyline key={i} points={poly(pts)} fill="none" stroke={f} strokeWidth={g.armW + cfg.sw} strokeLinejoin="round" strokeLinecap="butt" />
          ))}
          {(item.kind === 'tee' || item.kind === 'sweater' || item.kind === 'hoodie' || item.kind === 'shirt') && (
            <polyline
              points={poly(cfg.sleeve === 'short' ? [pts[0].map((v, i) => lerp(v, pts[1][i], 0.78)), pts[1]] : [pts[1].map((v, i) => lerp(v, pts[2][i], 0.62)), pts[2]])}
              fill="none"
              stroke={item.kind === 'shirt' ? shade(main, -0.08) : accent}
              strokeWidth={g.armW + cfg.sw + 1}
              strokeLinecap="butt"
              opacity={item.kind === 'tee' ? 0.9 : 1}
            />
          )}
          <circle cx={pts[0][0]} cy={pts[0][1]} r={(g.armW + cfg.sw) / 2} fill={main} />
        </g>
      ))}
      {/* trup */}
      {item.kind === 'hoodie' && <ellipse cx={CX} cy={116} rx={g.neck + 16} ry={12} fill={dark} />}
      {fills.map((f, i) => (
        <path key={i} d={body} fill={f} />
      ))}
      <path d={body} fill="none" stroke={shade(main, -0.22)} strokeWidth="1.2" opacity="0.5" />
      {/* detaily podle druhu */}
      {item.kind === 'tee' && (
        <g>
          <path d={`M ${CX - 13} 120 Q ${CX} ${138} ${CX + 13} 120`} fill="none" stroke={accent} strokeWidth="3.5" strokeLinecap="round" />
          <polygon
            transform={`translate(${CX} 170)`}
            points="0,-11 3.2,-3.6 11,-3.4 5,1.6 7,9.5 0,5 -7,9.5 -5,1.6 -11,-3.4 -3.2,-3.6"
            fill={accent}
          />
        </g>
      )}
      {item.kind === 'tank' && <path d={`M ${CX - 17} 118 Q ${CX} 154 ${CX + 17} 118 Z`} fill={skin} />}
      {item.kind === 'shirt' && (
        <g>
          <path d={`M ${CX - 12} 118 L ${CX} 146 L ${CX + 12} 118 Z`} fill={skin} />
          <path d={`M ${CX - 15} 114 L ${CX - 1} 142 L ${CX - 15} 138 Z`} fill="#fff" opacity="0.95" />
          <path d={`M ${CX + 15} 114 L ${CX + 1} 142 L ${CX + 15} 138 Z`} fill="#fff" opacity="0.95" />
          <line x1={CX} y1={142} x2={CX} y2={hem - 2} stroke={shade(main, -0.2)} strokeWidth="1.4" />
          {[158, 178, 198, 218, 238].map((y) => <circle key={y} cx={CX + 3} cy={y} r="1.9" fill={shade(main, -0.35)} />)}
        </g>
      )}
      {item.kind === 'hoodie' && (
        <g>
          <path d={`M ${CX - 20} 119 Q ${CX} 142 ${CX + 20} 119`} fill="none" stroke={dark} strokeWidth="6" strokeLinecap="round" />
          <line x1={CX - 8} y1={134} x2={CX - 9} y2={162} stroke={accent} strokeWidth="2.4" strokeLinecap="round" />
          <line x1={CX + 8} y1={134} x2={CX + 9} y2={162} stroke={accent} strokeWidth="2.4" strokeLinecap="round" />
          <rect x={CX - 26} y={hem - 40} width="52" height="26" rx="8" fill="none" stroke={dark} strokeWidth="2" />
          <rect x={CX - torsoHalf(hem, g) - cfg.ease - 2} y={hem - 8} width={(torsoHalf(hem, g) + cfg.ease + 2) * 2} height="9" rx="4" fill={dark} />
        </g>
      )}
      {item.kind === 'sweater' && (
        <g>
          <path d={`M ${CX - 15} 119 Q ${CX} 138 ${CX + 15} 119`} fill="none" stroke={accent} strokeWidth="7" strokeLinecap="round" />
          <rect x={CX - torsoHalf(hem, g) - cfg.ease - 3} y={hem - 9} width={(torsoHalf(hem, g) + cfg.ease + 3) * 2} height="10" rx="4" fill={accent} />
          <path d={`M ${CX - 28} 168 H ${CX + 28} M ${CX - 28} 176 H ${CX + 28}`} stroke={accent} strokeWidth="2" opacity="0.7" />
        </g>
      )}
      {item.kind === 'jacket' && (
        <g>
          <path d={`M ${CX - 10} 120 L ${CX + 10} 120 L ${CX + 12} ${hem} L ${CX - 12} ${hem} Z`} fill={accent} />
          <line x1={CX - 12} y1={124} x2={CX - 12} y2={hem} stroke={shade(main, 0.25)} strokeWidth="1.6" />
          <line x1={CX + 12} y1={124} x2={CX + 12} y2={hem} stroke={shade(main, 0.25)} strokeWidth="1.6" />
          <path d={`M ${CX - 18} 114 L ${CX - 9} 140 L ${CX - 22} 134 Z`} fill={dark} />
          <path d={`M ${CX + 18} 114 L ${CX + 9} 140 L ${CX + 22} 134 Z`} fill={dark} />
          <rect x={CX - torsoHalf(hem, g) - cfg.ease - 2} y={hem - 7} width={(torsoHalf(hem, g) + cfg.ease + 2) * 2} height="8" rx="3" fill={shade(main, -0.1)} />
        </g>
      )}
      {item.kind === 'blazer' && (
        <g>
          <path d={`M ${CX - 14} 118 L ${CX} 168 L ${CX + 14} 118 Z`} fill={accent} />
          <path d={`M ${CX - 22} 114 L ${CX - 2} 176 L ${CX - 14} 188 L ${CX - 28} 140 Z`} fill={dark} />
          <path d={`M ${CX + 22} 114 L ${CX + 2} 176 L ${CX + 14} 188 L ${CX + 28} 140 Z`} fill={dark} />
          <line x1={CX} y1={176} x2={CX} y2={hem} stroke={shade(main, -0.25)} strokeWidth="1.4" />
          <circle cx={CX - 4} cy={206} r="2.6" fill={shade(main, -0.4)} />
          <circle cx={CX - 4} cy={232} r="2.6" fill={shade(main, -0.4)} />
          <rect x={CX + 14} y={196} width="14" height="3" rx="1.5" fill={accent} opacity="0.9" />
        </g>
      )}
    </g>
  )
}
function Legs({ g, skin, skinShade }) {
  return (
    <g>
      {[-1, 1].map((s) => {
        const x = CX + s * g.legOff
        const w = g.legW
        return (
          <g key={s}>
            <path d={`M ${x - w / 2} 246 L ${x - w / 2 + 1} 438 L ${x + w / 2 - 1} 438 L ${x + w / 2} 246 Z`} fill={skin} />
            <path d={`M ${x + s * w * 0.15} 300 L ${x + s * w * 0.15} 420`} stroke={skinShade} strokeWidth="1.2" opacity="0.35" />
          </g>
        )
      })}
    </g>
  )
}

function Bottom({ item, g, patId }) {
  const { main, accent } = item.colors
  const dark = shade(main, -0.16)
  const pat = item.pattern ? `url(#${patId})` : null
  const fills = pat ? [main, pat] : [main]
  const kind = item.kind
  const w222 = torsoHalf(222, g)
  const hipW = g.hip + 2
  const legShape = (hemY, extra = 3) => (
    <>
      <path d={`M ${CX - w222 - 1} 220 L ${CX + w222 + 1} 220 L ${CX + hipW + 1} 262 L ${CX - hipW - 1} 262 Z`} />
      {[-1, 1].map((s) => {
        const x = CX + s * g.legOff
        const w = g.legW + extra
        return <path key={s} d={`M ${x - w / 2} 246 L ${x - w / 2} ${hemY} L ${x + w / 2} ${hemY} L ${x + w / 2} 246 Z`} />
      })}
      <rect x={CX - 2} y={246} width="4" height="22" />
    </>
  )
  if (kind === 'skirt' || kind === 'miniskirt') {
    const hemY = kind === 'miniskirt' ? 318 : 346
    const flare = kind === 'miniskirt' ? 14 : 24
    const d = `M ${CX - w222 - 1} 220 L ${CX + w222 + 1} 220 L ${CX + hipW + flare} ${hemY} Q ${CX} ${hemY + 10} ${CX - hipW - flare} ${hemY} Z`
    return (
      <g>
        {fills.map((f, i) => <path key={i} d={d} fill={f} />)}
        {kind === 'skirt' && [-3, -2, -1, 0, 1, 2, 3].map((k) => (
          <path key={k} d={`M ${CX + k * 9} 224 L ${CX + k * (hipW + flare) / 3.4} ${hemY + 4}`} stroke={dark} strokeWidth="1.3" opacity="0.5" fill="none" />
        ))}
        <rect x={CX - w222 - 1} y={218} width={(w222 + 1) * 2} height="7" rx="3" fill={accent} opacity={item.pattern ? 0.9 : 0.55} />
      </g>
    )
  }
  const hemY = kind === 'shorts' ? 338 : 436
  const extra = kind === 'joggers' ? 5 : kind === 'trousers' ? 3 : kind === 'shorts' ? 6 : 3
  return (
    <g>
      {fills.map((f, i) => <g key={i} fill={f}>{legShape(hemY, extra)}</g>)}
      <rect x={CX - w222 - 1} y={218} width={(w222 + 1) * 2} height="8" rx="3" fill={dark} />
      <path d={`M ${CX} 226 L ${CX} 262`} stroke={dark} strokeWidth="1.6" />
      {kind === 'jeans' && [-1, 1].map((s) => <path key={s} d={`M ${CX + s * (g.legOff + g.legW / 2 - 2)} 250 L ${CX + s * (g.legOff + g.legW / 2 - 2)} ${hemY - 6}`} stroke={accent} strokeWidth="1.3" strokeDasharray="4 3" opacity="0.7" />)}
      {kind === 'trousers' && [-1, 1].map((s) => <path key={s} d={`M ${CX + s * g.legOff} 270 L ${CX + s * g.legOff} ${hemY - 4}`} stroke={dark} strokeWidth="1.3" opacity="0.6" />)}
      {kind === 'joggers' && (
        <g>
          {[-1, 1].map((s) => <rect key={s} x={CX + s * g.legOff - (g.legW + extra) / 2 - 1} y={hemY - 12} width={g.legW + extra + 2} height="13" rx="5" fill={accent} />)}
          <line x1={CX - 5} y1={228} x2={CX - 7} y2={246} stroke="#fff" strokeWidth="2" strokeLinecap="round" />
          <line x1={CX + 5} y1={228} x2={CX + 7} y2={246} stroke="#fff" strokeWidth="2" strokeLinecap="round" />
        </g>
      )}
      {kind === 'shorts' && [-1, 1].map((s) => <rect key={s} x={CX + s * g.legOff - (g.legW + extra) / 2} y={hemY - 6} width={g.legW + extra} height="6" fill={dark} />)}
    </g>
  )
}

const SHOE_CFG = {
  sneakers: { top: 426, sole: '#fff', laces: true, soleH: 6 },
  hightop: { top: 408, sole: '#fff', laces: true, soleH: 6 },
  boots: { top: 398, sole: '#15121f', laces: false, soleH: 7 },
  loafers: { top: 430, sole: '#15121f', laces: false, soleH: 4 },
  flats: { top: 436, sole: '#fff', laces: false, soleH: 2 },
  clogs: { top: 424, sole: '#fff', laces: false, soleH: 8 },
}

function Shoe({ item, g, side }) {
  const cfg = SHOE_CFG[item.kind] || SHOE_CFG.sneakers
  const { main, accent } = item.colors
  const ax = CX - g.legOff - 1
  const w = g.legW / 2 + 3
  const toe = ax - 31
  const heel = ax + w
  const top = cfg.top
  const sole = FLOOR
  const d =
    item.kind === 'flats'
      ? `M ${ax - w} ${top} L ${ax + w} ${top} L ${heel + 1} 452 Q ${heel} ${sole} ${ax} ${sole} L ${toe + 6} ${sole} Q ${toe - 4} 456 ${toe + 4} 450 Q ${ax - 18} 446 ${ax - w} 440 Z`
      : `M ${ax - w} ${top} L ${ax + w} ${top} L ${heel + 2} 448 Q ${heel + 4} ${sole} ${ax + 2} ${sole} L ${toe + 6} ${sole} Q ${toe - 6} 458 ${toe + 2} 448 Q ${ax - 20} 440 ${ax - w} 436 Z`
  const mirror = side === 1 ? `translate(${2 * CX} 0) scale(-1 1)` : undefined
  return (
    <g transform={mirror}>
      <path d={d} fill={main} stroke={shade(main, -0.25)} strokeWidth="1.2" />
      <path d={`M ${toe - 2} ${sole - cfg.soleH} L ${heel + 4} ${sole - cfg.soleH} L ${heel + 5} ${sole + 1} L ${toe - 4} ${sole + 1} Z`} fill={cfg.sole} opacity={item.kind === 'boots' ? 0.95 : 1} />
      {cfg.laces && (
        <g stroke={accent} strokeWidth="1.8" strokeLinecap="round">
          <line x1={ax - 12} y1={top + 14} x2={ax + 2} y2={top + 10} />
          <line x1={ax - 14} y1={top + 21} x2={ax + 2} y2={top + 17} />
          <line x1={ax - 18} y1={top + 28} x2={ax} y2={top + 24} />
        </g>
      )}
      {item.kind === 'sneakers' || item.kind === 'hightop' ? <path d={`M ${toe + 2} 452 Q ${ax - 22} 440 ${ax - 14} 450 Q ${toe + 4} 460 ${toe + 2} 452 Z`} fill={shade(main, 0.12)} opacity="0.7" /> : null}
      {item.kind === 'loafers' && <rect x={ax - 14} y={top + 8} width="14" height="4" rx="2" fill={accent} />}
      {item.kind === 'flats' && <circle cx={ax - 14} cy={443} r="4" fill={accent} />}
      {item.kind === 'clogs' && <path d={`M ${ax - w} ${top} L ${ax + w} ${top}`} stroke={accent} strokeWidth="9" strokeLinecap="round" />}
      {item.kind === 'boots' && <path d={`M ${ax - w} ${top + 3} L ${ax + w} ${top + 3}`} stroke={accent} strokeWidth="3" opacity="0.8" />}
    </g>
  )
}

function Hat({ item, g }) {
  const { main, accent } = item.colors
  const dark = shade(main, -0.16)
  const y = 72 - g.hy
  switch (item.kind) {
    case 'beanie':
      return (
        <g>
          <path d={`M ${CX - 36} 62 C ${CX - 38} ${y - 12} ${CX + 38} ${y - 12} ${CX + 36} 62 Z`} fill={main} />
          <rect x={CX - 38} y={50} width="76" height="14" rx="6" fill={accent} />
          {[-24, -12, 0, 12, 24].map((x) => <line key={x} x1={CX + x} y1={51} x2={CX + x} y2={63} stroke={shade(accent, -0.15)} strokeWidth="1.5" />)}
          <circle cx={CX} cy={y - 10} r="8" fill={accent} />
        </g>
      )
    case 'cap':
      return (
        <g>
          <path d={`M ${CX - 35} 60 C ${CX - 36} ${y - 6} ${CX + 36} ${y - 6} ${CX + 35} 60 Z`} fill={main} />
          <path d={`M ${CX - 34} 58 Q ${CX + 14} 66 ${CX + 58} 56 Q ${CX + 34} 46 ${CX + 4} 49 Z`} fill={dark} />
          <circle cx={CX} cy={y + 2} r="3" fill={accent} />
          <path d={`M ${CX - 6} 40 L ${CX + 6} 40 L ${CX} 50 Z`} fill={accent} opacity="0.9" />
        </g>
      )
    case 'beret':
      return (
        <g transform={`rotate(-9 ${CX} 44)`}>
          <ellipse cx={CX + 4} cy={42} rx="42" ry="15" fill={main} />
          <ellipse cx={CX + 4} cy={42} rx="42" ry="15" fill="none" stroke={dark} strokeWidth="1.5" />
          <circle cx={CX + 4} cy={27} r="4.5" fill={accent} />
        </g>
      )
    case 'bucket':
      return (
        <g>
          <path d={`M ${CX - 33} 56 C ${CX - 33} ${y - 4} ${CX + 33} ${y - 4} ${CX + 33} 56 Z`} fill={main} />
          <ellipse cx={CX} cy={56} rx="50" ry="10" fill={dark} />
          <rect x={CX - 33} y={48} width="66" height="8" fill={accent} />
        </g>
      )
    case 'crown':
      return (
        <g>
          <path d={`M ${CX - 30} 56 L ${CX - 32} 22 L ${CX - 16} 38 L ${CX} 14 L ${CX + 16} 38 L ${CX + 32} 22 L ${CX + 30} 56 Z`} fill={main} stroke={shade(main, -0.25)} strokeWidth="1.5" />
          <circle cx={CX} cy={44} r="4.5" fill={accent} />
          <circle cx={CX - 18} cy={48} r="3.2" fill="#7cb8ff" />
          <circle cx={CX + 18} cy={48} r="3.2" fill="#7cb8ff" />
          <circle cx={CX} cy={13} r="3.5" fill="#fff" opacity="0.9" />
        </g>
      )
    case 'tophat':
      return (
        <g>
          <ellipse cx={CX} cy={52} rx="46" ry="8" fill={main} />
          <rect x={CX - 27} y={-2} width="54" height="54" rx="4" fill={main} />
          <rect x={CX - 27} y={36} width="54" height="9" fill={accent} />
          <rect x={CX - 22} y={2} width="6" height="30" rx="3" fill="#fff" opacity="0.12" />
        </g>
      )
    case 'catears':
      return (
        <g>
          <path d={`M ${CX - 38} 54 Q ${CX} ${y - 14} ${CX + 38} 54`} fill="none" stroke={main} strokeWidth="6" strokeLinecap="round" />
          <path d={`M ${CX - 36} 46 L ${CX - 30} 14 L ${CX - 10} 36 Z`} fill={main} />
          <path d={`M ${CX + 36} 46 L ${CX + 30} 14 L ${CX + 10} 36 Z`} fill={main} />
          <path d={`M ${CX - 31} 40 L ${CX - 28} 22 L ${CX - 17} 36 Z`} fill={accent} />
          <path d={`M ${CX + 31} 40 L ${CX + 28} 22 L ${CX + 17} 36 Z`} fill={accent} />
        </g>
      )
    default:
      return null
  }
}

function Hair({ who, g, layer, hasHat }) {
  const col = g.hair
  if (who === 'maja') {
    if (layer === 'back')
      return <path d={`M ${CX - 40} 66 C ${CX - 50} 130 ${CX - 46} 182 ${CX - 34} 206 L ${CX + 34} 206 C ${CX + 46} 182 ${CX + 50} 130 ${CX + 40} 66 C ${CX + 30} 22 ${CX - 30} 22 ${CX - 40} 66 Z`} fill={col} />
    return (
      <g>
        <path d={`M ${CX - 37} 74 C ${CX - 44} 20 ${CX + 44} 16 ${CX + 37} 74 C ${CX + 34} 54 ${CX + 22} 42 ${CX + 6} 40 C ${CX - 6} 52 ${CX - 22} 58 ${CX - 37} 74 Z`} fill={col} />
        <path d={`M ${CX - 14} 40 C ${CX - 8} 54 ${CX - 20} 62 ${CX - 33} 70`} fill="none" stroke={g.hairLight} strokeWidth="3" strokeLinecap="round" opacity="0.7" />
        <path d={`M ${CX - 35} 72 C ${CX - 46} 118 ${CX - 44} 168 ${CX - 36} 192 C ${CX - 30} 164 ${CX - 31} 112 ${CX - 28} 86 Z`} fill={col} />
        <path d={`M ${CX + 35} 72 C ${CX + 46} 118 ${CX + 44} 168 ${CX + 36} 192 C ${CX + 30} 164 ${CX + 31} 112 ${CX + 28} 86 Z`} fill={col} />
      </g>
    )
  }
  if (layer === 'back') return null
  return (
    <g>
      <path d={`M ${CX - 34} 66 C ${CX - 40} 18 ${CX + 40} 14 ${CX + 34} 66 C ${CX + 32} 52 ${CX + 22} 44 ${CX + 4} 42 C ${CX - 10} 48 ${CX - 24} 50 ${CX - 34} 66 Z`} fill={col} />
      <path d={`M ${CX - 8} 24 C ${CX + 2} 30 ${CX + 14} 30 ${CX + 22} 26`} fill="none" stroke={g.hairLight} strokeWidth="3" strokeLinecap="round" opacity="0.8" />
      {!hasHat && <path d={`M ${CX - 10} 18 L ${CX - 6} 8 L ${CX - 2} 18 M ${CX + 4} 16 L ${CX + 10} 8 L ${CX + 12} 18`} fill="none" stroke={col} strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />}
    </g>
  )
}

function Face({ who, g, mood }) {
  const cy = 74
  const ex = 12.5
  const ey = cy + 3
  const brow = who === 'maja' ? 2.4 : 3.4
  const r = who === 'maja' ? 6.4 : 5.8

  const Eye = ({ x, size = r, look = [0, 0], lash }) => (
    <g className="blink">
      <ellipse cx={x} cy={ey} rx={size} ry={size * 1.15} fill="#fff" />
      <circle cx={x + look[0]} cy={ey + look[1]} r={size * 0.66} fill={who === 'maja' ? '#4a2c1a' : '#2e3f66'} />
      <circle cx={x + look[0]} cy={ey + look[1]} r={size * 0.34} fill={INK} />
      <circle cx={x + look[0] + size * 0.28} cy={ey + look[1] - size * 0.3} r={size * 0.2} fill="#fff" />
      {lash && <path d={`M ${x + lash * (size - 0.5)} ${ey - 2} l ${lash * 4} -4 M ${x + lash * (size - 1)} ${ey + 1} l ${lash * 5} -2`} stroke={INK} strokeWidth="1.6" strokeLinecap="round" />}
    </g>
  )
  const Arc = ({ x, up = true }) => (
    <path d={up ? `M ${x - 6} ${ey + 2} Q ${x} ${ey - 6} ${x + 6} ${ey + 2}` : `M ${x - 6} ${ey - 1} Q ${x} ${ey + 5} ${x + 6} ${ey - 1}`} fill="none" stroke={INK} strokeWidth="2.6" strokeLinecap="round" />
  )
  const lash = who === 'maja'
  const browY = ey - 12
  const Brow = ({ x, tilt = 0, lift = 0 }) => (
    <path d={`M ${x - 7} ${browY - lift + tilt} Q ${x} ${browY - 3 - lift} ${x + 7} ${browY - lift - tilt}`} fill="none" stroke={shade(g.hair, 0.0)} strokeWidth={brow} strokeLinecap="round" />
  )
  const mouthY = cy + 22
  const smile = (w = 9, d = 7) => <path d={`M ${CX - w} ${mouthY} Q ${CX} ${mouthY + d} ${CX + w} ${mouthY}`} fill="none" stroke={INK} strokeWidth="2.4" strokeLinecap="round" />

  let eyes
  let brows
  let mouth
  let extra = null
  switch (mood) {
    case 'smile':
      eyes = [<Eye key="l" x={CX - ex} lash={lash ? -1 : 0} />, <Eye key="r" x={CX + ex} lash={lash ? 1 : 0} />]
      brows = [<Brow key="l" x={CX - ex} lift={1} />, <Brow key="r" x={CX + ex} lift={1} />]
      mouth = smile(10, 9)
      break
    case 'laugh':
      eyes = [<Arc key="l" x={CX - ex} />, <Arc key="r" x={CX + ex} />]
      brows = [<Brow key="l" x={CX - ex} lift={3} tilt={-1} />, <Brow key="r" x={CX + ex} lift={3} tilt={-1} />]
      mouth = <path d={`M ${CX - 11} ${mouthY - 3} Q ${CX} ${mouthY + 2} ${CX + 11} ${mouthY - 3} Q ${CX + 9} ${mouthY + 15} ${CX} ${mouthY + 15} Q ${CX - 9} ${mouthY + 15} ${CX - 11} ${mouthY - 3} Z`} fill="#8a1c3c" stroke={INK} strokeWidth="2" strokeLinejoin="round" />
      extra = <path d={`M ${CX - 6} ${mouthY + 11} Q ${CX} ${mouthY + 7} ${CX + 6} ${mouthY + 11}`} fill="#ff7a8a" />
      break
    case 'blush':
      eyes = [<Eye key="l" x={CX - ex} look={[1.5, 2]} lash={lash ? -1 : 0} />, <Eye key="r" x={CX + ex} look={[1.5, 2]} lash={lash ? 1 : 0} />]
      brows = [<Brow key="l" x={CX - ex} lift={2} tilt={1} />, <Brow key="r" x={CX + ex} lift={2} tilt={-1} />]
      mouth = smile(6, 5)
      extra = (
        <g fill="#ff5c8a" opacity="0.5">
          <ellipse cx={CX - 21} cy={cy + 14} rx="7.5" ry="4.5" />
          <ellipse cx={CX + 21} cy={cy + 14} rx="7.5" ry="4.5" />
        </g>
      )
      break
    case 'nervous':
      eyes = [<Eye key="l" x={CX - ex} size={r - 0.6} look={[-2, 0]} lash={lash ? -1 : 0} />, <Eye key="r" x={CX + ex} size={r - 0.6} look={[-2, 0]} lash={lash ? 1 : 0} />]
      brows = [<Brow key="l" x={CX - ex} lift={4} tilt={3} />, <Brow key="r" x={CX + ex} lift={4} tilt={-3} />]
      mouth = <path d={`M ${CX - 9} ${mouthY + 2} q 4.5 -4 9 0 t 9 0`} fill="none" stroke={INK} strokeWidth="2.4" strokeLinecap="round" />
      extra = <path className="sweat" d={`M ${CX + 30} ${cy - 18} q 5 8 0 11 q -5 -3 0 -11 Z`} fill="#8ad3ff" />
      break
    case 'surprised':
      eyes = [<Eye key="l" x={CX - ex} size={r + 1.4} lash={lash ? -1 : 0} />, <Eye key="r" x={CX + ex} size={r + 1.4} lash={lash ? 1 : 0} />]
      brows = [<Brow key="l" x={CX - ex} lift={7} />, <Brow key="r" x={CX + ex} lift={7} />]
      mouth = <ellipse cx={CX} cy={mouthY + 3} rx="5" ry="6.5" fill="#8a1c3c" stroke={INK} strokeWidth="2" />
      break
    case 'think':
      eyes = [<Eye key="l" x={CX - ex} look={[3, -3]} lash={lash ? -1 : 0} />, <Eye key="r" x={CX + ex} look={[3, -3]} lash={lash ? 1 : 0} />]
      brows = [<Brow key="l" x={CX - ex} lift={1} tilt={2} />, <Brow key="r" x={CX + ex} lift={6} tilt={-2} />]
      mouth = <path d={`M ${CX - 6} ${mouthY + 2} Q ${CX + 2} ${mouthY - 1} ${CX + 8} ${mouthY - 3}`} fill="none" stroke={INK} strokeWidth="2.4" strokeLinecap="round" />
      break
    case 'wink':
      eyes = [<Eye key="l" x={CX - ex} lash={lash ? -1 : 0} />, <Arc key="r" x={CX + ex} />]
      brows = [<Brow key="l" x={CX - ex} lift={3} />, <Brow key="r" x={CX + ex} lift={0} tilt={-1} />]
      mouth = <path d={`M ${CX - 8} ${mouthY} Q ${CX + 2} ${mouthY + 9} ${CX + 11} ${mouthY - 3}`} fill="none" stroke={INK} strokeWidth="2.4" strokeLinecap="round" />
      break
    default:
      eyes = [<Eye key="l" x={CX - ex} lash={lash ? -1 : 0} />, <Eye key="r" x={CX + ex} lash={lash ? 1 : 0} />]
      brows = [<Brow key="l" x={CX - ex} />, <Brow key="r" x={CX + ex} />]
      mouth = smile(6, 3)
  }
  return (
    <g>
      {eyes}
      {brows}
      {mouth}
      {extra}
      <path d={`M ${CX - 1.5} ${cy + 10} q 1.5 3 3.2 0`} fill="none" stroke={g.skinShade} strokeWidth="1.6" strokeLinecap="round" />
    </g>
  )
}

const CROPS = {
  head: '58 4 124 110',
  top: '34 96 172 190',
  bottom: '50 210 140 240',
  shoes: '36 392 168 80',
}

export default function Character({
  char = 'maja',
  outfit,
  mood = 'neutral',
  pose = 'stand',
  mannequin = false,
  crop = null,
  className = '',
  style,
  idle = false,
  tilt = 0,
  ...rest
}) {
  const uid = useId().replace(/:/g, '')
  const base = BODY[char]
  const g = base
  const skin = mannequin ? MANNEQUIN.skin : base.skin
  const skinShade = mannequin ? MANNEQUIN.skinShade : base.skinShade
  const items = Object.fromEntries(Object.entries(outfit || {}).map(([cat, id]) => [cat, ITEMS[id]]).filter(([, v]) => v))
  const head = items.head && items.head.kind !== 'none' ? items.head : null
  const top = items.top
  const bottom = items.bottom
  const shoes = items.shoes
  const armPose = pose
  const s = g.scale
  const transform = `translate(${CX} ${FLOOR}) rotate(${tilt}) scale(${s}) translate(${-CX} ${-FLOOR})`

  const armSkin = [-1, 1].map((side) => {
    const pts = armPts(g, armPose, side)
    return (
      <g key={side}>
        <polyline points={poly(pts)} fill="none" stroke={skin} strokeWidth={g.armW} strokeLinecap="round" strokeLinejoin="round" />
        <circle cx={pts[2][0]} cy={pts[2][1]} r={g.armW * 0.62} fill={skin} />
      </g>
    )
  })

  return (
    <svg viewBox={crop ? CROPS[crop] : '0 0 240 480'} className={`${idle ? 'breathe' : ''} ${className}`} style={style} role="img" aria-label={char === 'maja' ? 'Mája' : 'Péťa'} {...rest}>
      <defs>
        {top?.pattern && <Pattern id={`${uid}t`} kind={top.pattern} color={top.colors.accent} />}
        {bottom?.pattern && <Pattern id={`${uid}b`} kind={bottom.pattern} color={bottom.colors.accent} />}
        <radialGradient id={`${uid}sh`}>
          <stop offset="0" stopColor="#000" stopOpacity="0.45" />
          <stop offset="1" stopColor="#000" stopOpacity="0" />
        </radialGradient>
      </defs>
      {!crop && <ellipse cx={CX} cy={FLOOR + 4} rx={66 * s} ry="9" fill={`url(#${uid}sh)`} />}
      <g transform={transform}>
        {!mannequin && <Hair who={char} g={g} layer="back" hasHat={!!head} />}
        <Legs g={g} skin={skin} skinShade={skinShade} />
        {/* trup jako "kůže" pod oblečením */}
        <path d={torsoClothPath(g, 256, -1)} fill={skin} />
        {bottom && <Bottom item={bottom} g={g} patId={`${uid}b`} />}
        {shoes && [-1, 1].map((side) => <Shoe key={side} item={shoes} g={g} side={side} />)}
        {armSkin}
        {top ? <Top item={top} g={g} pose={armPose} patId={`${uid}t`} skin={skin} /> : (
          <g>
            {/* spodní prádlo: jednoduchý podprsenkový/trenýrkový tón, aby postava nebyla "holá" */}
            <path d={torsoClothPath(g, 210, -1)} fill={shade(skin, -0.02)} />
          </g>
        )}
        {[-1, 1].map((side) => {
          const pts = armPts(g, armPose, side)
          return <circle key={`h${side}`} cx={pts[2][0]} cy={pts[2][1]} r={g.armW * 0.62} fill={skin} />
        })}
        {/* krk + hlava */}
        <rect x={CX - g.neck} y={96} width={g.neck * 2} height="34" rx="4" fill={skin} />
        <path d={`M ${CX - g.neck} 108 Q ${CX} 122 ${CX + g.neck} 108 L ${CX + g.neck} 100 L ${CX - g.neck} 100 Z`} fill={skinShade} opacity="0.55" />
        <circle cx={CX - g.hx + 0.5} cy={78} r="6" fill={skin} />
        <circle cx={CX + g.hx - 0.5} cy={78} r="6" fill={skin} />
        <ellipse cx={CX} cy={74} rx={g.hx} ry={g.hy} fill={skin} />
        {!mannequin && (
          <>
            <Face who={char} g={g} mood={mood} />
            <Hair who={char} g={g} layer="front" hasHat={!!head} />
          </>
        )}
        {head && <Hat item={head} g={g} />}
        {mannequin && <ellipse cx={CX} cy={74} rx={g.hx} ry={g.hy} fill="none" />}
      </g>
    </svg>
  )
}
