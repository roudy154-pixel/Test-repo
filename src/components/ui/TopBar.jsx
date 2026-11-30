import { useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Award, Home, Menu, RotateCcw, Shirt, Shuffle, Star, Volume2, VolumeX } from 'lucide-react'
import { useGame, game } from '../../engine/GameContext'
import { sfx } from '../../engine/audio.js'

export function SoundToggle({ className = '' }) {
  const { state, dispatch } = useGame()
  const muted = state.global.muted
  return (
    <button
      type="button"
      title={muted ? 'Zapnout zvuk' : 'Ztlumit zvuk'}
      aria-label={muted ? 'Zapnout zvuk' : 'Ztlumit zvuk'}
      onClick={() => { dispatch({ type: 'MUTE' }); if (muted) setTimeout(() => sfx.click(), 30) }}
      className={`w-9 h-9 rounded-xl bg-white/10 hover:bg-white/20 flex items-center justify-center transition-colors ${className}`}
    >
      {muted ? <VolumeX size={18} className="text-white/60" /> : <Volume2 size={18} />}
    </button>
  )
}

function IconButton({ title, onClick, children, active }) {
  return (
    <motion.button
      type="button"
      title={title}
      aria-label={title}
      whileHover={{ y: -1 }}
      whileTap={{ scale: 0.92 }}
      onClick={() => { sfx.click(); onClick() }}
      className={`h-9 px-2.5 rounded-xl flex items-center gap-1.5 text-[13px] font-medium transition-colors ${active ? 'bg-gold/90 text-ink' : 'bg-white/10 hover:bg-white/20'}`}
    >
      {children}
    </motion.button>
  )
}

export default function TopBar({ onConfirm }) {
  const { state, dispatch } = useGame()
  const { run, global, ui } = state
  const [menu, setMenu] = useState(false)
  const ch = run?.chapter
  const chName = ch ? game.config.chapters[ch] : null
  const other = run ? game.config.characters[game.config.characters[run.char].other] : null
  const me = run ? game.config.characters[run.char] : null
  const badgeCount = Object.keys(global.badges).length
  const canWardrobe = run && run.chapter >= 2 && run.chapter < 5 && ui.screen === 'story'

  return (
    <div className="absolute top-0 inset-x-0 h-12 z-40 flex items-center justify-between px-4 bg-gradient-to-b from-black/70 to-transparent">
      <div className="flex items-center gap-3 min-w-0">
        <span className="font-display font-bold text-[15px] tracking-wide title-gradient">Péťa &amp; Mája</span>
        {chName && (
          <span className="flex items-center gap-2 rounded-full bg-white/10 border border-white/10 px-3 py-1 text-[12.5px]">
            <span className="w-1.5 h-1.5 rounded-full" style={{ background: me.accent, boxShadow: `0 0 8px ${me.accent}` }} />
            <span className="text-white/60">Kap. {ch > 4 ? '✦' : ch}</span>
            <span className="font-semibold">{chName}</span>
          </span>
        )}
        {me && <span className="text-[12px] text-white/50 hidden xl:inline">hraješ za: <b style={{ color: me.accent }}>{me.name}</b></span>}
      </div>

      <div className="flex items-center gap-2">
        <motion.div key={global.xp} initial={{ scale: 1.25 }} animate={{ scale: 1 }} className="h-9 px-3 rounded-xl bg-gold/15 border border-gold/40 text-gold flex items-center gap-1.5 text-[14px] font-bold" title="Získané XP">
          <Star size={15} fill="currentColor" /> {global.xp} XP
        </motion.div>
        {canWardrobe && (
          <IconButton title="Šatna" onClick={() => dispatch({ type: 'WARDROBE', open: !ui.wardrobeOpen })} active={ui.wardrobeOpen}>
            <Shirt size={16} /> <span className="hidden lg:inline">Šatna</span>
          </IconButton>
        )}
        <IconButton title="Odznaky" onClick={() => dispatch({ type: 'SCREEN', screen: ui.screen === 'badges' ? ui.back : 'badges' })} active={ui.screen === 'badges'}>
          <Award size={16} /> <span className="hidden lg:inline">Odznaky</span> <span className="text-gold font-bold">{badgeCount}</span>
        </IconButton>
        <div className="relative">
          <IconButton title="Příběh" onClick={() => setMenu((m) => !m)} active={menu}>
            <Menu size={16} /> <span className="hidden lg:inline">Příběh</span>
          </IconButton>
          <AnimatePresence>
            {menu && (
              <>
                <div className="fixed inset-0" onClick={() => setMenu(false)} style={{ zIndex: -1 }} />
                <motion.div
                  initial={{ opacity: 0, y: -6, scale: 0.97 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -6 }}
                  className="absolute right-0 mt-2 w-64 rounded-2xl bg-ink-2/95 backdrop-blur border border-white/15 p-1.5 shadow-2xl"
                >
                  {run && (
                    <button type="button" className="menu-item" onClick={() => { setMenu(false); onConfirm({ title: `Přepnout na postavu: ${other.name}?`, text: `Rozehraný příběh za ${me.name} se ukončí. XP, odznaky a odemčené věci zůstanou.`, action: { type: 'SWITCH' } }) }}>
                      <Shuffle size={16} /> Přepnout na {other.name}
                    </button>
                  )}
                  {run && (
                    <button type="button" className="menu-item" onClick={() => { setMenu(false); onConfirm({ title: 'Restartovat příběh?', text: `Začneš znovu od první zprávy (za ${me.name}). XP, odznaky a odemčené věci zůstanou.`, action: { type: 'RESTART' } }) }}>
                      <RotateCcw size={16} /> Restartovat příběh
                    </button>
                  )}
                  <button type="button" className="menu-item" onClick={() => { setMenu(false); dispatch({ type: 'TO_TITLE' }) }}>
                    <Home size={16} /> Zpět na titulku
                  </button>
                </motion.div>
              </>
            )}
          </AnimatePresence>
        </div>
        <SoundToggle />
      </div>
    </div>
  )
}
