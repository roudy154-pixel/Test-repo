import { useState } from 'react'
import { motion } from 'framer-motion'
import { Check, Crown, Footprints, Lock, Ruler, Save, Shirt, Sparkles, Star, X } from 'lucide-react'
import { useGame, game } from '../../engine/GameContext'
import { isUnlocked, styleBonusFor, styleInfo } from '../../engine/storyEngine.js'
import { sfx } from '../../engine/audio.js'
import Background from '../backgrounds/Backgrounds'
import Character from '../characters/Character'

const CAT_ICONS = { Crown, Shirt, Ruler, Footprints }
const STYLE_COLORS = { elegant: '#ffc857', sporty: '#2f8bff', cozy: '#ff9a5c', goofy: '#ff2d87', edgy: '#b18cff' }

function ItemCard({ item, equipped, locked, reason, onPick, onHover, char }) {
  const [shake, setShake] = useState(0)
  return (
    <motion.button
      type="button"
      key={shake}
      animate={shake ? { x: [0, -6, 6, -4, 4, 0] } : {}}
      whileHover={{ y: -3, scale: 1.03 }}
      whileTap={{ scale: 0.96 }}
      onMouseEnter={() => { onHover(item.id); if (!locked) sfx.hover() }}
      onMouseLeave={() => onHover(null)}
      onClick={() => {
        if (locked) { sfx.deny(); setShake((s) => s + 1); return }
        sfx.click(); onPick(item)
      }}
      className={`relative rounded-2xl p-2.5 text-left border transition-colors overflow-hidden ${equipped ? 'border-gold bg-gold/10 shadow-[0_0_24px_rgba(255,200,87,.35)]' : 'border-white/12 bg-white/[.05] hover:border-white/40'}`}
    >
      <div className={`h-[92px] rounded-xl flex items-center justify-center bg-gradient-to-b from-white/10 to-transparent ${locked ? 'opacity-40 grayscale' : ''}`}>
        {item.kind === 'none'
          ? <span className="text-white/40 text-[13px]">bez pokrývky</span>
          : <Character char={char} outfit={{ [item.cat]: item.id }} mannequin crop={item.cat} className="h-full w-auto" />}
      </div>
      <div className="mt-1.5 text-[13px] font-semibold leading-tight truncate">{item.name}</div>
      <div className="flex gap-1 mt-1 h-[14px]">
        {item.tags.map((t) => <i key={t} title={game.config.styles[t]} className="not-italic text-[10px] px-1.5 rounded-full text-ink font-bold" style={{ background: STYLE_COLORS[t] }}>{game.config.styles[t]}</i>)}
      </div>
      {equipped && <span className="absolute top-2 right-2 w-5 h-5 rounded-full bg-gold text-ink flex items-center justify-center"><Check size={13} strokeWidth={3} /></span>}
      {locked && (
        <div className="absolute inset-0 bg-ink/65 backdrop-blur-[1px] flex flex-col items-center justify-center text-center px-2 gap-1">
          <Lock size={22} className="text-gold" />
          <span className="text-[11.5px] leading-tight text-white/90">{reason}</span>
        </div>
      )}
    </motion.button>
  )
}

export default function WardrobeScreen({ node, mode = 'story' }) {
  const { state, dispatch } = useGame()
  const { run, global } = state
  const char = run.char
  const cfg = game.config.characters[char]
  const cats = game.wardrobe.categories
  const [cat, setCat] = useState('top')
  const [hover, setHover] = useState(null)
  const items = game.wardrobe.characters[char].items
  const preview = { ...run.outfit }
  if (hover && game.items[hover] && isUnlocked(game.items[hover], char, global, game.config)) preview[game.items[hover].cat] = hover
  const info = styleInfo(Object.values(run.outfit).map((id) => game.items[id]))
  const bonus = styleBonusFor(info.count, game.config)
  const comment = node?.text
  const nextLock = items.filter((i) => i.unlock?.xp && !isUnlocked(i, char, global, game.config)).sort((a, b) => a.unlock.xp - b.unlock.xp)[0]
  const lockReason = (it) => (it.unlock.xp != null ? `${it.unlock.xp} XP (máš ${global.xp})` : `Dohraj příběh za ${game.config.characters[cfg.other].name}`)

  return (
    <motion.div className="absolute inset-0" initial={mode === 'overlay' ? { opacity: 0, y: 20 } : false} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 20 }} style={{ zIndex: mode === 'overlay' ? 35 : 'auto' }}>
      <Background variant="room" />
      <div className="absolute inset-0 bg-gradient-to-r from-ink/70 via-transparent to-ink/50" />

      {/* boční panel */}
      <div className="absolute left-4 top-[58px] bottom-4 w-[392px] rounded-3xl bg-ink-2/88 backdrop-blur-xl border border-white/12 p-4 flex flex-col shadow-2xl">
        <div className="flex gap-1.5 mb-3">
          {cats.map((c) => {
            const Icon = CAT_ICONS[c.icon]
            const active = c.id === cat
            return (
              <button key={c.id} type="button" onClick={() => { sfx.click(); setCat(c.id) }} className={`flex-1 rounded-xl py-2 flex flex-col items-center gap-1 text-[11px] font-semibold transition-colors ${active ? 'text-ink' : 'bg-white/8 hover:bg-white/16 text-white/80'}`} style={active ? { background: cfg.accent, color: '#fff' } : undefined}>
                <Icon size={18} /> {c.label}
              </button>
            )
          })}
        </div>
        <div className="grid grid-cols-2 gap-2.5 overflow-y-auto thin-scroll pr-1 flex-1 content-start">
          {items.filter((i) => i.cat === cat).map((it) => (
            <ItemCard
              key={it.id}
              item={it}
              char={char}
              equipped={run.outfit[cat] === it.id}
              locked={!isUnlocked(it, char, global, game.config)}
              reason={it.unlock ? lockReason(it) : ''}
              onHover={setHover}
              onPick={(i) => dispatch({ type: 'SET_ITEM', id: i.id })}
            />
          ))}
        </div>
      </div>

      {/* postava */}
      <div className="absolute left-[420px] right-[340px] top-[104px] bottom-0 flex items-end justify-center">
        <div className="absolute bottom-[40px] w-[380px] h-[70px] rounded-[50%] bg-gradient-to-b from-white/15 to-transparent blur-[2px]" />
        <motion.div initial={{ y: 30, opacity: 0 }} animate={{ y: 0, opacity: 1 }} className="h-[600px] w-[300px] relative">
          <Character char={char} outfit={preview} mood={info.count >= 3 ? 'smile' : hover ? 'wink' : 'neutral'} idle className="w-full h-full" />
        </motion.div>
      </div>

      {/* pravý panel */}
      <div className="absolute right-4 top-[132px] w-[310px] flex flex-col gap-3">
        <div className="rounded-2xl bg-ink-2/88 backdrop-blur-xl border border-white/12 p-4">
          <div className="text-[11px] uppercase tracking-[.18em] text-white/50 mb-1">Tvůj styl</div>
          <div className="flex items-center gap-2 text-[22px] font-display font-bold" style={{ color: info.dominant ? STYLE_COLORS[info.dominant] : '#fff' }}>
            <Sparkles size={20} /> {info.dominant ? game.config.styles[info.dominant] : 'Neutrální'}
          </div>
          <div className="flex gap-1.5 mt-2">
            {[0, 1, 2, 3].map((i) => <i key={i} className="h-2 flex-1 rounded-full" style={{ background: i < info.count ? STYLE_COLORS[info.dominant] : 'rgba(255,255,255,.12)' }} />)}
          </div>
          <p className="text-[12.5px] text-white/60 mt-2 leading-snug">Čím víc kousků ladí stylem, tím větší bonus za outfit.</p>
          <div className="mt-2 flex items-center gap-1.5 text-gold font-bold text-[14px]"><Star size={14} fill="currentColor" /> +{bonus} XP za uložení{run.styleBonusGiven ? ' (už vyplaceno)' : ''}</div>
        </div>
        <div className="rounded-2xl bg-ink-2/88 backdrop-blur-xl border border-white/12 p-4 text-[13px]">
          <div className="text-[11px] uppercase tracking-[.18em] text-white/50 mb-2">Odemykání</div>
          <div className="text-white/80">Máš <b className="text-gold">{global.xp} XP</b>.</div>
          {nextLock ? (
            <div className="mt-1.5 text-white/65">Další prémiový kousek: <b>{nextLock.name}</b> za {nextLock.unlock.xp} XP.
              <div className="h-1.5 rounded-full bg-white/10 mt-2 overflow-hidden"><div className="h-full bg-gradient-to-r from-pink to-gold" style={{ width: `${Math.min(100, (global.xp / nextLock.unlock.xp) * 100)}%` }} /></div>
            </div>
          ) : <div className="mt-1.5 text-white/65">Všechny XP kousky jsou odemčené ✦</div>}
          <div className="mt-2 text-white/65">Zbytek se odemkne dohráním příběhu za {game.config.characters[cfg.other].name}.</div>
        </div>
        {comment && (
          <div className="rounded-2xl border-2 border-dashed px-4 py-3 text-[13.5px] italic text-white/85 bg-[rgba(30,18,64,.75)]" style={{ borderColor: `${cfg.accent}88` }}>{comment}</div>
        )}
      </div>

      {/* Save vpravo nahoře */}
      <div className="absolute right-4 top-[58px] flex gap-2 z-20">
        {mode === 'overlay' && (
          <button type="button" onClick={() => { sfx.click(); dispatch({ type: 'WARDROBE', open: false }) }} className="h-[60px] w-[60px] rounded-2xl bg-white/10 hover:bg-white/20 flex items-center justify-center transition-colors" title="Zavřít šatnu"><X size={22} /></button>
        )}
        <motion.button
          type="button"
          data-testid="save-outfit"
          whileHover={{ scale: 1.05, y: -2 }}
          whileTap={{ scale: 0.96 }}
          onClick={() => { sfx.save(); dispatch({ type: 'SAVE_OUTFIT', advance: mode === 'story' }) }}
          className="h-[60px] px-8 rounded-2xl font-display font-extrabold text-[22px] flex items-center gap-2.5 text-ink border border-white/40"
          style={{ background: 'linear-gradient(135deg,#ffe08a,#ffc857 50%,#f0a31a)', boxShadow: '0 10px 40px rgba(255,200,87,.5), inset 0 1px 0 rgba(255,255,255,.7)' }}
        >
          <Save size={22} /> Save
        </motion.button>
      </div>

      <div className="absolute left-[430px] top-[60px] text-[15px] text-white/75">
        <div className="text-[11px] uppercase tracking-[.2em] text-white/45">Šatna</div>
        <div className="text-[24px] font-display font-bold text-white">Co si obléct, {cfg.name}?</div>
      </div>
    </motion.div>
  )
}
