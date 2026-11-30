// Decentní zvukové efekty generované přes Web Audio API (žádné audio soubory).

let ctx = null
let master = null
let muted = false

export function setMuted(m) {
  muted = !!m
  if (master) master.gain.value = muted ? 0 : 0.55
}

function ensure() {
  if (muted) return null
  try {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext
      if (!AC) return null
      ctx = new AC()
      master = ctx.createGain()
      master.gain.value = 0.55
      master.connect(ctx.destination)
    }
    if (ctx.state === 'suspended') ctx.resume()
    return ctx
  } catch {
    return null
  }
}

function tone({ f = 440, t = 0.14, type = 'sine', v = 0.18, at = 0, to = null }) {
  const c = ensure()
  if (!c) return
  const o = c.createOscillator()
  const g = c.createGain()
  const t0 = c.currentTime + at
  o.type = type
  o.frequency.setValueAtTime(f, t0)
  if (to) o.frequency.exponentialRampToValueAtTime(to, t0 + t)
  g.gain.setValueAtTime(0.0001, t0)
  g.gain.exponentialRampToValueAtTime(v, t0 + 0.012)
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + t)
  o.connect(g).connect(master)
  o.start(t0)
  o.stop(t0 + t + 0.03)
}

function noise({ t = 0.3, v = 0.12, from = 400, to = 3000, at = 0 }) {
  const c = ensure()
  if (!c) return
  const len = Math.floor(c.sampleRate * t)
  const buf = c.createBuffer(1, len, c.sampleRate)
  const d = buf.getChannelData(0)
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len)
  const src = c.createBufferSource()
  src.buffer = buf
  const f = c.createBiquadFilter()
  f.type = 'bandpass'
  const t0 = c.currentTime + at
  f.frequency.setValueAtTime(from, t0)
  f.frequency.exponentialRampToValueAtTime(to, t0 + t)
  const g = c.createGain()
  g.gain.setValueAtTime(v, t0)
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + t)
  src.connect(f).connect(g).connect(master)
  src.start(t0)
}

let lastType = 0
export const sfx = {
  unlockAudio() { ensure() },
  click() { tone({ f: 520, to: 780, t: 0.07, type: 'triangle', v: 0.12 }) },
  hover() { tone({ f: 900, t: 0.03, type: 'sine', v: 0.03 }) },
  type() {
    const now = performance.now()
    if (now - lastType < 55) return
    lastType = now
    tone({ f: 300 + Math.random() * 120, t: 0.025, type: 'square', v: 0.018 })
  },
  receive() { tone({ f: 880, t: 0.12, type: 'sine', v: 0.16 }); tone({ f: 1320, t: 0.18, type: 'sine', v: 0.14, at: 0.09 }) },
  send() { noise({ t: 0.22, v: 0.1, from: 500, to: 3800 }); tone({ f: 600, to: 1000, t: 0.12, type: 'triangle', v: 0.1 }) },
  whoosh() { noise({ t: 0.5, v: 0.1, from: 300, to: 2400 }) },
  xp() { tone({ f: 988, t: 0.09, type: 'triangle', v: 0.13 }); tone({ f: 1318, t: 0.16, type: 'triangle', v: 0.13, at: 0.07 }) },
  chem() { tone({ f: 523, t: 0.2, type: 'sine', v: 0.1 }); tone({ f: 659, t: 0.25, type: 'sine', v: 0.1, at: 0.08 }) },
  secret() { [784, 988, 1175, 1568].forEach((f, i) => tone({ f, t: 0.18, type: 'sine', v: 0.12, at: i * 0.07 })) },
  badge() { [523, 659, 784, 1047].forEach((f, i) => tone({ f, t: 0.28, type: 'triangle', v: 0.14, at: i * 0.1 })) },
  unlock() { tone({ f: 440, to: 880, t: 0.25, type: 'sawtooth', v: 0.06 }); tone({ f: 1318, t: 0.3, type: 'sine', v: 0.1, at: 0.18 }) },
  save() { [659, 784, 988].forEach((f, i) => tone({ f, t: 0.22, type: 'triangle', v: 0.13, at: i * 0.08 })) },
  chapter() { noise({ t: 0.7, v: 0.08, from: 200, to: 1800 }); [262, 330, 392].forEach((f, i) => tone({ f, t: 0.8, type: 'sine', v: 0.08, at: 0.1 + i * 0.12 })) },
  finale() { [523, 659, 784, 1047, 1318].forEach((f, i) => tone({ f, t: 0.6, type: 'triangle', v: 0.12, at: i * 0.14 })) },
  deny() { tone({ f: 180, to: 120, t: 0.18, type: 'sawtooth', v: 0.07 }) },
}
