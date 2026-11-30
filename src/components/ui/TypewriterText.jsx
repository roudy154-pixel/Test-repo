import { useEffect, useState } from 'react'
import { sfx } from '../../engine/audio.js'

const reduced = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

// Postupné vypisování textu. `skip` = zobraz hned celé. Neviditelný zbytek drží layout.
export default function TypewriterText({ text, speed = 24, skip = false, onDone, className = '', quiet = false }) {
  const [n, setN] = useState(0)
  useEffect(() => {
    if (skip || reduced || !text) {
      setN(text.length)
      if (!skip) onDone?.()
      return undefined
    }
    let i = 0
    let t
    setN(0)
    const step = () => {
      i += 1
      setN(i)
      if (!quiet && i % 2 === 0) sfx.type()
      if (i >= text.length) {
        onDone?.()
        return
      }
      const ch = text[i - 1]
      const d = /[.!?…]/.test(ch) ? 230 : /[,;:–—]/.test(ch) ? 110 : speed
      t = setTimeout(step, d)
    }
    t = setTimeout(step, 160)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [text, skip])
  return (
    <span className={className}>
      {text.slice(0, n)}
      <span className="opacity-0">{text.slice(n)}</span>
    </span>
  )
}
