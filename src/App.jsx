import { useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { GameProvider, useGame, game } from './engine/GameContext'
import { sfx } from './engine/audio.js'
import Stage from './components/ui/Stage'
import TopBar from './components/ui/TopBar'
import { ConfirmDialog, FxLayer, ToastLayer } from './components/ui/Overlays'
import TitleScreen from './components/screens/TitleScreen'
import ChapterCard from './components/screens/ChapterCard'
import PhoneChapter from './components/screens/PhoneChapter'
import DialogueScene from './components/screens/DialogueScene'
import WardrobeScreen from './components/screens/WardrobeScreen'
import EpilogueScreen from './components/screens/EpilogueScreen'
import BadgesScreen from './components/screens/BadgesScreen'

function Fade({ children, k }) {
  return (
    <motion.div
      key={k}
      className="absolute inset-0"
      initial={{ opacity: 0, scale: 1.015 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.99 }}
      transition={{ duration: 0.45, ease: 'easeInOut' }}
    >
      {children}
    </motion.div>
  )
}

function Game() {
  const { state, dispatch } = useGame()
  const [confirm, setConfirm] = useState(null)
  const { run, ui } = state
  const node = run ? game.nodes[run.nodeId] : null

  const start = (char) => {
    if (run && !run.done && run.char === char) {
      setConfirm({ title: `Začít znovu za ${game.config.characters[char].name}?`, text: 'Rozehraný příběh se nahradí novým. XP, odznaky a odemčené věci zůstanou.', action: { type: 'START', char } })
    } else if (run && !run.done) {
      setConfirm({ title: `Začít za ${game.config.characters[char].name}?`, text: `Rozehraný příběh za ${game.config.characters[run.char].name} se ukončí. XP, odznaky a odemčené věci zůstanou.`, action: { type: 'START', char } })
    } else {
      dispatch({ type: 'START', char })
    }
  }

  const storyActive = !!node && (ui.screen === 'story' || (ui.screen === 'badges' && ui.back === 'story'))
  let scene = null
  let key = 'title'
  if (!storyActive) {
    scene = <TitleScreen onStart={start} />
  } else if (node.type === 'chapter') {
    key = `chapter-${node.id}`
    scene = <ChapterCard node={node} />
  } else if (node.type === 'phone') {
    key = 'phone'
    scene = <PhoneChapter node={node} />
  } else if (node.type === 'wardrobe') {
    key = 'wardrobe'
    scene = <WardrobeScreen node={node} mode="story" />
  } else if (node.type === 'epilogue') {
    key = `epilogue-${node.id}`
    scene = <EpilogueScreen node={node} />
  } else {
    key = `scene-${run.bg}`
    scene = <DialogueScene node={node} />
  }

  const inStory = storyActive
  const showWardrobeOverlay = inStory && ui.wardrobeOpen && node.type !== 'wardrobe'

  return (
    <Stage>
      <AnimatePresence mode="wait" initial={false}>
        <Fade k={key} key={key}>{scene}</Fade>
      </AnimatePresence>
      <AnimatePresence>
        {showWardrobeOverlay && <WardrobeScreen key="wardrobe-overlay" node={null} mode="overlay" />}
      </AnimatePresence>
      <AnimatePresence>{ui.screen === 'badges' && <BadgesScreen key="badges" />}</AnimatePresence>
      {inStory && node.type !== 'chapter' && <TopBar onConfirm={setConfirm} />}
      <FxLayer />
      <ToastLayer />
      <ConfirmDialog dialog={confirm} onClose={() => setConfirm(null)} dispatch={dispatch} />
    </Stage>
  )
}

export default function App() {
  return (
    <GameProvider>
      <Game />
    </GameProvider>
  )
}
