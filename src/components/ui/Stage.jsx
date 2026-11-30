import { useLayoutEffect, useRef, useState } from 'react'

export const STAGE_W = 1280
export const STAGE_H = 720

// Pevné plátno 16:9 (1280×720) škálované do okna s letterboxem.
export default function Stage({ children }) {
  const [scale, setScale] = useState(1)
  const ref = useRef(null)
  useLayoutEffect(() => {
    const fit = () => setScale(Math.min(window.innerWidth / STAGE_W, window.innerHeight / STAGE_H))
    fit()
    window.addEventListener('resize', fit)
    return () => window.removeEventListener('resize', fit)
  }, [])
  return (
    <div className="fixed inset-0 flex items-center justify-center bg-black overflow-hidden">
      <div
        ref={ref}
        data-stage
        className="relative overflow-hidden bg-ink shadow-[0_0_80px_rgba(255,45,135,.15)]"
        style={{ width: STAGE_W, height: STAGE_H, transform: `scale(${scale})`, transformOrigin: 'center center', flex: 'none' }}
      >
        {children}
      </div>
    </div>
  )
}
