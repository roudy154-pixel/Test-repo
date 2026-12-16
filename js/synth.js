/* BEATFORGE — procedural track synthesizer.
 * Renders full DJ-friendly tracks (intro / build / drop / break / build / drop)
 * offline with the Web Audio API so the prototype needs no audio assets. */
(function (g) {
  'use strict';
  const SR = 44100;
  const TAU = Math.PI * 2;
  const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);
  function rng(seed) {
    let a = seed | 0;
    return () => {
      a = (a + 0x6d2b79f5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const CAMELOT_MINOR = { 9: '8A', 10: '3A', 11: '10A', 0: '5A', 1: '12A', 2: '7A', 3: '2A', 4: '9A', 5: '4A', 6: '11A', 7: '6A', 8: '1A' };
  const NOTE = ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'];

  // Song structure. Every track shares it so players learn to mix on phrases.
  const SECTIONS = [
    { name: 'INTRO', bars: 8, kick: 1, hat: 1, clap: 0, bass: 0, pad: 0, lead: 0, riser: 0 },
    { name: 'BUILD', bars: 4, kick: 1, hat: 1, clap: 1, bass: 1, pad: 1, lead: 0, riser: 1 },
    { name: 'DROP', bars: 16, kick: 1, hat: 1, clap: 1, bass: 1, pad: 1, lead: 1, riser: 0, impact: 1 },
    { name: 'BREAK', bars: 8, kick: 0, hat: 0, clap: 0, bass: 0, pad: 1, lead: 1, riser: 0, soft: 1 },
    { name: 'BUILD', bars: 4, kick: 1, kickFrom: 2, hat: 1, clap: 1, bass: 0, pad: 1, lead: 0, riser: 1 },
    { name: 'DROP', bars: 16, kick: 1, hat: 1, clap: 1, bass: 1, pad: 1, lead: 1, riser: 0, impact: 1 },
  ];

  const STYLES = {
    house: {
      kick: [0, 4, 8, 12], closed: [0, 2, 4, 6, 8, 10, 12, 14], open: [2, 6, 10, 14], clap: [4, 12],
      bass: [2, 6, 10, 14], bassLen: 0.8, arp: [0, -1, 1, -1, 2, -1, 1, -1, 0, -1, 2, -1, 3, -1, 2, -1],
    },
    techno: {
      kick: [0, 4, 8, 12], closed: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15], open: [2, 6, 10, 14], clap: [4, 12],
      bass: [1, 3, 5, 7, 9, 11, 13, 15], bassLen: 0.5, arp: [0, 0, -1, 2, 0, -1, 1, -1, 0, 0, -1, 2, 3, -1, 2, -1],
    },
    electro: {
      kick: [0, 4, 8, 12], closed: [0, 2, 4, 6, 8, 10, 12, 14], open: [6, 14], clap: [4, 12, 15],
      bass: [0, 3, 6, 8, 11, 14], bassLen: 0.7, arp: [0, 1, 2, 3, 2, 1, 2, 3, 0, 1, 2, 3, 2, 1, 3, 2],
    },
    deep: { // deep house: laid-back, offbeat hats, rolling sub
      kick: [0, 4, 8, 12], closed: [2, 6, 10, 14], open: [2, 10], clap: [4, 12],
      bass: [2, 5, 10, 13], bassLen: 0.9, arp: [0, -1, -1, -1, 2, -1, -1, -1, 1, -1, -1, -1, 3, -1, -1, -1],
    },
    disco: { // nu-disco / funky house: octave-bouncing bass and a busy chord stab
      kick: [0, 4, 8, 12], closed: [0, 2, 4, 6, 8, 10, 12, 14], open: [2, 6, 10, 14], clap: [4, 12],
      bass: [0, 2, 3, 6, 8, 10, 11, 14], bassLen: 0.45, arp: [0, -1, 2, 2, -1, 1, -1, 3, 0, -1, 2, -1, 1, -1, 3, 2],
    },
    trap: { // half-time trap: 808 sub, snare on beat 3, rattling hats
      kick: [0, 7, 10], closed: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15], open: [14], clap: [8],
      bass: [0, 10], bassLen: 2.2, arp: [0, -1, -1, 0, -1, -1, 2, -1, -1, 1, -1, -1, 3, -1, -1, -1],
    },
    dnb: { // drum & bass: broken two-step kick, snare on 2 and 4, rolling bass
      kick: [0, 10], closed: [0, 2, 4, 6, 8, 10, 12, 14], open: [6, 14], clap: [4, 12],
      bass: [0, 3, 6, 10, 11, 14], bassLen: 0.6, arp: [0, -1, -1, 2, -1, -1, 1, -1, 0, -1, -1, 2, -1, 3, -1, -1],
    },
    trance: {
      kick: [0, 4, 8, 12], closed: [2, 6, 10, 14], open: [2, 6, 10, 14], clap: [4, 12],
      bass: [2, 3, 6, 7, 10, 11, 14, 15], bassLen: 0.6, arp: [0, 1, 2, 3, 2, 1, 0, 1, 2, 3, 2, 1, 0, 1, 2, 3],
    },
  };

  const SPECS = [
    { id: 'neon', title: 'Neon Skyline', artist: 'Pixel Pulse', bpm: 124, root: 57, style: 'house', seed: 11, prog: [[0, 'm'], [8, 'M'], [3, 'M'], [10, 'M']], color: '#19d3ff' },
    { id: 'circuit', title: 'Midnight Circuit', artist: 'Vector Ghost', bpm: 126, root: 53, style: 'electro', seed: 23, prog: [[0, 'm'], [5, 'm'], [8, 'M'], [10, 'M']], color: '#8a6bff' },
    { id: 'chrome', title: 'Chrome Reactor', artist: 'Atom Echo', bpm: 128, root: 50, style: 'techno', seed: 37, prog: [[0, 'm'], [0, 'm'], [8, 'M'], [7, 'M']], color: '#ff3df2' },
    { id: 'solar', title: 'Solar Flare', artist: 'Helios Drive', bpm: 130, root: 55, style: 'trance', seed: 41, prog: [[0, 'm'], [8, 'M'], [10, 'M'], [7, 'm']], color: '#ffb703' },
    { id: 'hyper', title: 'Hyperdrive', artist: 'Kilo Nova', bpm: 132, root: 48, style: 'techno', seed: 59, prog: [[0, 'm'], [3, 'M'], [8, 'M'], [10, 'M']], color: '#3ddc84' },
    { id: 'velvet', title: 'Velvet Hour', artist: 'Moon Motel', bpm: 120, root: 52, style: 'deep', seed: 71, prog: [[0, 'm'], [5, 'm'], [10, 'M'], [8, 'M']], color: '#4d8bff' },
    { id: 'funk', title: 'Mirrorball Fever', artist: 'Disco Cartel', bpm: 122, root: 55, style: 'disco', seed: 83, prog: [[0, 'm'], [3, 'M'], [5, 'm'], [10, 'M']], color: '#ff8ad8' },
    { id: 'trap', title: 'Blackout 808', artist: 'Lil Vortex', bpm: 140, root: 49, style: 'trap', seed: 97, prog: [[0, 'm'], [0, 'm'], [8, 'M'], [10, 'M']], color: '#ff4466' },
    { id: 'jungle', title: 'Jungle Pulse', artist: 'Rude Signal', bpm: 172, root: 50, style: 'dnb', seed: 101, prog: [[0, 'm'], [8, 'M'], [3, 'M'], [10, 'M']], color: '#c6ff3d' },
    { id: 'liquid', title: 'Liquid Ember', artist: 'Halo Break', bpm: 174, root: 57, style: 'dnb', seed: 113, prog: [[0, 'm'], [5, 'm'], [8, 'M'], [3, 'M']], color: '#ff9f43' },
  ];
  const GENRE = { house: 'HOUSE', electro: 'ELECTRO', techno: 'TECHNO', trance: 'TRANCE', deep: 'DEEP HOUSE', disco: 'NU-DISCO', trap: 'TRAP', dnb: 'DRUM & BASS' };

  // ---- direct DSP (no Web Audio graph: ~100x faster than scheduling thousands of nodes) ----
  const tick = () => new Promise((r) => setTimeout(r, 0));
  const hp1 = (x, a) => { let lp = 0; for (let i = 0; i < x.length; i++) { lp += a * (x[i] - lp); x[i] -= lp; } return x; };

  async function renderTrack(spec) {
    const bpm = spec.bpm, beat = 60 / bpm, bar = beat * 4, step = beat / 4;
    const style = STYLES[spec.style];
    const totalBars = SECTIONS.reduce((a, s) => a + s.bars, 0);
    const N = Math.round(totalBars * bar * SR);
    const rand = rng(spec.seed);
    const L = new Float32Array(N), R = new Float32Array(N), M = new Float32Array(N), LEAD = new Float32Array(N), duck = new Float32Array(N).fill(1);
    const noise = (len) => { const o = new Float32Array(len); for (let i = 0; i < len; i++) o[i] = rand() * 2 - 1; return o; };
    const addBoth = (t, src, g) => {
      const s = Math.round(t * SR), n = Math.min(src.length, N - s);
      for (let i = 0; i < n; i++) { const v = src[i] * g; L[s + i] += v; R[s + i] += v; }
    };
    const addTo = (dst, t, src, g) => { const s = Math.round(t * SR), n = Math.min(src.length, N - s); for (let i = 0; i < n; i++) dst[s + i] += src[i] * g; };

    // one-shot drum samples, rendered once and reused
    const kickS = (() => {
      const len = Math.floor(0.42 * SR), o = new Float32Array(len); let ph = 0;
      for (let i = 0; i < len; i++) {
        const t = i / SR, f = 46 + 124 * Math.exp(-t / 0.032);
        ph += (TAU * f) / SR;
        o[i] = Math.sin(ph) * Math.exp(-t / 0.115) * Math.min(1, t / 0.002);
      }
      return o;
    })();
    const hatS = [0, 1, 2].map(() => { const o = noise(Math.floor(0.06 * SR)); hp1(hp1(o, 0.62), 0.62); for (let i = 0; i < o.length; i++) o[i] *= Math.exp(-i / SR / 0.011); return o; });
    const openS = (() => { const o = noise(Math.floor(0.3 * SR)); hp1(hp1(o, 0.62), 0.62); for (let i = 0; i < o.length; i++) o[i] *= Math.exp(-i / SR / 0.07); return o; })();
    const clapS = (() => {
      const o = new Float32Array(Math.floor(0.22 * SR)), nz = noise(o.length);
      let lo = 0, bp = 0;
      const fc = 2 * Math.sin((Math.PI * 1500) / SR);
      for (let i = 0; i < o.length; i++) {
        const t = i / SR;
        lo += fc * bp; const hi = nz[i] - lo - 1.1 * bp; bp += fc * hi;
        const burst = t < 0.033 ? Math.exp(-(t % 0.011) / 0.003) * 0.7 : Math.exp(-(t - 0.033) / 0.055);
        o[i] = bp * burst * 2.2;
      }
      return o;
    })();
    const crashS = (() => {
      const len = Math.floor(1.8 * SR), o = noise(len); hp1(hp1(o, 0.4), 0.4);
      let ph = 0;
      for (let i = 0; i < len; i++) {
        const t = i / SR; ph += (TAU * (30 + 40 * Math.exp(-t / 0.3))) / SR;
        o[i] = o[i] * Math.exp(-t / 0.5) * 0.7 + Math.sin(ph) * Math.exp(-t / 0.3) * 1.2;
      }
      return o;
    })();

    function bassNote(midi, dur, v) {
      const f = mtof(midi), len = Math.floor((dur + 0.02) * SR), o = new Float32Array(len);
      let ph = 0, lo = 0, bp = 0;
      for (let i = 0; i < len; i++) {
        const t = i / SR;
        ph += f / SR; if (ph >= 1) ph -= 1;
        const cut = 160 + 840 * Math.exp(-t / (dur * 0.35)), fc = 2 * Math.sin((Math.PI * cut) / SR);
        lo += fc * bp; const hi = (2 * ph - 1) - lo - 0.2 * bp; bp += fc * hi;
        const env = Math.min(1, t / 0.006) * (t < dur * 0.7 ? 1 : Math.max(0, (dur - t) / (dur * 0.3)));
        o[i] = (lo * 0.9 + Math.sin(TAU * f * t) * 0.8) * env * v;
      }
      return o;
    }
    function leadNote(midi, dur, v, saw) {
      const f = mtof(midi), len = Math.floor((dur + 0.03) * SR), o = new Float32Array(len);
      let ph = 0, lo = 0, bp = 0;
      for (let i = 0; i < len; i++) {
        const t = i / SR;
        ph += f / SR; if (ph >= 1) ph -= 1;
        const w = saw ? 2 * ph - 1 : ph < 0.5 ? 1 : -1;
        const cut = 700 + 2500 * Math.exp(-t / (dur * 0.5)), fc = 2 * Math.sin((Math.PI * cut) / SR);
        lo += fc * bp; const hi = w - lo - 0.33 * bp; bp += fc * hi;
        o[i] = lo * v * Math.min(1, t / 0.004) * Math.exp(-t / (dur * 0.6));
      }
      return o;
    }
    function padBar(notes, v, cutoff) {
      const len = Math.floor(bar * SR), o = new Float32Array(len);
      const fr = [], ph = [];
      for (const n of notes) for (const det of [-8, 8]) { fr.push(mtof(n) * Math.pow(2, det / 1200) / SR); ph.push(rand()); }
      let lo = 0, bp = 0; const fc = 2 * Math.sin((Math.PI * cutoff) / SR);
      for (let i = 0; i < len; i++) {
        let sum = 0;
        for (let k = 0; k < fr.length; k++) { ph[k] += fr[k]; if (ph[k] >= 1) ph[k] -= 1; sum += 2 * ph[k] - 1; }
        lo += fc * bp; const hi = sum / fr.length - lo - 1.4 * bp; bp += fc * hi;
        const t = i / len, env = t < 0.35 ? t / 0.35 : t < 0.8 ? 1 : (1 - t) / 0.2;
        o[i] = lo * env * v;
      }
      return o;
    }
    function riserBar(t0, bars) {
      const len = Math.floor(bars * bar * SR), nz = noise(len); let lo = 0, bp = 0;
      for (let i = 0; i < len; i++) {
        const p = i / len, cut = 300 * Math.pow(10000 / 300, p), fc = 2 * Math.sin((Math.PI * Math.min(cut, SR / 6)) / SR);
        lo += fc * bp; const hi = nz[i] - lo - 0.8 * bp; bp += fc * hi;
        const v = bp * p * 0.5, s = Math.round(t0 * SR) + i;
        if (s < N) { L[s] += v; R[s] += v; }
      }
    }

    const sections = [];
    let barIdx = 0;
    for (const sec of SECTIONS) {
      sections.push({ name: sec.name, start: barIdx * bar, end: (barIdx + sec.bars) * bar, startBar: barIdx, bars: sec.bars });
      if (sec.impact) addBoth(barIdx * bar, crashS, 0.45);
      if (sec.riser) riserBar(barIdx * bar, sec.bars);
      for (let b = 0; b < sec.bars; b++) {
        const t0 = (barIdx + b) * bar;
        const [coff, ctype] = spec.prog[(barIdx + b) % 4];
        const rootMidi = spec.root + coff;
        const tri = (ctype === 'm' ? [0, 3, 7] : [0, 4, 7]).map((x) => rootMidi + x);
        const tones = [tri[0], tri[1], tri[2], tri[0] + 12];
        if (sec.kick && b >= (sec.kickFrom || 0)) {
          for (const s of style.kick) addBoth(t0 + s * step, kickS, 0.95);
          for (const ks of style.kick) { // sidechain duck on every kick
            const i0 = Math.round((t0 + ks * step) * SR), n = Math.round(beat * 0.8 * SR);
            for (let j = 0; j < n && i0 + j < N; j++) duck[i0 + j] = 0.3 + 0.7 * (j / n);
          }
        }
        if (sec.hat) {
          for (const s of style.closed) addBoth(t0 + s * step, hatS[(s + b) % 3], 0.5 + rand() * 0.3);
          for (const s of style.open) addBoth(t0 + s * step, openS, 0.5);
        }
        if (sec.clap) for (const s of style.clap) addBoth(t0 + s * step, clapS, 0.55);
        if (sec.bass) {
          for (const s of style.bass) {
            const up = b % 4 === 3 && s >= 12 ? 12 : 0;
            addTo(M, t0 + s * step, bassNote(rootMidi - 24 + up, step * 4 * style.bassLen * 0.5 + step * 0.5, 0.55), 1);
          }
        }
        if (sec.pad) addTo(M, t0, padBar(tri.map((n) => n + 12), sec.soft ? 0.5 : 0.35, sec.riser ? 700 + b * 500 : 1400), 1);
        if (sec.lead) {
          for (let s = 0; s < 16; s++) {
            const ti = style.arp[s];
            if (ti < 0 || (sec.soft && s % 4 !== 0)) continue;
            addTo(LEAD, t0 + s * step, leadNote(tones[ti] + 12, step * (sec.soft ? 3 : 1.8), sec.soft ? 0.12 : 0.17, spec.style === 'trance' || spec.style === 'dnb'), 1);
          }
        }
        if (sec.riser && b >= sec.bars - 2) { // snare roll into the drop
          const dens = b === sec.bars - 2 ? 2 : 1;
          for (let s = 0; s < 16; s += dens) addBoth(t0 + s * step, clapS, 0.2 + 0.45 * ((b - (sec.bars - 2)) * 16 + s) / 32);
        }
      }
      barIdx += sec.bars;
      await tick(); // keep the page responsive while rendering
    }

    // lead bus -> dotted-eighth feedback delay, then everything melodic goes through the sidechain duck
    const D = Math.round(beat * 0.75 * SR);
    const wet = new Float32Array(N); let lp = 0;
    for (let i = 0; i < N; i++) {
      const dry = i >= D ? LEAD[i - D] * 0.28 + wet[i - D] * 0.35 : 0;
      lp += 0.35 * (dry - lp); wet[i] = lp;
    }
    const W = 23; // Haas micro-delay on the right channel for width
    for (let i = 0; i < N; i++) {
      const m = (M[i] + LEAD[i] + wet[i]) * duck[i];
      L[i] += m; M[i] = m;
    }
    for (let i = 0; i < N; i++) R[i] += i >= W ? M[i - W] : 0;

    // soft clip + normalise
    let pk = 0;
    for (let i = 0; i < N; i++) { L[i] = Math.tanh(L[i] * 0.9); R[i] = Math.tanh(R[i] * 0.9); const a = Math.max(Math.abs(L[i]), Math.abs(R[i])); if (a > pk) pk = a; }
    const g = 0.9 / (pk || 1);
    for (let i = 0; i < N; i++) { L[i] *= g; R[i] *= g; }
    const buffer = new AudioBuffer({ numberOfChannels: 2, length: N, sampleRate: SR });
    buffer.copyToChannel(L, 0); buffer.copyToChannel(R, 1);
    return {
      id: spec.id, title: spec.title, artist: spec.artist, bpm, color: spec.color, genre: GENRE[spec.style] || '',
      key: CAMELOT_MINOR[spec.root % 12] || '—', keyName: NOTE[spec.root % 12] + 'm',
      firstBeat: 0, duration: buffer.duration, buffer, sections, synthetic: true,
    };
  }

  g.Synth = { SPECS, SECTIONS, renderTrack };
})(window);
