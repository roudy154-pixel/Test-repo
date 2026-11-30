import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Battery, CheckCheck, ChevronDown, Clock, Send, Signal, Wifi, Brain, Phone, Video } from 'lucide-react'
import { useGame, game } from '../../engine/GameContext'
import { pickText, visibleChoices } from '../../engine/storyEngine.js'
import { sfx } from '../../engine/audio.js'
import Background from '../backgrounds/Backgrounds'
import TypewriterText from '../ui/TypewriterText'
import ChoiceCard from '../ui/ChoiceCard'

function Bubble({ m, accent, accent2 }) {
  if (m.from === 'sys')
    return (
      <motion.div initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1 }} className="self-center text-[11.5px] text-white/55 bg-white/8 rounded-full px-3 py-1 flex items-center gap-1.5">
        <Clock size={11} /> {m.text}
      </motion.div>
    )
  const mine = m.from === 'me'
  return (
    <motion.div
      initial={{ opacity: 0, y: 16, scale: 0.85 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ type: 'spring', stiffness: 420, damping: 24 }}
      className={`max-w-[82%] px-3.5 py-2 text-[14.5px] leading-snug text-white shadow-md ${mine ? 'self-end rounded-[18px] rounded-br-[5px]' : 'self-start rounded-[18px] rounded-bl-[5px] bg-[#2d2948]'}`}
      style={mine ? { background: `linear-gradient(135deg, ${accent}, ${accent2})`, transformOrigin: 'bottom right' } : { transformOrigin: 'bottom left' }}
    >
      {m.text}
      {mine && <CheckCheck size={13} className="inline-block ml-1.5 -mb-0.5 opacity-80" />}
    </motion.div>
  )
}

export default function PhoneChapter({ node }) {
  const { state, dispatch } = useGame()
  const { run } = state
  const ctx = game.helpers.makeCtx(state)
  const text = pickText(node, ctx)
  const choices = visibleChoices(node, ctx)
  const meCfg = game.config.characters[run.char]
  const accent = meCfg.accent
  const accent2 = run.char === 'maja' ? '#ff7a59' : '#6a4dff'
  const thread = run.thread

  const [shown, setShown] = useState(() => thread.length - thread.filter((m) => m.node === node.id).length)
  const [typing, setTyping] = useState(false)
  const [buzz, setBuzz] = useState(0)
  const [hover, setHover] = useState(null)
  const [typedFor, setTypedFor] = useState(null)
  const typed = typedFor === node.id || !text
  const busy = shown < thread.length

  useEffect(() => {
    if (shown >= thread.length) { setTyping(false); return undefined }
    const m = thread[shown]
    let t
    if (m.from === 'them') {
      setTyping(true)
      t = setTimeout(() => { setTyping(false); sfx.receive(); setBuzz((b) => b + 1); setShown((s) => s + 1) }, 850 + Math.min(m.text.length * 16, 1000))
    } else if (m.from === 'me') {
      t = setTimeout(() => { sfx.send(); setShown((s) => s + 1) }, 380)
    } else {
      t = setTimeout(() => setShown((s) => s + 1), 700)
    }
    return () => clearTimeout(t)
  }, [shown, thread.length, thread])

  const advance = () => {
    if (busy) return
    if (!typed) { setTypedFor(node.id); return }
    if (choices.length === 0 && node.next) { sfx.click(); dispatch({ type: 'ADVANCE' }) }
  }
  const preview = hover ? (hover.thread || []).find((m) => m.from === 'me')?.text || hover.label : ''
  const visible = thread.slice(0, shown)

  return (
    <div className="absolute inset-0" onClick={advance}>
      <Background variant="phone" />

      {/* telefon */}
      <motion.div
        key={buzz}
        initial={false}
        animate={buzz ? { x: [0, -5, 5, -4, 4, -2, 0], rotate: [0, -0.8, 0.8, -0.5, 0.5, 0, 0] } : {}}
        transition={{ duration: 0.45 }}
        className="absolute left-[150px] top-[64px] w-[330px] h-[626px] rounded-[46px] p-[11px] shadow-[0_30px_90px_rgba(0,0,0,.65),0_0_70px_rgba(255,45,135,.25)]"
        style={{ background: 'linear-gradient(145deg,#2a2540,#0d0a1a)', border: '1px solid rgba(255,255,255,.14)' }}
      >
        <div className="relative w-full h-full rounded-[36px] overflow-hidden bg-[#0f0c1f] flex flex-col">
          <div className="absolute top-2 left-1/2 -translate-x-1/2 w-[92px] h-[22px] rounded-full bg-black z-10" />
          <div className="flex items-center justify-between px-6 pt-2.5 pb-1 text-[12px] font-semibold text-white/85">
            <span>{run.clock || '21:47'}</span>
            <span className="flex items-center gap-1.5"><Signal size={12} /><Wifi size={12} /><Battery size={14} /></span>
          </div>
          <div className="px-4 py-2.5 flex items-center gap-3 border-b border-white/10 bg-[#171330]">
            <div className="w-10 h-10 rounded-full flex items-center justify-center font-bold text-[16px] text-white" style={{ background: `linear-gradient(135deg, ${run.char === 'maja' ? '#2f8bff' : '#ff2d87'}, #7a4dff)` }}>
              {meCfg.phoneContact[0]}
            </div>
            <div className="flex-1 min-w-0">
              <div className="text-[14px] font-semibold truncate">{meCfg.phoneContact}</div>
              <div className="text-[11.5px] text-emerald-300/90">{typing ? 'píše…' : 'online'}</div>
            </div>
            <Phone size={16} className="text-white/40" /><Video size={17} className="text-white/40" />
          </div>
          <div className="flex-1 min-h-0 px-3 py-3 flex flex-col justify-end gap-2 overflow-hidden" style={{ WebkitMaskImage: 'linear-gradient(to bottom, transparent 0, #000 56px)', maskImage: 'linear-gradient(to bottom, transparent 0, #000 56px)' }}>
            {visible.map((m) => <Bubble key={m.id} m={m} accent={accent} accent2={accent2} />)}
            <AnimatePresence>
              {typing && (
                <motion.div initial={{ opacity: 0, y: 8, scale: 0.8 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, scale: 0.8 }} className="self-start rounded-[18px] rounded-bl-[5px] bg-[#2d2948] px-4 py-3 flex gap-1.5" aria-label="píše">
                  <i className="typing-dot w-2 h-2 rounded-full bg-white/70" /><i className="typing-dot w-2 h-2 rounded-full bg-white/70" /><i className="typing-dot w-2 h-2 rounded-full bg-white/70" />
                </motion.div>
              )}
            </AnimatePresence>
          </div>
          <div className="p-3 pt-2 bg-[#171330] border-t border-white/10">
            <div className="min-h-[42px] rounded-2xl bg-black/30 border border-white/10 px-3.5 py-2 flex items-center gap-2 text-[13.5px]">
              <span className={`flex-1 leading-snug ${preview ? 'text-white/90' : 'text-white/30'}`}>{preview || 'Napiš zprávu…'}{preview && <i className="inline-block w-[2px] h-4 bg-white/80 ml-0.5 align-middle animate-pulse" />}</span>
              <span className="w-8 h-8 rounded-full flex items-center justify-center shrink-0" style={{ background: preview ? accent : 'rgba(255,255,255,.1)' }}><Send size={15} /></span>
            </div>
          </div>
        </div>
      </motion.div>

      {/* myšlenky a volby */}
      <div className="absolute left-[560px] right-[44px] top-[70px] bottom-[34px] flex flex-col justify-center gap-5">
        <motion.div initial={{ opacity: 0, x: 30 }} animate={{ opacity: busy ? 0.35 : 1, x: 0 }} className="rounded-3xl border-2 border-dashed backdrop-blur-xl px-7 py-5 min-h-[130px]" style={{ background: 'rgba(30,18,64,.75)', borderColor: `${accent}99` }}>
          <div className="flex items-center gap-2 text-[12px] font-bold uppercase tracking-[.2em] mb-2" style={{ color: accent }}>
            <Brain size={15} /> {meCfg.name} v duchu
          </div>
          <p className="text-[23px] leading-[1.45] italic text-white/92 min-h-[66px]">
            {!busy && <TypewriterText key={node.id} text={text} skip={typed} onDone={() => setTypedFor(node.id)} />}
          </p>
          {!busy && typed && choices.length === 0 && node.next && (
            <div className="flex justify-end text-white/55 text-[12px] items-center gap-1 blink-arrow">klikni <ChevronDown size={18} /></div>
          )}
        </motion.div>
        <div className="flex flex-col gap-2.5">
          <AnimatePresence>
            {!busy && typed && choices.map((c, i) => (
              <ChoiceCard key={`${node.id}-${c.id}`} choice={c} index={i} accent={accent} onHover={setHover} onPick={(ch) => { setHover(null); dispatch({ type: 'CHOOSE', id: ch.id }) }} />
            ))}
          </AnimatePresence>
        </div>
      </div>
    </div>
  )
}
