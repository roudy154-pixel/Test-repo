import { motion } from 'framer-motion'
import { Award, Check, Heart, Play } from 'lucide-react'
import { useGame, game } from '../../engine/GameContext'
import { sfx } from '../../engine/audio.js'
import Background, { Particles } from '../backgrounds/Backgrounds'
import Character from '../characters/Character'
import { SoundToggle } from '../ui/TopBar'

const TITLE = 'Péťa a Mája: Love Story'

function CharButton({ char, onClick, done }) {
  const c = game.config.characters[char]
  const pink = char === 'maja'
  return (
    <motion.button
      type="button"
      data-testid={`start-${char}`}
      whileHover={{ y: -6, scale: 1.04 }}
      whileTap={{ scale: 0.97 }}
      onMouseEnter={() => sfx.hover()}
      onClick={() => { sfx.unlockAudio(); sfx.click(); onClick(char) }}
      className="group relative w-[300px] h-[96px] rounded-[28px] overflow-hidden text-left px-7 flex items-center gap-4 border border-white/25"
      style={{
        background: pink ? 'linear-gradient(135deg,#ff2d87 0%,#ff4d6d 60%,#ff7a59 100%)' : 'linear-gradient(135deg,#2f8bff 0%,#3d5cff 60%,#6a4dff 100%)',
        boxShadow: pink ? '0 14px 50px rgba(255,45,135,.5), inset 0 1px 0 rgba(255,255,255,.4)' : '0 14px 50px rgba(47,139,255,.5), inset 0 1px 0 rgba(255,255,255,.4)',
      }}
    >
      <div className="absolute inset-0 gold-shine opacity-0 group-hover:opacity-100 transition-opacity" />
      <span className="w-12 h-12 rounded-2xl bg-white/20 flex items-center justify-center text-[26px]">{pink ? '💗' : '💙'}</span>
      <span className="relative">
        <span className="block text-[26px] font-display font-extrabold leading-none drop-shadow">{c.label}</span>
        <span className="block text-[13px] text-white/85 mt-1.5">{pink ? 'Zahraj večer za ni' : 'Zahraj večer za něj'}</span>
      </span>
      {done && (
        <span className="absolute top-3 right-3 w-7 h-7 rounded-full bg-gold text-ink flex items-center justify-center shadow-lg" title="Dohráno">
          <Check size={16} strokeWidth={3} />
        </span>
      )}
    </motion.button>
  )
}

export default function TitleScreen({ onStart }) {
  const { state, dispatch } = useGame()
  const { global, run } = state
  const mOutfit = global.savedOutfits.maja || game.wardrobe.characters.maja.default
  const pOutfit = global.savedOutfits.peta || game.wardrobe.characters.peta.default
  const badges = Object.keys(global.badges).length
  const letters = TITLE.split('')

  return (
    <div className="absolute inset-0 overflow-hidden">
      <Background variant="title" />
      <Particles count={16} color="#ffffff" seed={21} maxSize={3} />
      <div className="absolute -left-32 top-1/3 w-[460px] h-[460px] rounded-full blur-3xl bg-pink/25" />
      <div className="absolute -right-32 top-1/4 w-[460px] h-[460px] rounded-full blur-3xl bg-blue/25" />

      <motion.div className="absolute left-[50px] bottom-[-150px] w-[300px] opacity-90" initial={{ x: -80, opacity: 0 }} animate={{ x: 0, opacity: 0.95 }} transition={{ delay: 0.5, duration: 0.9, ease: 'easeOut' }}>
        <Character char="maja" outfit={mOutfit} mood="blush" idle />
      </motion.div>
      <motion.div className="absolute right-[50px] bottom-[-150px] w-[300px] opacity-90" initial={{ x: 80, opacity: 0 }} animate={{ x: 0, opacity: 0.95 }} transition={{ delay: 0.65, duration: 0.9, ease: 'easeOut' }}>
        <Character char="peta" outfit={pOutfit} mood="nervous" idle />
      </motion.div>

      <div className="absolute top-4 right-4 z-20 flex gap-2">
        <button type="button" onClick={() => { sfx.click(); dispatch({ type: 'SCREEN', screen: 'badges' }) }} className="h-9 px-3 rounded-xl bg-white/10 hover:bg-white/20 flex items-center gap-1.5 text-[13px] font-medium transition-colors">
          <Award size={16} /> Odznaky <span className="text-gold font-bold">{badges}</span>
        </button>
        <SoundToggle />
      </div>

      <div className="absolute inset-x-0 top-[58px] flex flex-col items-center text-center">
        <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} className="flex items-center gap-2 text-[13px] tracking-[.5em] uppercase text-white/55 mb-3">
          <Heart size={13} className="text-pink" fill="currentColor" /> klikací příběh o dvou lidech a jednom pivu <Heart size={13} className="text-blue" fill="currentColor" />
        </motion.div>
        <h1 className="font-display font-extrabold text-[72px] leading-[1.02] flex flex-wrap justify-center max-w-[1000px]" aria-label={TITLE}>
          {letters.map((ch, i) => (
            <motion.span
              key={i}
              className="title-gradient inline-block"
              style={{ whiteSpace: 'pre', filter: 'drop-shadow(0 0 22px rgba(255,45,135,.45))' }}
              initial={{ y: 60, opacity: 0, rotate: -6 }}
              animate={{ y: 0, opacity: 1, rotate: 0 }}
              transition={{ delay: 0.15 + i * 0.035, type: 'spring', stiffness: 260, damping: 16 }}
            >
              {ch}
            </motion.span>
          ))}
        </h1>
        <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: 1.15, duration: 0.7 }} className="mt-2 text-[32px] font-display italic font-semibold text-gold glow-gold">
          ✦ První a poslední rande ✦
        </motion.div>
      </div>

      <div className="absolute inset-x-0 top-[360px] flex flex-col items-center gap-5">
        {run && !run.done && (
          <motion.button
            type="button"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 1.3 }}
            whileHover={{ scale: 1.04 }}
            whileTap={{ scale: 0.97 }}
            onClick={() => { sfx.unlockAudio(); sfx.click(); dispatch({ type: 'RESUME' }) }}
            className="h-11 px-6 rounded-2xl border border-gold/70 bg-gold/10 text-gold font-semibold flex items-center gap-2 hover:bg-gold/20 transition-colors"
          >
            <Play size={17} fill="currentColor" /> Pokračovat · {game.config.characters[run.char].name} · Kap. {run.chapter} {game.config.chapters[run.chapter]}
          </motion.button>
        )}
        <motion.div initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 1.4, type: 'spring', stiffness: 160, damping: 18 }} className="flex gap-8">
          <CharButton char="maja" onClick={onStart} done={global.completed.maja} />
          <CharButton char="peta" onClick={onStart} done={global.completed.peta} />
        </motion.div>
        <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.7 }} className="text-white/55 text-[14px] max-w-[540px] text-center leading-relaxed">
          Každý hraje za jednu stranu. Druhou postavu řídí hra. Stejný večer, dvě hlavy plné myšlenek – a jen jedno první rande.
        </motion.p>
      </div>

      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 2 }} className="absolute bottom-4 inset-x-0 flex justify-center">
        <div className="flex items-center gap-4 rounded-full bg-black/35 backdrop-blur border border-white/10 px-4 py-1.5 text-[12px] text-white/60" title="Ukazatel postupu">
          <span>Příběh dohrán:</span>
          <span className="flex items-center gap-1.5"><i className={`w-2.5 h-2.5 rounded-full ${global.completed.maja ? 'bg-pink shadow-[0_0_8px_#ff2d87]' : 'bg-white/15'}`} /> Mája</span>
          <span className="flex items-center gap-1.5"><i className={`w-2.5 h-2.5 rounded-full ${global.completed.peta ? 'bg-blue shadow-[0_0_8px_#2f8bff]' : 'bg-white/15'}`} /> Péťa</span>
          <span className="text-white/35">{global.completed.maja && global.completed.peta ? 'Obě strany odemčeny ✦' : global.completed.maja || global.completed.peta ? 'Zbývá druhá strana' : 'Zatím nic'}</span>
        </div>
      </motion.div>
    </div>
  )
}
