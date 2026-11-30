import { useEffect } from 'react'
import { motion } from 'framer-motion'
import { useGame, game } from '../../engine/GameContext'
import { sfx } from '../../engine/audio.js'
import Background from '../backgrounds/Backgrounds'
import { chapterOf } from '../../engine/storyEngine.js'

export default function ChapterCard({ node }) {
  const { state, dispatch } = useGame()
  const n = chapterOf(node) || state.run.chapter
  const me = game.config.characters[state.run.char]
  useEffect(() => {
    sfx.chapter()
    const t = setTimeout(() => dispatch({ type: 'ADVANCE' }), 3600)
    return () => clearTimeout(t)
  }, [node.id, dispatch])
  return (
    <div className="absolute inset-0 flex items-center justify-center cursor-pointer" onClick={() => dispatch({ type: 'ADVANCE' })}>
      <Background variant="phone" />
      <div className="absolute inset-0 bg-black/55" />
      <div className="relative text-center">
        <motion.div initial={{ opacity: 0, scale: 1.6 }} animate={{ opacity: 0.18, scale: 1 }} transition={{ duration: 1.1, ease: 'easeOut' }} className="absolute left-1/2 -translate-x-1/2 -top-24 text-[300px] leading-none font-display font-black" style={{ color: me.accent, WebkitTextStroke: '2px currentColor', WebkitTextFillColor: 'transparent' }}>
          {n}
        </motion.div>
        <motion.div initial={{ opacity: 0, letterSpacing: '0.1em' }} animate={{ opacity: 1, letterSpacing: '0.6em' }} transition={{ duration: 1.2 }} className="text-[18px] uppercase text-white/70 mb-4">
          Kapitola {n}
        </motion.div>
        <motion.h2 initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.4, duration: 0.8 }} className="text-[72px] font-display font-extrabold title-gradient leading-tight px-10">
          {node.title || game.config.chapters[n]}
        </motion.h2>
        {node.text && (
          <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.2, duration: 0.8 }} className="mt-4 text-[20px] italic text-white/70">
            {node.text}
          </motion.p>
        )}
        <motion.div initial={{ scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ delay: 0.8, duration: 0.9 }} className="mx-auto mt-6 h-[3px] w-48 rounded-full" style={{ background: `linear-gradient(90deg, transparent, ${me.accent}, transparent)` }} />
      </div>
    </div>
  )
}
