/* BEATFORGE — rolling 3-band waveform + full-track overview, with beat grid, cues, loops, sections. */
(function (g) {
  'use strict';
  const DECK_COL = ['#19d3ff', '#ff3df2'];
  const HOT_COL = ['#ff4d6d', '#ffb703', '#3ddc84', '#4dabff'];

  function fit(canvas) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const r = canvas.getBoundingClientRect();
    const w = Math.max(10, Math.round(r.width)), h = Math.max(10, Math.round(r.height));
    if (canvas.width !== w * dpr || canvas.height !== h * dpr) { canvas.width = w * dpr; canvas.height = h * dpr; }
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { ctx, w, h };
  }

  function nextSection(deck, pos) {
    const tr = deck.track;
    if (!tr || !tr.sections) return null;
    for (const s of tr.sections) if (s.start > pos + 0.05) return s;
    return null;
  }

  class RollView {
    constructor(canvas, deck) { this.canvas = canvas; this.deck = deck; this.zoom = 6; this.col = DECK_COL[deck.idx]; }
    draw() {
      const { ctx, w, h } = fit(this.canvas);
      const d = this.deck, tr = d.track;
      ctx.clearRect(0, 0, w, h);
      const bg = ctx.createLinearGradient(0, 0, 0, h);
      bg.addColorStop(0, 'rgba(8,10,20,.82)'); bg.addColorStop(1, 'rgba(4,5,12,.9)');
      ctx.fillStyle = bg; ctx.fillRect(0, 0, w, h);
      if (!tr || !tr.an) {
        ctx.fillStyle = 'rgba(255,255,255,.25)'; ctx.font = '600 13px system-ui'; ctx.textAlign = 'center';
        ctx.fillText('DECK ' + d.name + ' — LOAD A TRACK FROM THE LIBRARY', w / 2, h / 2 + 4); return;
      }
      const an = tr.an, pos = d.getPos(), rate = d.rate || 1;
      const pxSec = w / this.zoom, cx = w / 2, mid = h / 2;
      const phase = d.phase(), punch = d.playing ? Math.pow(1 - phase, 4) : 0;
      const halfTrack = (w / 2 / pxSec) * rate;
      const t0 = pos - halfTrack, t1 = pos + halfTrack;

      // beat-synced backlight
      const glow = ctx.createRadialGradient(cx, mid, 0, cx, mid, w * 0.45);
      glow.addColorStop(0, this.col + (Math.round(18 + punch * 60).toString(16).padStart(2, '0')));
      glow.addColorStop(1, 'transparent');
      ctx.fillStyle = glow; ctx.fillRect(0, 0, w, h);

      // waveform bars (three overlapping bands: bass = blue, mids = orange, highs = white)
      const step = 2, scale = (mid - 8) * (1 + 0.16 * punch);
      const bands = [
        ['rgba(36,98,255,.95)', an.low, 1.0],
        ['rgba(255,150,40,.92)', an.mid, 0.82],
        ['rgba(255,255,255,.9)', an.high, 0.55],
      ];
      for (const [color, arr, k] of bands) {
        ctx.fillStyle = color; ctx.beginPath();
        for (let x = 0; x < w; x += step) {
          const t = pos + ((x - cx) / pxSec) * rate;
          const i = Math.floor(t * an.cps);
          if (i < 0 || i >= an.n) continue;
          const bh = Math.max(1, arr[i] * an.peak[i] * scale * k);
          ctx.rect(x, mid - bh, step - 0.4, bh * 2);
        }
        ctx.fill();
      }

      // loop region
      if (d.loop) {
        const x0 = cx + ((d.loop.start - pos) / rate) * pxSec, x1 = cx + ((d.loop.end - pos) / rate) * pxSec;
        ctx.fillStyle = 'rgba(255,196,0,.16)'; ctx.fillRect(x0, 0, x1 - x0, h);
        ctx.fillStyle = 'rgba(255,196,0,.9)'; ctx.fillRect(x0 - 1, 0, 2, h); ctx.fillRect(x1 - 1, 0, 2, h);
      }

      // beat grid
      const bl = d.beatLen, fb = tr.firstBeat;
      const i0 = Math.ceil((t0 - fb) / bl), i1 = Math.floor((t1 - fb) / bl);
      const curBeat = d.beatIndex(pos);
      ctx.font = '600 10px ui-monospace, monospace'; ctx.textAlign = 'left';
      for (let i = i0; i <= i1; i++) {
        if (i < 0) continue;
        const x = cx + ((fb + i * bl - pos) / rate) * pxSec, bar = i % 4 === 0;
        const hit = i === curBeat && d.playing ? 1 - phase : 0;
        ctx.fillStyle = bar ? `rgba(255,255,255,${0.55 + hit * 0.4})` : `rgba(255,255,255,${0.16 + hit * 0.5})`;
        ctx.fillRect(Math.round(x) - (bar ? 1 : 0), bar ? 0 : h * 0.62, bar ? 2 : 1, bar ? h : h * 0.38);
        if (bar) { ctx.fillStyle = 'rgba(255,255,255,.7)'; ctx.fillText(String(i / 4 + 1), x + 4, 11); }
      }

      // sections, cue + hot cue markers
      if (tr.sections) for (const s of tr.sections) {
        if (s.start < t0 || s.start > t1) continue;
        const x = cx + ((s.start - pos) / rate) * pxSec, drop = s.name === 'DROP';
        ctx.fillStyle = drop ? 'rgba(255,60,120,.95)' : 'rgba(255,255,255,.55)';
        ctx.fillRect(x - 1, 0, 2, h);
        ctx.font = '800 11px system-ui'; ctx.fillText(s.name, x + 5, h - 6);
      }
      const marker = (t, color, label) => {
        if (t < t0 || t > t1) return;
        const x = cx + ((t - pos) / rate) * pxSec;
        ctx.fillStyle = color; ctx.fillRect(x - 1, 0, 2, h);
        ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x + 16, 0); ctx.lineTo(x + 16, 14); ctx.lineTo(x, 14); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#000'; ctx.font = '800 10px system-ui'; ctx.textAlign = 'center'; ctx.fillText(label, x + 8, 11); ctx.textAlign = 'left';
      };
      marker(d.cue, '#ff8a3d', 'C');
      d.hotcues.forEach((hc, i) => { if (hc) marker(hc.time, HOT_COL[i], 'ABCD'[i]); });

      // playhead
      ctx.fillStyle = `rgba(255,255,255,${0.12 + punch * 0.2})`; ctx.fillRect(cx - 5, 0, 10, h);
      ctx.fillStyle = '#fff'; ctx.fillRect(cx - 1, 0, 2, h);

      // phrase countdown
      const ns = nextSection(d, pos);
      if (ns) {
        const beats = (ns.start - pos) / bl, bars = beats / 4;
        ctx.textAlign = 'right'; ctx.font = '700 12px ui-monospace, monospace';
        ctx.fillStyle = ns.name === 'DROP' && bars < 4 ? '#ff5a8a' : 'rgba(255,255,255,.6)';
        ctx.fillText(`${ns.name} in ${bars.toFixed(1)} bars`, w - 10, 14);
      }
    }
  }

  class OverView {
    constructor(canvas, deck) {
      this.canvas = canvas; this.deck = deck; this.col = DECK_COL[deck.idx]; this.cache = null; this.cacheKey = '';
      let down = false;
      const seek = (e) => {
        const d = this.deck; if (!d.track) return;
        const r = canvas.getBoundingClientRect();
        d.seek(Math.min(0.999, Math.max(0, (e.clientX - r.left) / r.width)) * d.track.duration);
        d.emit('seek');
      };
      canvas.addEventListener('pointerdown', (e) => { down = true; canvas.setPointerCapture(e.pointerId); seek(e); });
      canvas.addEventListener('pointermove', (e) => { if (down) seek(e); });
      canvas.addEventListener('pointerup', () => { down = false; });
    }
    build(w, h) {
      const tr = this.deck.track, an = tr.an, c = document.createElement('canvas');
      c.width = w; c.height = h; const x = c.getContext('2d'), mid = h / 2;
      const bands = [['rgba(36,98,255,.95)', an.low, 1], ['rgba(255,150,40,.92)', an.mid, 0.8], ['rgba(255,255,255,.85)', an.high, 0.5]];
      for (const [color, arr, k] of bands) {
        x.fillStyle = color;
        for (let px = 0; px < w; px++) {
          const a = Math.floor((px / w) * an.n), b = Math.max(a + 1, Math.floor(((px + 1) / w) * an.n));
          let m = 0; for (let i = a; i < b; i++) { const v = arr[i] * an.peak[i]; if (v > m) m = v; }
          const bh = Math.max(0.5, m * (mid - 2) * k); x.fillRect(px, mid - bh, 1, bh * 2);
        }
      }
      return c;
    }
    draw() {
      const { ctx, w, h } = fit(this.canvas);
      const d = this.deck, tr = d.track;
      ctx.clearRect(0, 0, w, h); ctx.fillStyle = 'rgba(5,6,14,.85)'; ctx.fillRect(0, 0, w, h);
      if (!tr || !tr.an) return;
      const key = tr.id + w + 'x' + h;
      if (this.cacheKey !== key) { this.cache = this.build(w, h); this.cacheKey = key; }
      ctx.drawImage(this.cache, 0, 0);
      const pos = d.getPos(), px = (pos / tr.duration) * w;
      ctx.fillStyle = 'rgba(0,0,0,.45)'; ctx.fillRect(0, 0, px, h);
      if (tr.sections) for (const s of tr.sections) {
        const x = (s.start / tr.duration) * w;
        ctx.fillStyle = s.name === 'DROP' ? 'rgba(255,60,120,.95)' : 'rgba(255,255,255,.4)'; ctx.fillRect(x, 0, 1, h);
        ctx.font = '700 8px system-ui'; ctx.fillStyle = s.name === 'DROP' ? '#ff7aa0' : 'rgba(255,255,255,.55)'; ctx.fillText(s.name, x + 2, 8);
      }
      if (d.loop) { ctx.fillStyle = 'rgba(255,196,0,.35)'; ctx.fillRect((d.loop.start / tr.duration) * w, 0, Math.max(2, ((d.loop.end - d.loop.start) / tr.duration) * w), h); }
      d.hotcues.forEach((hc, i) => { if (hc) { ctx.fillStyle = HOT_COL[i]; ctx.fillRect((hc.time / tr.duration) * w - 1, h - 8, 3, 8); } });
      ctx.fillStyle = this.col; ctx.fillRect(px - 1, 0, 2, h);
    }
  }

  g.Waveform = { RollView, OverView, DECK_COL, HOT_COL };
})(window);
