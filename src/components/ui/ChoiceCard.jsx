import { motion } from 'framer-motion'
import { Flame, Laugh, ShieldCheck, Sparkles, MessageCircle } from 'lucide-react'
import { sfx } from '../../engine/audio.js'

const TAGS = {
  safe: { icon: ShieldCheck, label: 'Opatrně', color: 'text-blue-soft', ring: 'border-blue/50 hover:border-blue-soft' },
  funny: { icon: Laugh, label: 'Vtipně', color: 'text-gold', ring: 'border-gold/40 hover:border-gold' },
  bold: { icon: Flame, label: 'Odvážně', color: 'text-pink-soft', ring: 'border-pink/50 hover:border-pink-soft' },
  secret: { icon: Sparkles, label: 'Skrytá odpověď', color: 'text-gold', ring: 'border-gold hover:border-gold' },
  plain: { icon: MessageCircle, label: '', color: 'text-white/60', ring: 'border-white/20 hover:border-white/60' },
}

export default function ChoiceCard({ choice, index, onPick, onHover, accent = '#ff2d87', compact = false }) {
  const t = TAGS[choice.tag] || TAGS.plain
  const Icon = t.icon
  const secret = choice.tag === 'secret'
  return (
    <motion.button
      type="button"
      data-testid="choice"
      initial={{ opacity: 0, y: 18, scale: 0.96 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ delay: 0.08 * index, type: 'spring', stiffness: 380, damping: 28 }}
      whileHover={{ x: 6, scale: 1.015 }}
      whileTap={{ scale: 0.98 }}
      onMouseEnter={() => { sfx.hover(); onHover?.(choice) }}
      onMouseLeave={() => onHover?.(null)}
      onClick={(e) => { e.stopPropagation(); sfx.click(); onPick(choice) }}
      className={`relative w-full text-left overflow-hidden rounded-2xl border ${t.ring} ${secret ? 'bg-gradient-to-r from-[#3b2a07]/90 to-[#2a1346]/90' : 'bg-ink-2/90'} backdrop-blur-md px-4 ${compact ? 'py-2.5' : 'py-3'} flex items-center gap-3 shadow-[0_8px_28px_rgba(0,0,0,.45)] transition-colors`}
      style={{ ['--accent']: accent }}
    >
      {secret && <div className="absolute inset-0 gold-shine pointer-events-none" />}
      <span className={`shrink-0 w-9 h-9 rounded-xl bg-white/10 flex items-center justify-center ${t.color}`}>
        <Icon size={19} />
      </span>
      <span className="flex-1 min-w-0">
        {t.label && <span className={`block text-[11px] uppercase tracking-[.14em] font-semibold ${t.color}`}>{t.label}</span>}
        <span className={`block ${compact ? 'text-[16px]' : 'text-[18px]'} leading-snug text-white`}>{choice.label}</span>
      </span>
    </motion.button>
  )
}
