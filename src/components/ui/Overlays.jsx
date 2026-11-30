import { useEffect } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Gem, Save, Sparkles } from 'lucide-react'
import { useGame, game } from '../../engine/GameContext'
import { sfx } from '../../engine/audio.js'
import Medal from './Medal'

function Toast({ t, dispatch, runChar }) {
  const def = t.kind === 'badge' ? game.achievements.find((a) => a.id === t.badge) : null
  useEffect(() => {
    if (t.kind === 'badge') { sfx.badge() } else if (t.kind === 'unlock') { sfx.unlock() } else { sfx.save() }
    const timer = setTimeout(() => dispatch({ type: 'DISMISS_TOAST', id: t.id }), t.kind === 'badge' ? 4200 : 3000)
    return () => clearTimeout(timer)
  }, [t.id, t.kind, dispatch])

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: -40, scale: 0.9 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: -20, scale: 0.95 }}
      transition={{ type: 'spring', stiffness: 380, damping: 26 }}
      onClick={() => dispatch({ type: 'DISMISS_TOAST', id: t.id })}
      className="pointer-events-auto relative overflow-hidden rounded-2xl border backdrop-blur-xl px-4 py-3 flex items-center gap-3 shadow-[0_10px_40px_rgba(0,0,0,.55)] min-w-[320px]"
      style={{ background: 'rgba(21,13,43,.92)', borderColor: t.kind === 'badge' ? (def?.medal === 'gold' ? '#ffc857' : '#b9c2d9') : t.kind === 'unlock' ? '#ff2d87' : '#2f8bff' }}
    >
      <div className="absolute inset-0 gold-shine opacity-60 pointer-events-none" />
      {t.kind === 'badge' && def && (
        <>
          <div className="-my-2 -ml-1"><Medal def={def} earned size={54} /></div>
          <div className="relative">
            <div className="text-[11px] uppercase tracking-[.16em] text-gold font-bold">Nový odznak · {def.medal === 'gold' ? 'zlatý' : 'stříbrný'}</div>
            <div className="text-[17px] font-bold leading-tight">{def.name}</div>
            <div className="text-[12.5px] text-white/65 max-w-[250px]">{def.desc}</div>
          </div>
        </>
      )}
      {t.kind === 'unlock' && (
        <>
          <div className="w-11 h-11 rounded-xl bg-pink/20 text-pink-soft flex items-center justify-center relative"><Gem size={22} /></div>
          <div className="relative">
            <div className="text-[11px] uppercase tracking-[.16em] text-pink-soft font-bold">Odemčeno v šatně{t.char && t.char !== runChar ? ` · ${game.config.characters[t.char].name}` : ''}</div>
            <div className="text-[17px] font-bold leading-tight">{t.name}</div>
          </div>
        </>
      )}
      {t.kind === 'saved' && (
        <>
          <div className="w-11 h-11 rounded-xl bg-blue/20 text-blue-soft flex items-center justify-center relative"><Save size={22} /></div>
          <div className="relative text-[16px] font-bold">Outfit uložen ✦</div>
        </>
      )}
    </motion.div>
  )
}

export function ToastLayer() {
  const { state, dispatch } = useGame()
  return (
    <div className="absolute top-14 inset-x-0 z-[70] flex flex-col items-center gap-2 pointer-events-none">
      <AnimatePresence initial={false}>
        {state.ui.toasts.slice(0, 3).map((t) => <Toast key={t.id} t={t} dispatch={dispatch} runChar={state.run?.char} />)}
      </AnimatePresence>
    </div>
  )
}

function Fx({ f, dispatch, i }) {
  useEffect(() => {
    if (f.kind === 'xp') sfx.xp()
    else if (f.kind === 'chem' && f.amount > 0) sfx.chem()
    else if (f.kind === 'secret') sfx.secret()
    const timer = setTimeout(() => dispatch({ type: 'DISMISS_FX', id: f.id }), f.kind === 'secret' ? 1900 : 1500)
    return () => clearTimeout(timer)
  }, [f.id, f.kind, f.amount, dispatch])

  if (f.kind === 'secret')
    return (
      <motion.div
        initial={{ opacity: 0, scale: 0.6, y: 20 }}
        animate={{ opacity: [0, 1, 1, 0], scale: [0.6, 1.1, 1, 1], y: [20, 0, -8, -30] }}
        transition={{ duration: 1.8, times: [0, 0.2, 0.7, 1] }}
        className="absolute left-1/2 top-[34%] -translate-x-1/2 text-[34px] font-display font-extrabold text-gold glow-gold flex items-center gap-2"
      >
        <Sparkles /> Skrytá odpověď! <Sparkles />
      </motion.div>
    )
  const xp = f.kind === 'xp'
  const neg = f.amount < 0
  return (
    <motion.div
      initial={{ opacity: 0, y: 10, scale: 0.7 }}
      animate={{ opacity: [0, 1, 1, 0], y: [10, -20, -60, -100], scale: [0.7, 1.2, 1, 1] }}
      transition={{ duration: 1.4, times: [0, 0.18, 0.7, 1], ease: 'easeOut' }}
      className={`absolute font-display font-extrabold text-[30px] ${xp ? 'text-gold glow-gold' : neg ? 'text-blue-soft glow-blue' : 'text-pink glow-pink'}`}
      style={{ left: xp ? 'calc(50% - 130px)' : 'calc(50% + 40px)', top: `${38 + (i % 3) * 3}%` }}
    >
      {xp ? `+${f.amount} XP` : `♥ ${f.amount > 0 ? '+' : '−'}${Math.abs(f.amount)}`}
    </motion.div>
  )
}

export function FxLayer() {
  const { state, dispatch } = useGame()
  return (
    <div className="absolute inset-0 z-[60] pointer-events-none overflow-hidden">
      {state.ui.fx.map((f, i) => <Fx key={f.id} f={f} dispatch={dispatch} i={i} />)}
    </div>
  )
}

export function ConfirmDialog({ dialog, onClose, dispatch }) {
  return (
    <AnimatePresence>
      {dialog && (
        <motion.div className="absolute inset-0 z-[80] flex items-center justify-center bg-black/60 backdrop-blur-sm" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose}>
          <motion.div
            initial={{ scale: 0.92, y: 12 }}
            animate={{ scale: 1, y: 0 }}
            exit={{ scale: 0.95, opacity: 0 }}
            onClick={(e) => e.stopPropagation()}
            className="w-[460px] rounded-3xl bg-ink-2 border border-white/15 p-7 shadow-2xl"
          >
            <h3 className="text-[22px] font-display font-bold mb-2">{dialog.title}</h3>
            <p className="text-white/70 text-[15px] leading-relaxed mb-6">{dialog.text}</p>
            <div className="flex gap-3 justify-end">
              <button type="button" onClick={() => { sfx.click(); onClose() }} className="px-5 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 transition-colors font-medium">Zrušit</button>
              <button
                type="button"
                onClick={() => { sfx.click(); dispatch(dialog.action); onClose() }}
                className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-pink to-[#ff5c5c] hover:brightness-110 transition font-semibold"
              >
                Potvrdit
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
