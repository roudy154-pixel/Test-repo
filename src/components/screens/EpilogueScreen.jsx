import { useEffect, useRef } from 'react'
import { motion } from 'framer-motion'
import { Award, Download, Heart, Home, Lock, RefreshCw, Smile, Sparkles, Star } from 'lucide-react'
import { useGame, game } from '../../engine/GameContext'
import { sfx } from '../../engine/audio.js'
import Background from '../backgrounds/Backgrounds'
import Polaroid, { downloadPolaroid } from '../ui/Polaroid'

const END_ICONS = { Heart, Sparkles, Smile }

export default function EpilogueScreen({ node }) {
  const { state, dispatch } = useGame()
  const { run, global } = state
  const me = game.config.characters[run.char]
  const other = game.config.characters[me.other]
  const ending = node.ending || run.ending || 'spark'
  const endCfg = game.config.endings[ending]
  const EndIcon = END_ICONS[endCfg.icon] || Heart
  const svgRef = useRef(null)
  const both = global.completed.maja && global.completed.peta
  const found = Object.keys(game.reveals).filter((id) => global.reveals.includes(id))
  const mOutfit = run.char === 'maja' ? run.outfit : game.helpers.partnerOutfit(global, run.char)
  const pOutfit = run.char === 'peta' ? run.outfit : game.helpers.partnerOutfit(global, run.char)

  useEffect(() => { sfx.finale() }, [])

  const stat = (icon, label, value) => (
    <div className="flex-1 rounded-2xl bg-ink-2/85 backdrop-blur-xl border border-white/15 px-3 py-2.5 text-center">
      <div className="flex justify-center text-gold mb-0.5">{icon}</div>
      <div className="text-[20px] font-display font-bold leading-tight">{value}</div>
      <div className="text-[10.5px] uppercase tracking-wider text-white/50">{label}</div>
    </div>
  )

  return (
    <div className="absolute inset-0 overflow-hidden">
      <Background variant={run.bg === 'river' ? 'river' : 'street'} />
      <div className="absolute inset-0 bg-gradient-to-r from-black/40 via-transparent to-black/60" />

      <motion.div
        initial={{ y: -520, rotate: -14, opacity: 0 }}
        animate={{ y: 0, rotate: -3, opacity: 1 }}
        transition={{ type: 'spring', stiffness: 70, damping: 13, delay: 0.3 }}
        className="absolute left-[62px] top-[66px] w-[470px]"
        style={{ filter: 'drop-shadow(0 24px 40px rgba(0,0,0,.6))' }}
      >
        <motion.div initial={{ filter: 'sepia(1) brightness(1.5) blur(6px)' }} animate={{ filter: 'sepia(0) brightness(1) blur(0px)' }} transition={{ delay: 1.2, duration: 2.6 }}>
          <Polaroid svgRef={svgRef} mOutfit={mOutfit} pOutfit={pOutfit} ending={ending} caption={node.caption || 'První a poslední rande'} sub="pátek · U Zlaté kachny" />
        </motion.div>
      </motion.div>

      <motion.div initial={{ opacity: 0, x: 50 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.8, duration: 0.7 }} className="absolute right-6 top-[60px] bottom-4 w-[640px] flex flex-col gap-3">
        <div className="flex items-center gap-2 self-start rounded-full px-4 py-1.5 text-[13px] font-bold uppercase tracking-[.18em] bg-gold/15 border border-gold/50 text-gold">
          <EndIcon size={15} fill={ending === 'forever' ? 'currentColor' : 'none'} /> Konec: {endCfg.name}
        </div>
        <div className="rounded-3xl bg-ink/75 backdrop-blur-xl border border-white/12 px-6 py-4 shadow-2xl">
          <h2 className="text-[42px] leading-[1.05] font-display font-extrabold title-gradient mb-2">{node.title}</h2>
          <p className="text-[16.5px] leading-relaxed text-white/90 whitespace-pre-line">{node.text}</p>
        </div>

        <div className="flex gap-2.5">
          {stat(<Star size={17} fill="currentColor" />, 'XP za večer', `+${run.runXp}`)}
          {stat(<Heart size={17} fill="currentColor" />, 'Chemie', `${run.chemistry} %`)}
          {stat(<Sparkles size={17} />, 'Skryté odpovědi', run.secrets)}
          {stat(<Award size={17} />, 'Odznaky', Object.keys(global.badges).length)}
        </div>

        <div className="flex-1 min-h-0 rounded-2xl bg-ink-2/85 backdrop-blur-xl border border-white/12 p-4 flex flex-col">
          <div className="text-[11px] uppercase tracking-[.2em] text-white/50 mb-2 flex items-center gap-2">
            {both ? <Sparkles size={13} className="text-gold" /> : <Lock size={13} />} Skryté souvislosti
            {both && <span className="text-white/35 normal-case tracking-normal">· odhaleno {found.length}/{Object.keys(game.reveals).length}</span>}
          </div>
          {both ? (
            <div className="overflow-y-auto thin-scroll pr-1 flex flex-col gap-2.5">
              {found.length === 0 && <p className="text-white/55 text-[14px]">Tentokrát jsi žádnou souvislost nenašel/nenašla. Zkus jiné volby.</p>}
              {found.map((id) => {
                const r = game.reveals[id]
                return (
                  <div key={id} className="rounded-xl bg-white/[.05] border border-white/10 p-2.5">
                    <div className="text-[12px] font-bold text-gold mb-1">{r.title}</div>
                    <div className="text-[12.5px] leading-snug text-pink-soft mb-1 pl-2 border-l-2 border-pink">{r.maja}</div>
                    <div className="text-[12.5px] leading-snug text-blue-soft pl-2 border-l-2 border-blue">{r.peta}</div>
                  </div>
                )
              })}
            </div>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center text-center gap-2 text-white/60 text-[14.5px] px-6">
              <Lock size={26} className="text-white/40" />
              Co si ten večer opravdu myslel/a {other.name}? Zahraj stejný večer jeho/jejíma očima a odemkneš skryté souvislosti.
            </div>
          )}
        </div>

        <div className="flex gap-2.5">
          <motion.button
            type="button"
            data-testid="switch-partner"
            whileHover={{ scale: 1.03, y: -2 }}
            whileTap={{ scale: 0.97 }}
            onClick={() => { sfx.click(); dispatch({ type: 'SWITCH', char: me.other }) }}
            className="flex-1 h-14 rounded-2xl font-display font-bold text-[17px] flex items-center justify-center gap-2 border border-white/30"
            style={{ background: `linear-gradient(135deg, ${other.accent}, ${me.other === 'maja' ? '#ff7a59' : '#6a4dff'})`, boxShadow: `0 8px 30px ${other.accent}66` }}
          >
            <RefreshCw size={18} /> Zahrát večer očima: {other.name}
          </motion.button>
          <button type="button" title="Stáhnout Polaroid jako PNG" onClick={() => { sfx.click(); downloadPolaroid(svgRef.current) }} className="h-14 w-14 rounded-2xl bg-white/10 hover:bg-white/20 flex items-center justify-center transition-colors"><Download size={20} /></button>
          <button type="button" title="Odznaky" onClick={() => { sfx.click(); dispatch({ type: 'SCREEN', screen: 'badges' }) }} className="h-14 w-14 rounded-2xl bg-white/10 hover:bg-white/20 flex items-center justify-center transition-colors"><Award size={20} /></button>
          <button type="button" title="Titulka" onClick={() => { sfx.click(); dispatch({ type: 'TO_TITLE' }) }} className="h-14 w-14 rounded-2xl bg-white/10 hover:bg-white/20 flex items-center justify-center transition-colors"><Home size={20} /></button>
        </div>
      </motion.div>
    </div>
  )
}
