import { motion } from 'framer-motion'
import { Heart } from 'lucide-react'

export default function ChemistryMeter({ value }) {
  const label = value >= 85 ? 'Jiskří to' : value >= 65 ? 'Hřeje to' : value >= 40 ? 'Rozproudilo se' : 'Opatrně'
  return (
    <div className="flex items-center gap-2.5 rounded-full bg-black/40 backdrop-blur px-3 py-1.5 border border-white/10">
      <motion.div key={Math.round(value / 5)} initial={{ scale: 1.5 }} animate={{ scale: 1 }} className="text-pink">
        <Heart size={15} fill="currentColor" />
      </motion.div>
      <div className="w-36 h-2 rounded-full bg-white/10 overflow-hidden">
        <motion.div
          className="h-full rounded-full"
          style={{ background: 'linear-gradient(90deg,#2f8bff,#ff2d87,#ffc857)' }}
          animate={{ width: `${value}%` }}
          transition={{ type: 'spring', stiffness: 90, damping: 18 }}
        />
      </div>
      <span className="text-[12px] text-white/80 w-24">{label}</span>
    </div>
  )
}
