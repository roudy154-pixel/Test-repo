import { useMemo } from 'react'

// Deterministické pseudo-náhodné číslo (stabilní vzhled mezi rendery)
const rnd = (seed) => {
  const x = Math.sin(seed * 9301 + 49297) * 233280
  return x - Math.floor(x)
}

export function Particles({ count = 26, color = '#ffd98a', maxSize = 5, seed = 1 }) {
  const list = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => ({
        left: rnd(seed + i) * 100,
        top: 35 + rnd(seed + i * 3) * 65,
        size: 1.5 + rnd(seed + i * 7) * maxSize,
        dur: 7 + rnd(seed + i * 11) * 9,
        delay: -rnd(seed + i * 13) * 14,
        dx: (rnd(seed + i * 17) - 0.5) * 80,
        o: 0.35 + rnd(seed + i * 19) * 0.55,
      })),
    [count, maxSize, seed],
  )
  return (
    <div className="absolute inset-0 pointer-events-none overflow-hidden">
      {list.map((p, i) => (
        <span
          key={i}
          className="particle"
          style={{
            left: `${p.left}%`,
            top: `${p.top}%`,
            width: p.size,
            height: p.size,
            background: color,
            boxShadow: `0 0 ${p.size * 3}px ${color}`,
            animationDuration: `${p.dur}s`,
            animationDelay: `${p.delay}s`,
            ['--dx']: `${p.dx}px`,
            ['--o']: p.o,
          }}
        />
      ))}
    </div>
  )
}

function Duck({ x, y, s = 1 }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <ellipse cx="0" cy="0" rx="26" ry="19" fill="#f7f3e8" />
      <path d="M 14 -6 Q 34 -4 30 8 Q 22 4 14 6 Z" fill="#f2ece0" />
      <circle cx="18" cy="-22" r="12" fill="#f7f3e8" />
      <path d="M 27 -22 L 40 -19 L 27 -15 Z" fill="#ff9a1f" />
      <circle cx="21" cy="-25" r="2.2" fill="#222" />
      <ellipse cx="14" cy="-34" rx="11" ry="3" fill="#1a1a22" />
      <path d="M 7 -34 Q 8 -48 14 -48 Q 21 -48 21 -34 Z" fill="#1a1a22" />
      <rect x="7" y="-37" width="14" height="3" fill="#ffc857" />
      <path d="M -26 4 Q -38 -2 -34 -12 Q -24 -4 -20 -6" fill="#efe8d8" />
      <path d="M -6 18 L -6 26 M 8 18 L 8 26" stroke="#ff9a1f" strokeWidth="4" strokeLinecap="round" />
    </g>
  )
}

function Lamp({ x, dim = 1 }) {
  return (
    <g>
      <line x1={x} y1="0" x2={x} y2="74" stroke="#1a0f0a" strokeWidth="3" />
      <path d={`M ${x - 34} 108 L ${x - 14} 70 L ${x + 14} 70 L ${x + 34} 108 Z`} fill="#3a2a22" />
      <ellipse cx={x} cy="108" rx="34" ry="6" fill="#ffe2a8" opacity={0.95 * dim} />
      <ellipse cx={x} cy="330" rx="230" ry="260" fill="url(#lampGlow)" opacity={0.55 * dim} />
    </g>
  )
}

function PubSvg({ late = false }) {
  const bottles = Array.from({ length: 12 }, (_, i) => i)
  const colors = ['#2d6a4f', '#8a4b0a', '#b5651d', '#1b4965', '#6a994e', '#a44a3f']
  return (
    <svg viewBox="0 0 1280 720" className="absolute inset-0 w-full h-full" preserveAspectRatio="xMidYMid slice">
      <defs>
        <linearGradient id="wall" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#2a1610" />
          <stop offset="1" stopColor="#4b2a17" />
        </linearGradient>
        <radialGradient id="lampGlow">
          <stop offset="0" stopColor="#ffbb55" stopOpacity="0.85" />
          <stop offset="0.5" stopColor="#ff8c3a" stopOpacity="0.22" />
          <stop offset="1" stopColor="#ff8c3a" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="glass" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#0c1a44" />
          <stop offset="1" stopColor="#2a2060" />
        </linearGradient>
        <filter id="neon" x="-30%" y="-60%" width="160%" height="220%">
          <feGaussianBlur stdDeviation="5" result="b" />
          <feMerge><feMergeNode in="b" /><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge>
        </filter>
        <pattern id="brick" width="64" height="30" patternUnits="userSpaceOnUse">
          <rect width="64" height="30" fill="none" />
          <path d="M0 15 H64 M32 0 V15 M0 15 V30 M64 15 V30" stroke="#000" strokeOpacity="0.16" strokeWidth="2" fill="none" />
        </pattern>
      </defs>
      <rect width="1280" height="720" fill="url(#wall)" />
      <rect width="1280" height="440" fill="url(#brick)" />
      {/* dřevěný obklad */}
      <rect y="400" width="1280" height="320" fill="#3a2013" />
      {Array.from({ length: 22 }, (_, i) => <rect key={i} x={i * 60} y="400" width="2.5" height="320" fill="#000" opacity="0.28" />)}
      <rect y="396" width="1280" height="10" fill="#6b3d1e" />
      {/* okno */}
      <g>
        <rect x="508" y="168" width="264" height="206" rx="6" fill="#2a170d" />
        <rect x="518" y="178" width="244" height="186" fill="url(#glass)" />
        {[0, 1, 2, 3, 4, 5, 6].map((i) => <circle key={i} cx={540 + i * 32 + rnd(i) * 14} cy={300 + rnd(i * 3) * 50} r={4 + rnd(i * 5) * 7} fill={['#ffb84d', '#ff6aa8', '#7cb8ff'][i % 3]} opacity={late ? 0.28 : 0.45} />)}
        <path d="M 518 178 L 762 178 L 762 364 L 518 364 Z" fill="none" stroke="#2a170d" strokeWidth="3" />
        <line x1="640" y1="178" x2="640" y2="364" stroke="#2a170d" strokeWidth="6" />
        <line x1="518" y1="270" x2="762" y2="270" stroke="#2a170d" strokeWidth="6" />
        <path d="M 500 160 Q 540 240 512 380 L 478 380 Q 490 250 470 160 Z" fill="#7a1f3d" opacity="0.9" />
        <path d="M 780 160 Q 740 240 768 380 L 802 380 Q 790 250 810 160 Z" fill="#7a1f3d" opacity="0.9" />
      </g>
      {/* neon */}
      <g filter="url(#neon)" opacity="0.9">
        <text x="640" y="128" textAnchor="middle" fontFamily="Trebuchet MS, Segoe UI, sans-serif" fontStyle="italic" fontWeight="700" fontSize="42" fill="#ff2d87" letterSpacing="2">U Zlaté kachny</text>
      </g>
      <text x="640" y="128" textAnchor="middle" fontFamily="Trebuchet MS, Segoe UI, sans-serif" fontStyle="italic" fontWeight="700" fontSize="42" fill="#ffd0e6" letterSpacing="2">U Zlaté kachny</text>
      <path d="M 520 142 Q 640 158 760 142" stroke="#ffc857" strokeWidth="3" fill="none" strokeLinecap="round" />
      {/* police s kachnou */}
      <g>
        <rect x="290" y="300" width="190" height="9" rx="2" fill="#6b3d1e" />
        <path d="M 296 309 L 296 330 M 474 309 L 474 330" stroke="#4a2a16" strokeWidth="5" />
        <Duck x={385} y={285} s={0.95} />
        <rect x="300" y="268" width="14" height="32" rx="3" fill="#2d6a4f" />
        <rect x="448" y="272" width="16" height="28" rx="3" fill="#a44a3f" />
      </g>
      {/* regál s lahvemi */}
      <g>
        {[0, 1].map((r) => (
          <g key={r}>
            <rect x="900" y={200 + r * 90} width="340" height="8" fill="#6b3d1e" />
            {bottles.map((i) => <rect key={i} x={908 + i * 27} y={r * 90 + 150} width="14" height={50 - (i % 3) * 6} rx="4" fill={colors[(i + r * 2) % colors.length]} opacity="0.9" />)}
          </g>
        ))}
        <rect x="920" y="400" width="320" height="26" rx="4" fill="#5a3418" />
        {[0, 1, 2, 3].map((i) => <g key={i}><rect x={950 + i * 74} y="352" width="12" height="50" rx="3" fill="#b8b8c0" /><rect x={942 + i * 74} y="340" width="28" height="16" rx="5" fill="#d5a53a" /></g>)}
      </g>
      <Lamp x={150} dim={late ? 0.55 : 1} />
      <Lamp x={380} dim={late ? 0.55 : 1} />
      <Lamp x={900} dim={late ? 0.55 : 1} />
      <Lamp x={1130} dim={late ? 0.55 : 1} />
      {/* stůl s pivem a svíčkou */}
      <g>
        <ellipse cx="640" cy="560" rx="330" ry="40" fill="#241209" opacity="0.6" />
        <path d="M 330 520 Q 640 490 950 520 L 940 556 Q 640 586 340 556 Z" fill="#6b3d1e" />
        <path d="M 330 520 Q 640 490 950 520" stroke="#a8693a" strokeWidth="3" fill="none" />
        <g>
          <ellipse cx="520" cy="522" rx="30" ry="6" fill="#d9c9a8" />
          <rect x="500" y="468" width="40" height="52" rx="6" fill="#e5a02a" opacity="0.95" />
          <path d="M 498 470 Q 503 452 520 458 Q 538 450 542 470 Z" fill="#fff6dc" />
          <rect x="506" y="478" width="6" height="36" rx="3" fill="#fff" opacity="0.25" />
        </g>
        <g>
          <ellipse cx="760" cy="526" rx="30" ry="6" fill="#d9c9a8" />
          <rect x="740" y="472" width="40" height="52" rx="6" fill={late ? '#3a1d0d' : '#4b2410'} opacity="0.97" />
          <path d="M 738 474 Q 743 456 760 462 Q 778 454 782 474 Z" fill="#f3e2c0" />
        </g>
        <g>
          <rect x="632" y="494" width="16" height="30" rx="3" fill="#f4ecd8" />
          <ellipse cx="640" cy="486" rx="6" ry="11" fill="#ffbf3d" opacity="0.95">
            <animate attributeName="ry" values="11;13;10;12;11" dur="1.4s" repeatCount="indefinite" />
          </ellipse>
          <circle cx="640" cy="488" r="30" fill="url(#lampGlow)" opacity="0.7" />
        </g>
      </g>
      <rect width="1280" height="720" fill={late ? '#06061e' : '#120704'} opacity={late ? 0.45 : 0.18} />
    </svg>
  )
}

function StreetSvg({ river = false }) {
  const bw = useMemo(
    () => Array.from({ length: 13 }, (_, i) => ({ x: i * 104 - 20, w: 90 + rnd(i) * 40, h: 160 + rnd(i * 5) * 220 })),
    [],
  )
  const stars = useMemo(() => Array.from({ length: 60 }, (_, i) => ({ x: rnd(i) * 1280, y: rnd(i * 3) * 320, r: 0.6 + rnd(i * 7) * 1.4, d: 2 + rnd(i * 11) * 3 })), [])
  return (
    <svg viewBox="0 0 1280 720" className="absolute inset-0 w-full h-full" preserveAspectRatio="xMidYMid slice">
      <defs>
        <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#070517" />
          <stop offset="0.6" stopColor="#25104a" />
          <stop offset="1" stopColor="#6a2a6e" />
        </linearGradient>
        <radialGradient id="lampPost">
          <stop offset="0" stopColor="#ffc46a" stopOpacity="0.9" />
          <stop offset="1" stopColor="#ffc46a" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="water" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#1b1450" />
          <stop offset="1" stopColor="#0a0820" />
        </linearGradient>
      </defs>
      <rect width="1280" height="720" fill="url(#sky)" />
      {stars.map((s, i) => (
        <circle key={i} cx={s.x} cy={s.y} r={s.r} fill="#fff" opacity="0.8">
          <animate attributeName="opacity" values="0.3;1;0.3" dur={`${s.d}s`} repeatCount="indefinite" />
        </circle>
      ))}
      <circle cx="1030" cy="110" r="42" fill="#fff6d8" opacity="0.95" />
      <circle cx="1046" cy="102" r="38" fill="#25104a" opacity="0.5" />
      <circle cx="1030" cy="110" r="90" fill="#fff6d8" opacity="0.08" />
      {bw.map((b, i) => (
        <g key={i}>
          <rect x={b.x} y={520 - b.h} width={b.w} height={b.h + 60} fill={i % 2 ? '#150c2e' : '#1c1040'} />
          {Array.from({ length: Math.floor(b.h / 38) }, (_, r) =>
            Array.from({ length: Math.floor(b.w / 28) }, (_, c) => (
              rnd(i * 31 + r * 7 + c) > 0.55 ? <rect key={`${r}-${c}`} x={b.x + 8 + c * 28} y={520 - b.h + 12 + r * 38} width="14" height="20" fill={rnd(i + r + c) > 0.5 ? '#ffc46a' : '#ff8ac0'} opacity="0.75" /> : null
            )),
          )}
        </g>
      ))}
      {river ? (
        <g>
          <rect y="500" width="1280" height="220" fill="url(#water)" />
          {Array.from({ length: 26 }, (_, i) => (
            <rect key={i} x={i * 50 + rnd(i) * 30} y={510 + rnd(i * 3) * 120} width={2 + rnd(i * 5) * 3} height={20 + rnd(i * 7) * 70} fill={['#ffc46a', '#ff8ac0', '#7cb8ff'][i % 3]} opacity="0.35">
              <animate attributeName="opacity" values="0.15;0.5;0.15" dur={`${2 + rnd(i) * 3}s`} repeatCount="indefinite" />
            </rect>
          ))}
          <rect y="490" width="1280" height="18" fill="#0c0824" />
          <path d="M0 492 H1280" stroke="#3a2a6a" strokeWidth="4" />
          {Array.from({ length: 14 }, (_, i) => <rect key={i} x={i * 98 + 10} y="466" width="6" height="26" fill="#0c0824" />)}
          {/* lavička */}
          <g fill="#0d0a1c">
            <rect x="536" y="530" width="208" height="14" rx="4" />
            <rect x="536" y="500" width="208" height="12" rx="4" />
            <rect x="548" y="544" width="10" height="40" /><rect x="722" y="544" width="10" height="40" />
          </g>
        </g>
      ) : (
        <g>
          <rect y="520" width="1280" height="200" fill="#120a26" />
          <path d="M0 520 H1280" stroke="#2a1850" strokeWidth="4" />
          {Array.from({ length: 12 }, (_, i) => <rect key={i} x={i * 120 + 10} y="600" width="60" height="4" fill="#fff" opacity="0.05" />)}
          <ellipse cx="640" cy="640" rx="500" ry="40" fill="#ffc46a" opacity="0.07" />
        </g>
      )}
      {/* pouliční lampa */}
      <g>
        <circle cx="700" cy="250" r="220" fill="url(#lampPost)" opacity="0.5" />
        <rect x="696" y="250" width="8" height="270" fill="#0b0818" />
        <path d="M 700 250 Q 700 226 724 226" stroke="#0b0818" strokeWidth="6" fill="none" />
        <ellipse cx="730" cy="230" rx="14" ry="8" fill="#ffd98a" />
      </g>
      <rect width="1280" height="720" fill="#05030f" opacity="0.18" />
    </svg>
  )
}

function RoomSvg() {
  return (
    <svg viewBox="0 0 1280 720" className="absolute inset-0 w-full h-full" preserveAspectRatio="xMidYMid slice">
      <defs>
        <linearGradient id="roomWall" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#1d1040" />
          <stop offset="1" stopColor="#3b1a58" />
        </linearGradient>
        <radialGradient id="spot">
          <stop offset="0" stopColor="#ff7ab8" stopOpacity="0.4" />
          <stop offset="1" stopColor="#ff7ab8" stopOpacity="0" />
        </radialGradient>
        <radialGradient id="spotB">
          <stop offset="0" stopColor="#2f8bff" stopOpacity="0.4" />
          <stop offset="1" stopColor="#2f8bff" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width="1280" height="720" fill="url(#roomWall)" />
      <ellipse cx="300" cy="360" rx="420" ry="360" fill="url(#spot)" />
      <ellipse cx="1000" cy="300" rx="420" ry="360" fill="url(#spotB)" />
      <rect y="560" width="1280" height="160" fill="#150a2e" />
      <rect y="556" width="1280" height="8" fill="#2d1a52" />
      {/* šatník v pozadí */}
      <g opacity="0.6">
        <rect x="860" y="120" width="320" height="440" rx="8" fill="#241247" />
        <line x1="1020" y1="120" x2="1020" y2="560" stroke="#120826" strokeWidth="4" />
        {[0, 1, 2, 3, 4, 5].map((i) => <rect key={i} x={880 + i * 24} y="170" width="14" height={110 + (i % 3) * 20} rx="5" fill={['#ff2d87', '#2f8bff', '#ffc857', '#7a4dff', '#fff', '#2a2150'][i]} opacity="0.7" />)}
      </g>
      {/* světýlka */}
      <path d="M 40 70 Q 340 140 640 70 T 1240 70" stroke="#0a0620" strokeWidth="2" fill="none" />
      {Array.from({ length: 22 }, (_, i) => {
        const x = 40 + i * 55
        const y = 70 + Math.sin(i * 0.55) * 36 + (i % 2) * 6
        return (
          <circle key={i} cx={x} cy={y + 8} r="5" fill={['#ffc857', '#ff7ab8', '#7cb8ff'][i % 3]}>
            <animate attributeName="opacity" values="0.35;1;0.35" dur={`${1.6 + (i % 5) * 0.4}s`} repeatCount="indefinite" />
          </circle>
        )
      })}
    </svg>
  )
}

function PhoneBg() {
  const blobs = [
    { c: '#ff2d87', x: 12, y: 24, s: 340, d: 18 },
    { c: '#2f8bff', x: 80, y: 66, s: 380, d: 22 },
    { c: '#7a4dff', x: 52, y: 8, s: 260, d: 16 },
    { c: '#ffc857', x: 92, y: 14, s: 180, d: 14 },
  ]
  return (
    <div className="absolute inset-0 bg-gradient-to-br from-[#0b0716] via-[#170c33] to-[#0b0716] overflow-hidden">
      {blobs.map((b, i) => (
        <div
          key={i}
          className="absolute rounded-full blur-3xl"
          style={{ left: `${b.x}%`, top: `${b.y}%`, width: b.s, height: b.s, background: b.c, opacity: 0.2, transform: 'translate(-50%,-50%)', animation: `breathe ${b.d}s ease-in-out infinite` }}
        />
      ))}
    </div>
  )
}

export default function Background({ variant = 'pub' }) {
  switch (variant) {
    case 'pub':
      return (
        <div className="absolute inset-0">
          <PubSvg />
          <Particles count={30} color="#ffd98a" seed={3} />
        </div>
      )
    case 'pubLate':
      return (
        <div className="absolute inset-0">
          <PubSvg late />
          <Particles count={20} color="#ffb870" seed={9} />
        </div>
      )
    case 'street':
      return (
        <div className="absolute inset-0">
          <StreetSvg />
          <Particles count={22} color="#cfe0ff" seed={5} maxSize={3} />
        </div>
      )
    case 'river':
      return (
        <div className="absolute inset-0">
          <StreetSvg river />
          <Particles count={26} color="#ffd0e6" seed={7} maxSize={3} />
        </div>
      )
    case 'room':
      return (
        <div className="absolute inset-0">
          <RoomSvg />
          <Particles count={18} color="#ffb4dc" seed={11} />
        </div>
      )
    default:
      return (
        <div className="absolute inset-0">
          <PhoneBg />
          <Particles count={22} color="#ff9ccb" seed={13} maxSize={4} />
        </div>
      )
  }
}
