import { motion } from 'framer-motion'
import { ArrowLeft } from 'lucide-react'
import { useGame, game } from '../../engine/GameContext'
import { sfx } from '../../engine/audio.js'
import Medal from '../ui/Medal'
import Background from '../backgrounds/Backgrounds'

export default function BadgesScreen() {
  const { state, dispatch } = useGame()
  const earned = state.global.badges
  const defs = game.achievements
  const count = defs.filter((d) => earned[d.id]).length
  const gold = defs.filter((d) => d.medal === 'gold')
  const silver = defs.filter((d) => d.medal === 'silver')

  const Group = ({ title, list, color }) => (
    <section className="mb-5">
      <h3 className="text-[13px] uppercase tracking-[.25em] font-bold mb-3 flex items-center gap-3" style={{ color }}>
        {title} <span className="text-white/40 font-normal tracking-normal">{list.filter((d) => earned[d.id]).length}/{list.length}</span>
        <span className="flex-1 h-px bg-white/10" />
      </h3>
      <div className="grid grid-cols-4 gap-3">
        {list.map((d, i) => {
          const got = !!earned[d.id]
          return (
            <motion.div key={d.id} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.03 }} whileHover={{ y: -3 }} className={`flex items-center gap-3 rounded-2xl border p-3 ${got ? 'bg-white/[.07] border-white/20' : 'bg-white/[.03] border-white/8'}`}>
              <Medal def={d} earned={got} size={60} />
              <div className="min-w-0">
                <div className={`text-[14px] font-bold leading-tight ${got ? '' : 'text-white/45'}`}>{got ? d.name : '???'}</div>
                <div className={`text-[11.5px] leading-snug mt-0.5 ${got ? 'text-white/65' : 'text-white/35'}`}>{got ? d.desc : d.rule?.story ? 'Skrytý odznak: hledej v příběhu.' : d.desc}</div>
              </div>
            </motion.div>
          )
        })}
      </div>
    </section>
  )

  return (
    <motion.div className="absolute inset-0 z-30" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
      <Background variant="phone" />
      <div className="absolute inset-0 bg-black/45" />
      <div className="absolute inset-x-8 top-[58px] bottom-4 overflow-y-auto thin-scroll pr-2">
        <div className="flex items-end justify-between mb-5">
          <div>
            <div className="text-[12px] uppercase tracking-[.3em] text-white/50">Sbírka</div>
            <h2 className="text-[40px] font-display font-extrabold title-gradient leading-tight">Odznaky</h2>
          </div>
          <div className="flex items-center gap-4">
            <div className="text-right"><div className="text-[34px] font-display font-bold text-gold leading-none">{count}<span className="text-white/40 text-[22px]">/{defs.length}</span></div><div className="text-[12px] text-white/50">odemčeno</div></div>
            <button type="button" onClick={() => { sfx.click(); dispatch({ type: 'BACK' }) }} className="h-11 px-5 rounded-xl bg-white/10 hover:bg-white/20 flex items-center gap-2 font-semibold transition-colors"><ArrowLeft size={18} /> Zpět</button>
          </div>
        </div>
        <Group title="Zlaté medaile" list={gold} color="#ffc857" />
        <Group title="Stříbrné medaile" list={silver} color="#c8d0e8" />
      </div>
    </motion.div>
  )
}
