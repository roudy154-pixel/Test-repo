import { useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { ChevronDown, Cloud, MessageSquare } from 'lucide-react'
import { useGame, game } from '../../engine/GameContext'
import { pickText, visibleChoices } from '../../engine/storyEngine.js'
import { sfx } from '../../engine/audio.js'
import Background from '../backgrounds/Backgrounds'
import Character from '../characters/Character'
import TypewriterText from '../ui/TypewriterText'
import ChoiceCard from '../ui/ChoiceCard'
import ChemistryMeter from '../ui/ChemistryMeter'

const NAMES = { maja: 'Mája', peta: 'Péťa', karel: 'Pan Karel', kuba: 'Kuba', tyna: 'Týna', narrator: null }

export default function DialogueScene({ node }) {
  const { state, dispatch } = useGame()
  const { run, global } = state
  const ctx = game.helpers.makeCtx(state)
  const text = pickText(node, ctx)
  const choices = visibleChoices(node, ctx)
  const [typedFor, setTypedFor] = useState(null)
  const typed = typedFor === node.id
  const setTyped = () => setTypedFor(node.id)
  const me = run.char
  const other = game.config.characters[me].other
  const meOutfit = run.outfit
  const otherOutfit = game.helpers.partnerOutfit(global, me)
  const outfits = { [me]: meOutfit, [other]: otherOutfit }
  const speaker = node.speaker === 'maja' || node.speaker === 'peta' ? node.speaker : null
  const thought = node.type === 'thought'
  const accent = speaker === 'peta' ? '#2f8bff' : speaker === 'maja' ? '#ff2d87' : '#ffc857'
  const name = thought ? `${game.config.characters[me].name} v duchu` : NAMES[node.speaker] ?? null
  const showChoices = typed && choices.length > 0

  const advance = () => {
    if (!typed) { setTyped(); return }
    if (choices.length === 0 && node.next) { sfx.click(); dispatch({ type: 'ADVANCE' }) }
  }
  const pick = (c) => dispatch({ type: 'CHOOSE', id: c.id })
  const long = text.length > 210

  const slot = (c) => (
    <motion.div
      key={c}
      className="absolute bottom-[132px]"
      style={{ [c === 'maja' ? 'left' : 'right']: c === 'maja' ? 62 : 62, width: 250, height: 500 }}
      initial={{ opacity: 0, x: c === 'maja' ? -60 : 60 }}
      animate={{
        opacity: 1,
        x: 0,
        scale: !speaker || speaker === c || (thought && c === me) ? 1.02 : 0.97,
        filter: !speaker || speaker === c || (thought && c === me) ? 'brightness(1)' : 'brightness(.62) saturate(.8)',
      }}
      transition={{ duration: 0.5 }}
    >
      <div style={{ filter: (speaker === c || (thought && c === me)) ? `drop-shadow(0 0 22px ${c === 'maja' ? 'rgba(255,45,135,.5)' : 'rgba(47,139,255,.5)'})` : 'none' }} className="w-full h-full">
        <Character char={c} outfit={outfits[c]} mood={run.moods[c] || 'neutral'} idle className="w-full h-full" />
      </div>
    </motion.div>
  )

  return (
    <div className="absolute inset-0 select-none" onClick={advance}>
      <Background variant={run.bg} />
      {run.chapter >= 3 && run.chapter < 5 && (
        <div className="absolute left-4 top-[58px] z-30"><ChemistryMeter value={run.chemistry} /></div>
      )}
      {slot('maja')}
      {slot('peta')}

      {/* karty voleb */}
      <div className="absolute left-1/2 -translate-x-1/2 bottom-[190px] w-[600px] z-20 flex flex-col gap-2.5">
        <AnimatePresence>
          {showChoices && choices.map((c, i) => <ChoiceCard key={`${node.id}-${c.id}`} choice={c} index={i} onPick={pick} accent={accent} />)}
        </AnimatePresence>
      </div>

      {/* dialogový box */}
      <motion.div
        key={node.id}
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.25 }}
        className={`absolute left-8 right-8 bottom-6 h-[148px] z-30 rounded-3xl backdrop-blur-xl px-8 pt-6 pb-4 shadow-[0_-8px_50px_rgba(0,0,0,.5)] ${thought ? 'border-2 border-dashed' : 'border'}`}
        style={{ background: thought ? 'rgba(30,18,64,.82)' : 'rgba(11,7,22,.84)', borderColor: thought ? `${accent}aa` : 'rgba(255,255,255,.16)' }}
      >
        {name && (
          <div className="absolute -top-4 left-8 h-8 pl-3 pr-4 rounded-full flex items-center gap-1.5 text-[15px] font-bold shadow-lg" style={{ background: accent, color: speaker ? '#fff' : '#1a1030' }}>
            {thought ? <Cloud size={15} /> : <MessageSquare size={14} />} {name}
          </div>
        )}
        <p className={`${long ? 'text-[21px]' : 'text-[24px]'} leading-[1.45] ${thought ? 'italic text-white/90' : node.speaker === 'narrator' || !node.speaker ? 'text-white/85' : 'text-white'}`}>
          <TypewriterText key={node.id} text={text} skip={typed} onDone={setTyped} />
        </p>
        {typed && choices.length === 0 && node.next && (
          <div className="absolute right-6 bottom-3 text-white/60 blink-arrow flex items-center gap-1 text-[12px]">
            klikni <ChevronDown size={18} />
          </div>
        )}
      </motion.div>
    </div>
  )
}
