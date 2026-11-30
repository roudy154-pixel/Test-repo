import { Lock } from 'lucide-react'
import { icon } from '../../icons'

// Stříbrná / zlatá medaile s ikonou; zamčená je šedá silueta.
export default function Medal({ def, earned, size = 84 }) {
  const gold = def.medal === 'gold'
  const Icon = icon(def.icon)
  const ring = gold ? 'from-[#fff1b8] via-[#ffc857] to-[#c98a0b]' : 'from-[#f6f8ff] via-[#b9c2d9] to-[#7f89a3]'
  const face = gold ? 'from-[#ffd877] to-[#e8a317]' : 'from-[#dfe5f5] to-[#9aa4bf]'
  return (
    <div className="relative" style={{ width: size, height: size + 14 }}>
      <div className={`absolute left-1/2 -translate-x-1/2 top-[58%] w-[46%] h-[46%] ${gold ? 'bg-pink' : 'bg-blue'} opacity-90`} style={{ clipPath: 'polygon(0 0,100% 0,100% 100%,50% 82%,0 100%)', filter: earned ? 'none' : 'grayscale(1) brightness(.5)' }} />
      <div
        className={`absolute inset-0 rounded-full bg-gradient-to-br ${ring} p-[5px] ${earned ? '' : 'grayscale brightness-[.4]'}`}
        style={{ height: size, boxShadow: earned ? (gold ? '0 0 24px rgba(255,200,87,.55)' : '0 0 18px rgba(190,200,230,.35)') : 'none' }}
      >
        <div className={`relative w-full h-full rounded-full bg-gradient-to-br ${face} flex items-center justify-center overflow-hidden`}>
          <Icon size={size * 0.44} strokeWidth={2.2} className={gold ? 'text-[#5a3a00]' : 'text-[#2c3350]'} />
          {earned && <div className="absolute inset-0 gold-shine" />}
        </div>
      </div>
      {!earned && (
        <div className="absolute inset-x-0 top-0 flex items-center justify-center" style={{ height: size }}>
          <Lock size={size * 0.3} className="text-white/70" />
        </div>
      )}
    </div>
  )
}
