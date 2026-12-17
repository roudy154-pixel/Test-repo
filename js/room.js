/* BEATFORGE — the room.
 * A procedural view from the back of the crowd towards the stage: venue backdrop, light beams, the DJ,
 * and a few hundred silhouettes that bounce on the beat, throw their hands up, hold up phones in the
 * breakdown, jump on drops and wander in / out with the crowd energy. No assets: everything is drawn.
 * Four venues ("styles"): CLUB, WAREHOUSE, FESTIVAL, ROOFTOP. */
(function (g) {
  'use strict';
  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  function rng(seed) { let a = seed | 0; return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

  // Each venue: sky/wall gradient, tint of the crowd, fixture count, max crowd density and a backdrop painter.
  const VENUES = {
    club: { name: 'NEON CLUB', hue: 0, sky: ['#05040f', '#120a2c', '#2a0f46'], haze: 0.5, density: 1, beams: 8, rows: 7, floor: '#08060f' },
    warehouse: { name: 'WAREHOUSE', hue: 140, sky: ['#07090c', '#10161b', '#1b2228'], haze: 0.8, density: 0.92, beams: 5, rows: 7, floor: '#06080a' },
    festival: { name: 'FESTIVAL', hue: -20, sky: ['#02030a', '#070a24', '#1a1450'], haze: 0.35, density: 1.25, beams: 12, rows: 8, floor: '#04040b' },
    rooftop: { name: 'ROOFTOP', hue: 60, sky: ['#1b1048', '#7a2a6e', '#ff9a5a'], haze: 0.25, density: 0.62, beams: 3, rows: 5, floor: '#0c0a14' },
    beach: { name: 'BEACH SUNSET', glow: 0.3, hue: 150, sky: ['#241552', '#d4507c', '#ffc27a'], haze: 0.2, density: 0.7, beams: 2, rows: 6, floor: '#1a120f' },
    forest: { name: 'FOREST RAVE', hue: -125, sky: ['#02060a', '#07161c', '#0e3030'], haze: 0.9, density: 0.85, beams: 5, rows: 6, floor: '#040806' },
    arena: { name: 'ARENA', hue: -40, sky: ['#05060c', '#0b1022', '#18264a'], haze: 0.45, density: 1.45, beams: 14, rows: 9, floor: '#05070e' },
    space: { name: 'ORBITAL', hue: 70, sky: ['#000004', '#0a0630', '#26126e'], haze: 0.3, density: 0.9, beams: 7, rows: 7, floor: '#05050f' },
  };
  const ORDER = Object.keys(VENUES);

  class Room {
    constructor() {
      this.id = 'club'; this.v = VENUES.club; this.t = 0;
      this.people = []; this.key = ''; this.crowd = 0.15; // 0..1 how full the room is
      this.cheerA = 0; this.jumpA = 0; this.waveT = -1; this.pyro = 0; this.kick = 0; this.hue = 200; this.lastW = 0;
      this.stars = Array.from({ length: 90 }, (_, i) => { const r = rng(i * 7 + 3); return { x: r(), y: r() * 0.45, s: 0.5 + r() * 1.3, p: r() * TAU }; });
      this.pines = (() => { const r = rng(5), a = []; for (let i = 0; i < 46; i++) a.push({ x: r() * 1.1 - 0.05, h: 0.25 + r() * 0.45, w: 0.03 + r() * 0.03, far: i % 2 }); return a; })();
      this.flies = Array.from({ length: 60 }, (_, i) => { const r = rng(i * 13 + 1); return { x: r(), y: 0.25 + r() * 0.7, p: r() * TAU, sp: 0.3 + r() }; });
      this.seats = (() => { const r = rng(21), a = []; for (let i = 0; i < 520; i++) a.push({ x: r(), y: r(), on: r() }); return a; })();
      this.skyline = (() => { const r = rng(99), a = []; let x = 0; while (x < 1.05) { const w = 0.02 + r() * 0.045; a.push({ x, w, h: 0.05 + r() * 0.17, win: r() }); x += w; } return a; })();
    }
    setVenue(id) { if (!VENUES[id]) return; this.id = id; this.v = VENUES[id]; this.key = ''; }
    next(dir) { this.setVenue(ORDER[(ORDER.indexOf(this.id) + (dir || 1) + ORDER.length) % ORDER.length]); return this.v.name; }
    cheer(a) { this.cheerA = Math.min(1.2, this.cheerA + (a || 0.5)); if ((a || 0.5) >= 0.5) this.waveT = 0; }
    drop() { this.jumpA = 1; this.cheerA = 1.2; this.pyro = 1; this.waveT = 0; }

    // ---- build the crowd for a given drawing size (rows get bigger and sparser towards the viewer)
    build(w, h) {
      const rows = this.v.rows, r = rng(1234 + ORDER.indexOf(this.id) * 17), list = [];
      for (let k = 0; k < rows; k++) {
        const f = k / (rows - 1), sc = lerp(0.42, 1.0, Math.pow(f, 1.25));
        const gap = 26 * sc * (h / 200); // centre-to-centre spacing in px
        const n = Math.ceil(w / gap) + 2;
        for (let i = 0; i < n; i++) {
          const x = (i + 0.5 + (r() - 0.5) * 0.6) / n;
          list.push({ row: k, f, sc: sc * (0.9 + r() * 0.22), x, jy: (r() - 0.5) * 0.35, ph: r() * TAU, look: Math.floor(r() * 6), eager: r(), hs: r() < 0.3, phone: r() < 0.55,
            rank: clamp(Math.abs(x - 0.5) * 1.35 + r() * 0.45, 0, 1.2), a: 0, bob: 0.6 + r() * 0.7 });
        }
      }
      this.people = list; this.key = `${this.id}:${w}x${h}`;
    }

    update(dt, s) {
      this.t += dt; this.kick = s.kick; this.hue = s.hue;
      this.cheerA *= Math.exp(-dt * 0.9); this.jumpA *= Math.exp(-dt * 1.6); this.pyro *= Math.exp(-dt * 1.8);
      if (this.waveT >= 0) { this.waveT += dt; if (this.waveT > 2.2) this.waveT = -1; }
      // the room fills with the crowd energy (and thins out when nobody is playing)
      const target = clamp(0.1 + (s.energy / 100) * 0.9, 0, 1) * (s.playing ? 1 : 0.55);
      this.crowd += (target - this.crowd) * Math.min(1, dt * 0.6);
    }

    draw(x, w, h, s) {
      if (!w || !h) return;
      if (this.key !== `${this.id}:${w}x${h}`) this.build(w, h);
      const v = this.v, u = h / 200, hz = h * 0.47; // horizon / stage floor line
      x.save();
      x.globalCompositeOperation = 'source-over';
      // sky / wall
      const sg = x.createLinearGradient(0, 0, 0, hz + 10);
      sg.addColorStop(0, v.sky[0]); sg.addColorStop(0.6, v.sky[1]); sg.addColorStop(1, v.sky[2]);
      x.fillStyle = sg; x.fillRect(0, 0, w, h);
      this['back_' + this.id](x, w, h, hz, u, s);
      // stage floor + DJ
      x.fillStyle = v.floor; x.fillRect(0, hz, w, h - hz);
      const bass = s.bass || 0, glow = x.createRadialGradient(w / 2, hz, 0, w / 2, hz, w * 0.5);
      glow.addColorStop(0, `hsla(${this.hue + v.hue},90%,60%,${(0.25 + 0.5 * bass + 0.3 * this.kick) * (v.glow || 1)})`); glow.addColorStop(1, 'rgba(0,0,0,0)');
      x.fillStyle = glow; x.fillRect(0, 0, w, h);
      this.drawDJ(x, w, hz, u);
      this.drawBeams(x, w, h, hz, u, s);
      // haze between the stage and the crowd
      const hg = x.createLinearGradient(0, hz - 14 * u, 0, hz + 60 * u);
      hg.addColorStop(0, 'rgba(0,0,0,0)'); hg.addColorStop(0.45, `hsla(${this.hue + v.hue},60%,45%,${0.18 * v.haze + 0.12 * s.intensity})`); hg.addColorStop(1, 'rgba(0,0,0,0)');
      x.fillStyle = hg; x.fillRect(0, hz - 14 * u, w, 74 * u);
      this.drawCrowd(x, w, h, hz, u, s);
      x.restore();
    }

    // ---------------------------------------------------------------- venue backdrops
    back_club(x, w, h, hz, u, s) { // LED wall + truss + speaker stacks
      const cols = 28, rows = 6, sw = w * 0.5, cw = sw / cols, ch = (hz * 0.52) / rows, x0 = (w - sw) / 2, y0 = hz * 0.12;
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
        const k = (c / cols) * 0.8 + r * 0.05, idx = 1 + Math.floor(Math.abs(c - cols / 2) / (cols / 2) * 40), vv = (s.spectrum[idx] || 0) / 255;
        const on = clamp(vv * 1.4 - r * 0.06 + 0.15 * Math.sin(this.t * 2 + c * 0.5 + r), 0, 1);
        x.fillStyle = `hsla(${(this.hue + k * 90) % 360},95%,${35 + on * 35}%,${0.12 + on * 0.75})`;
        x.fillRect(x0 + c * cw + 1, y0 + r * ch + 1, cw - 2, ch - 2);
      }
      this.truss(x, w, hz * 0.07, u); this.stack(x, w * 0.1, hz, u, 1); this.stack(x, w * 0.9, hz, u, 1);
    }
    back_warehouse(x, w, h, hz, u, s) { // concrete pillars, pipes, hanging lamps, strobe bank
      x.fillStyle = 'rgba(255,255,255,.035)';
      for (let i = 0; i < 9; i++) x.fillRect(w * (0.06 + i * 0.11), 0, 7 * u, hz);
      x.fillStyle = 'rgba(0,0,0,.45)'; x.fillRect(0, hz * 0.08, w, 4 * u); x.fillRect(0, hz * 0.14, w, 2.5 * u);
      for (let i = 0; i < 6; i++) { // hanging industrial lamps
        const lx = w * (0.12 + i * 0.152), ly = hz * 0.34, pul = 0.5 + 0.5 * Math.sin(this.t * 1.3 + i);
        x.strokeStyle = 'rgba(0,0,0,.6)'; x.lineWidth = 1.2 * u; x.beginPath(); x.moveTo(lx, hz * 0.14); x.lineTo(lx, ly); x.stroke();
        x.fillStyle = `rgba(255,${170 + 50 * pul | 0},90,${0.55 + 0.3 * pul})`; x.beginPath(); x.arc(lx, ly + 3 * u, 3.2 * u, 0, TAU); x.fill();
        const cone = x.createLinearGradient(0, ly, 0, hz); cone.addColorStop(0, 'rgba(255,190,110,.20)'); cone.addColorStop(1, 'rgba(255,190,110,0)');
        x.fillStyle = cone; x.beginPath(); x.moveTo(lx - 2 * u, ly); x.lineTo(lx + 2 * u, ly); x.lineTo(lx + 22 * u, hz); x.lineTo(lx - 22 * u, hz); x.fill();
      }
      const strobe = this.kick > 0.8 && s.energy > 70 ? 0.9 : 0.12; // central strobe bank
      x.fillStyle = `rgba(255,255,255,${strobe})`; x.fillRect(w * 0.4, hz * 0.2, w * 0.2, 6 * u);
    }
    back_festival(x, w, h, hz, u, s) { // night sky, giant LED screen with spectrum, towers, pyro
      for (const st of this.stars) { x.globalAlpha = 0.35 + 0.5 * Math.sin(this.t * 2 + st.p) ** 2; x.fillStyle = '#fff'; x.fillRect(st.x * w, st.y * hz, st.s * u * 0.7, st.s * u * 0.7); }
      x.globalAlpha = 1;
      const sw = w * 0.42, sh = hz * 0.5, sx = (w - sw) / 2, sy = hz * 0.16;
      x.fillStyle = '#05050f'; x.fillRect(sx - 3 * u, sy - 3 * u, sw + 6 * u, sh + 6 * u);
      const N = 48, bw = sw / N;
      for (let i = 0; i < N; i++) {
        const vv = (s.spectrum[1 + Math.floor(Math.pow(i / N, 1.5) * 90)] || 0) / 255, bh = Math.pow(vv, 1.3) * sh * 0.95;
        x.fillStyle = `hsl(${(this.hue + i * 3.5) % 360},95%,${45 + vv * 20}%)`; x.fillRect(sx + i * bw + 1, sy + sh - bh, bw - 2, bh);
      }
      x.fillStyle = 'rgba(255,255,255,.06)'; x.fillRect(sx, sy, sw, sh * 0.08);
      this.stack(x, w * 0.12, hz, u, 1.6); this.stack(x, w * 0.88, hz, u, 1.6);
      // pyro flames on drops
      if (this.pyro > 0.05) for (const px of [0.3, 0.7]) {
        const fh = this.pyro * hz * 0.5, gr = x.createLinearGradient(0, hz, 0, hz - fh);
        gr.addColorStop(0, 'rgba(255,230,140,.95)'); gr.addColorStop(0.5, 'rgba(255,120,30,.7)'); gr.addColorStop(1, 'rgba(255,60,0,0)');
        x.fillStyle = gr; x.beginPath(); x.moveTo(w * px - 5 * u, hz); x.quadraticCurveTo(w * px - 9 * u, hz - fh * 0.6, w * px, hz - fh); x.quadraticCurveTo(w * px + 9 * u, hz - fh * 0.6, w * px + 5 * u, hz); x.fill();
      }
      this.truss(x, w, hz * 0.09, u);
    }
    back_rooftop(x, w, h, hz, u, s) { // dusk skyline, moon, string lights
      x.fillStyle = 'rgba(255,240,220,.85)'; x.beginPath(); x.arc(w * 0.8, hz * 0.28, 9 * u, 0, TAU); x.fill();
      for (const b of this.skyline) {
        const bx = b.x * w, bw = b.w * w, bh = b.h * hz * 1.6;
        x.fillStyle = '#0b0716'; x.fillRect(bx, hz - bh, bw + 1, bh);
        x.fillStyle = 'rgba(255,200,120,.75)';
        for (let wy = 0; wy < bh - 6 * u; wy += 5 * u) for (let wx = 2 * u; wx < bw - 2 * u; wx += 4 * u) if (((wx * 7 + wy * 13 + b.win * 97) | 0) % 5 < 2) x.fillRect(bx + wx, hz - bh + 4 * u + wy, 1.6 * u, 2 * u);
      }
      x.strokeStyle = 'rgba(0,0,0,.5)'; x.lineWidth = 1 * u; x.beginPath(); x.moveTo(0, hz * 0.2); x.quadraticCurveTo(w * 0.5, hz * 0.5, w, hz * 0.2); x.stroke();
      for (let i = 0; i <= 28; i++) { // string-light bulbs along the sag
        const t = i / 28, bx = t * w, by = hz * 0.2 + (hz * 0.3) * 4 * t * (1 - t) * 0.5 * 1.0;
        x.fillStyle = `rgba(255,${200 + 30 * Math.sin(this.t * 3 + i) | 0},120,.9)`; x.beginPath(); x.arc(bx, by, 1.6 * u, 0, TAU); x.fill();
      }
      x.fillStyle = 'rgba(0,0,0,.55)'; x.fillRect(w * 0.34, hz * 0.42, w * 0.32, 3 * u); // canopy over the booth
    }

    back_beach(x, w, h, hz, u, s) { // setting sun on the sea, palms, tiki torches
      const sea = hz * 0.72, sx = w * 0.5, sun = x.createRadialGradient(sx, sea, 0, sx, sea, hz * 0.55);
      sun.addColorStop(0, 'rgba(255,240,190,.95)'); sun.addColorStop(0.18, 'rgba(255,170,90,.55)'); sun.addColorStop(1, 'rgba(255,90,120,0)');
      x.fillStyle = sun; x.fillRect(0, 0, w, hz);
      x.fillStyle = '#ffe9b0'; x.beginPath(); x.arc(sx, sea, 11 * u, Math.PI, TAU); x.fill();
      const sg = x.createLinearGradient(0, sea, 0, hz); sg.addColorStop(0, '#6a2a5e'); sg.addColorStop(1, '#1d1236'); x.fillStyle = sg; x.fillRect(0, sea, w, hz - sea);
      for (let i = 0; i < 14; i++) { // glitter path on the water
        const gy = sea + ((i + 1) / 15) * (hz - sea), gw = (6 + i * 2.2) * u * (0.6 + 0.4 * Math.sin(this.t * 2 + i * 2));
        x.fillStyle = `rgba(255,214,150,${0.55 - i * 0.03})`; x.fillRect(sx - gw / 2, gy, gw, 0.9 * u);
      }
      for (const side of [-1, 1]) { // palm trees
        const px = sx + side * w * 0.38, top = hz * 0.22; x.strokeStyle = '#0c0614'; x.lineCap = 'round';
        x.lineWidth = 2.4 * u; x.beginPath(); x.moveTo(px, hz); x.quadraticCurveTo(px + side * 8 * u, hz * 0.6, px - side * 3 * u, top); x.stroke();
        x.lineWidth = 1.2 * u;
        for (let k = 0; k < 7; k++) { const a = -Math.PI / 2 + (k - 3) * 0.55 + Math.sin(this.t * 1.2 + k) * 0.05; x.beginPath(); x.moveTo(px - side * 3 * u, top); x.quadraticCurveTo(px - side * 3 * u + Math.cos(a) * 12 * u, top + Math.sin(a) * 9 * u, px - side * 3 * u + Math.cos(a) * 21 * u, top + Math.sin(a) * 9 * u + 11 * u); x.stroke(); }
      }
      for (const tx of [0.2, 0.8]) { // tiki torches
        x.fillStyle = '#120a0a'; x.fillRect(w * tx - 0.7 * u, hz * 0.62, 1.4 * u, hz * 0.38);
        const fl = 1 + 0.25 * Math.sin(this.t * 11 + tx * 9); x.fillStyle = 'rgba(255,170,60,.95)'; x.beginPath(); x.ellipse(w * tx, hz * 0.6, 1.6 * u, 3.2 * u * fl, 0, 0, TAU); x.fill();
      }
    }
    back_forest(x, w, h, hz, u, s) { // moon, layered pines, fireflies, hanging lanterns
      x.fillStyle = 'rgba(210,240,230,.8)'; x.beginPath(); x.arc(w * 0.18, hz * 0.22, 7 * u, 0, TAU); x.fill();
      for (const layer of [1, 0]) for (const p of this.pines) {
        if (p.far !== layer) continue;
        const bx = p.x * w, bw = p.w * w * (layer ? 0.8 : 1.3), bh = p.h * hz * (layer ? 0.8 : 1.15);
        x.fillStyle = layer ? '#07151a' : '#020807'; x.beginPath(); x.moveTo(bx - bw, hz); x.lineTo(bx, hz - bh); x.lineTo(bx + bw, hz); x.fill();
        x.beginPath(); x.moveTo(bx - bw * 0.75, hz - bh * 0.35); x.lineTo(bx, hz - bh * 1.02); x.lineTo(bx + bw * 0.75, hz - bh * 0.35); x.fill();
      }
      x.globalCompositeOperation = 'lighter';
      for (const f of this.flies) { // fireflies
        const fx = (f.x + Math.sin(this.t * 0.25 * f.sp + f.p) * 0.03) * w, fy = f.y * hz + Math.sin(this.t * 0.6 * f.sp + f.p) * 3 * u, a = 0.25 + 0.75 * Math.max(0, Math.sin(this.t * 1.6 * f.sp + f.p * 3));
        x.fillStyle = `rgba(190,255,120,${a * 0.9})`; x.fillRect(fx, fy, 1.5 * u, 1.5 * u);
        const gr = x.createRadialGradient(fx, fy, 0, fx, fy, 5 * u); gr.addColorStop(0, `rgba(160,255,90,${a * 0.28})`); gr.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = gr; x.fillRect(fx - 5 * u, fy - 5 * u, 10 * u, 10 * u);
      }
      for (let i = 0; i < 9; i++) { // lanterns on a wire
        const t = i / 8, lx = w * (0.1 + 0.8 * t), ly = hz * (0.3 + 0.12 * Math.sin(t * Math.PI)), pul = 0.6 + 0.4 * Math.sin(this.t * 2 + i * 1.7);
        const gr = x.createRadialGradient(lx, ly, 0, lx, ly, 8 * u); gr.addColorStop(0, `hsla(${(this.hue + i * 30) % 360},100%,70%,${0.7 * pul})`); gr.addColorStop(1, 'rgba(0,0,0,0)');
        x.fillStyle = gr; x.fillRect(lx - 8 * u, ly - 8 * u, 16 * u, 16 * u);
      }
      x.globalCompositeOperation = 'source-over';
    }
    back_arena(x, w, h, hz, u, s) { // stands full of phone lights, a huge cube screen, spot towers
      for (let tier = 0; tier < 3; tier++) { // seating tiers
        const ty = hz * (0.2 + tier * 0.22), th = hz * 0.17;
        x.fillStyle = `rgba(8,10,20,${0.9 - tier * 0.1})`; x.fillRect(0, ty, w, th);
        x.fillStyle = 'rgba(255,255,255,.04)'; x.fillRect(0, ty, w, 0.9 * u);
      }
      x.globalCompositeOperation = 'lighter';
      for (let i = 0; i < this.seats.length; i++) {
        const q = this.seats[i], tier = Math.floor(q.y * 3), ty = hz * (0.2 + tier * 0.22), fl = Math.max(0, Math.sin(this.t * (1 + q.on) + q.on * 40));
        if (q.on < 0.35) continue; x.fillStyle = `rgba(${q.on > 0.8 ? '255,220,150' : '170,205,255'},${0.18 + 0.6 * fl})`; x.fillRect(q.x * w, ty + ((q.y * 3) % 1) * hz * 0.16, 1.4 * u, 1.4 * u);
      }
      x.globalCompositeOperation = 'source-over';
      const cw = w * 0.2, cx = w / 2 - cw / 2, cy = hz * 0.12, N = 20, bw = cw / N; // the cube screen
      x.fillStyle = '#04040a'; x.fillRect(cx - 2 * u, cy - 2 * u, cw + 4 * u, hz * 0.4 + 4 * u);
      for (let i = 0; i < N; i++) { const vv = (s.spectrum[1 + Math.floor(Math.pow(i / N, 1.5) * 90)] || 0) / 255, bh = Math.pow(vv, 1.2) * hz * 0.38; x.fillStyle = `hsl(${(this.hue + i * 6) % 360},95%,${48 + vv * 20}%)`; x.fillRect(cx + i * bw + 1, cy + hz * 0.4 - bh, bw - 2, bh); }
      x.fillStyle = 'rgba(255,255,255,.07)'; x.fillRect(cx, cy, cw, hz * 0.05);
      this.stack(x, w * 0.2, hz, u, 1.3); this.stack(x, w * 0.8, hz, u, 1.3); this.truss(x, w, hz * 0.06, u);
    }
    back_space(x, w, h, hz, u, s) { // orbital deck: stars, a ringed planet, nebula, window frames
      const nb = x.createRadialGradient(w * 0.72, hz * 0.35, 0, w * 0.72, hz * 0.35, w * 0.35); nb.addColorStop(0, 'rgba(255,60,200,.22)'); nb.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = nb; x.fillRect(0, 0, w, hz);
      for (const st of this.stars) { x.globalAlpha = 0.3 + 0.7 * Math.sin(this.t * 1.5 + st.p) ** 2; x.fillStyle = '#fff'; x.fillRect(st.x * w, st.y * hz * 1.6, st.s * u * 0.8, st.s * u * 0.8); }
      x.globalAlpha = 1;
      const px = w * 0.24, py = hz * 0.42, pr = 16 * u, pg = x.createRadialGradient(px - pr * 0.4, py - pr * 0.4, pr * 0.1, px, py, pr);
      pg.addColorStop(0, '#ffcf8a'); pg.addColorStop(0.6, '#c2586a'); pg.addColorStop(1, '#2a1048'); x.fillStyle = pg; x.beginPath(); x.arc(px, py, pr, 0, TAU); x.fill();
      x.strokeStyle = 'rgba(255,220,180,.55)'; x.lineWidth = 1.6 * u; x.beginPath(); x.ellipse(px, py, pr * 1.9, pr * 0.42, -0.35, Math.PI * 1.02, Math.PI * 1.98); x.stroke();
      const sh = (this.t * 0.35) % 6; if (sh < 1) { x.strokeStyle = `rgba(255,255,255,${1 - sh})`; x.lineWidth = u; x.beginPath(); x.moveTo(w * (0.9 - sh * 0.4), hz * (0.1 + sh * 0.3)); x.lineTo(w * (0.9 - sh * 0.4) + 14 * u, hz * (0.1 + sh * 0.3) - 5 * u); x.stroke(); } // shooting star
      x.fillStyle = '#05050f'; // window frame: pillars and a curved ceiling beam
      for (const fx of [0.04, 0.3, 0.7, 0.96]) x.fillRect(w * fx - 2.5 * u, 0, 5 * u, hz);
      x.fillRect(0, 0, w, hz * 0.05);
      x.strokeStyle = `hsla(${this.hue + 70},95%,65%,${0.35 + 0.4 * this.kick})`; x.lineWidth = 0.9 * u; x.beginPath(); x.moveTo(0, hz * 0.05); x.lineTo(w, hz * 0.05); x.stroke();
    }

    truss(x, w, y, u) {
      x.fillStyle = 'rgba(12,12,22,.95)'; x.fillRect(0, y, w, 3.4 * u);
      x.strokeStyle = 'rgba(120,130,160,.35)'; x.lineWidth = 0.7 * u; x.beginPath();
      for (let i = 0; i < w; i += 7 * u) { x.moveTo(i, y); x.lineTo(i + 3.5 * u, y + 3.4 * u); x.lineTo(i + 7 * u, y); }
      x.stroke();
    }
    stack(x, cx, hz, u, k) { // speaker tower
      const bw = 14 * u * k, bh = hz * 0.62;
      x.fillStyle = '#0a0a12'; x.fillRect(cx - bw / 2, hz - bh, bw, bh);
      x.fillStyle = 'rgba(255,255,255,.07)';
      for (let i = 0; i < 4; i++) { x.beginPath(); x.arc(cx, hz - bh + (i + 0.6) * bh / 4.3, 3.4 * u * k, 0, TAU); x.fill(); }
    }
    drawDJ(x, w, hz, u) {
      const cx = w / 2, bob = Math.sin(this.t * 6) * 0.6 * this.kick * u;
      x.fillStyle = '#05050a'; // booth
      x.fillRect(cx - 24 * u, hz - 9 * u, 48 * u, 9 * u);
      x.fillStyle = `hsla(${this.hue},95%,65%,${0.5 + 0.4 * this.kick})`; x.fillRect(cx - 24 * u, hz - 9.4 * u, 48 * u, 0.9 * u);
      x.fillStyle = '#05050a'; // DJ: body, head, headphones, arms on the decks
      x.beginPath(); x.moveTo(cx - 5 * u, hz - 9 * u); x.lineTo(cx - 4.2 * u, hz - 20 * u + bob); x.lineTo(cx + 4.2 * u, hz - 20 * u + bob); x.lineTo(cx + 5 * u, hz - 9 * u); x.fill();
      x.beginPath(); x.arc(cx, hz - 23.5 * u + bob, 3.1 * u, 0, TAU); x.fill();
      x.strokeStyle = '#05050a'; x.lineWidth = 1.1 * u; x.beginPath(); x.arc(cx, hz - 23.6 * u + bob, 3.8 * u, Math.PI, TAU); x.stroke();
      x.lineWidth = 2.1 * u; x.lineCap = 'round'; x.beginPath(); x.moveTo(cx - 4 * u, hz - 18 * u + bob); x.lineTo(cx - 9 * u, hz - 10 * u); x.moveTo(cx + 4 * u, hz - 18 * u + bob); x.lineTo(cx + 9 * u, hz - 10 * u); x.stroke();
    }
    drawBeams(x, w, h, hz, u, s) {
      const n = this.v.beams, power = 0.12 + 0.55 * s.intensity + 0.3 * this.kick + 0.4 * this.jumpA;
      x.globalCompositeOperation = 'lighter';
      for (let i = 0; i < n; i++) {
        const f = (i + 0.5) / n, ox = w * (0.12 + 0.76 * f), oy = hz * 0.1;
        const sw = Math.sin(this.t * (0.6 + i * 0.11) + i * 1.9) * 0.55 + (this.jumpA ? Math.sin(this.t * 7 + i) * this.jumpA * 0.5 : 0);
        const tx = ox + Math.sin(sw) * h * 0.9 + (w * 0.5 - ox) * 0.25, ty = h * 0.95, spread = (4 + 3 * this.kick) * u;
        const hue = (this.hue + this.v.hue + (i % 2 ? 80 : 0) + i * 9) % 360, gr = x.createLinearGradient(ox, oy, tx, ty);
        gr.addColorStop(0, `hsla(${hue},100%,72%,${0.6 * power})`); gr.addColorStop(1, `hsla(${hue},100%,55%,0)`);
        x.fillStyle = gr; x.beginPath(); x.moveTo(ox - 0.6 * u, oy); x.lineTo(ox + 0.6 * u, oy); x.lineTo(tx + spread * 4, ty); x.lineTo(tx - spread * 4, ty); x.fill();
        x.fillStyle = `hsla(${hue},100%,85%,${0.5 + 0.4 * this.kick})`; x.beginPath(); x.arc(ox, oy, 1.4 * u, 0, TAU); x.fill();
      }
      x.globalCompositeOperation = 'source-over';
    }

    // ---------------------------------------------------------------- the crowd
    drawCrowd(x, w, h, hz, u, s) {
      const v = this.v, rows = v.rows, energy = s.energy / 100, lvl = energy + this.cheerA * 0.5 + this.jumpA * 0.6;
      const present = this.crowd * v.density, breakdown = s.section === 'BREAK' || s.section === 'INTRO';
      const phones = [];
      const kick = this.kick, y0 = hz + 6 * u, y1 = h + 12 * u;
      let k = 0;
      for (let row = 0; row < rows; row++) {
        const f = row / (rows - 1), baseY = lerp(y0, y1, Math.pow(f, 1.15));
        const body = new Path2D(), arms = new Path2D(), armW = 3.4 * u * lerp(0.42, 1, Math.pow(f, 1.25));
        let any = false;
        while (k < this.people.length && this.people[k].row === row) {
          const p = this.people[k++];
          // walk in / out: smooth presence, people at the edges leave first
          const want = p.rank < present ? 1 : 0; p.a += (want - p.a) * 0.06; if (p.a < 0.08) continue;
          any = true;
          const sc = p.sc * u * (0.55 + 0.45 * p.a);
          let wave = 0; if (this.waveT >= 0) { const d = (this.waveT - f * 0.8) * 3; wave = d > 0 && d < 1.6 ? Math.sin(d / 1.6 * Math.PI) : 0; }
          const jump = (this.jumpA * (0.7 + p.bob * 0.4) + wave * 0.7) * 5 * sc;
          const hop = lvl > 0.25 ? kick * (lvl > 0.55 ? 3.2 : 1.8) * p.bob * sc : 0;
          const sway = Math.sin(this.t * (1.1 + p.bob * 0.4) + p.ph) * (2.2 - energy * 1.2) * sc;
          const cx = p.x * w + sway, by = baseY + p.jy * 10 * sc - hop - jump, sw = 9.2 * sc * (p.look === 4 ? 1.12 : 1);
          // torso + head (seen from behind)
          body.moveTo(cx - sw, by + 60 * sc); body.lineTo(cx - sw, by - 8.5 * sc); body.quadraticCurveTo(cx - sw, by - 12.5 * sc, cx - 3.6 * sc, by - 13.6 * sc);
          body.lineTo(cx + 3.6 * sc, by - 13.6 * sc); body.quadraticCurveTo(cx + sw, by - 12.5 * sc, cx + sw, by - 8.5 * sc); body.lineTo(cx + sw, by + 60 * sc); body.closePath();
          const hy = by - 19.6 * sc, hr = 5.5 * sc; body.moveTo(cx + hr, hy); body.arc(cx, hy, hr, 0, TAU);
          if (p.look === 1) { body.moveTo(cx - 4.8 * sc, hy); body.rect(cx - 4.8 * sc, hy, 9.6 * sc, 9 * sc); }           // long hair
          else if (p.look === 2) { body.moveTo(cx + 7.2 * sc, hy - 3.6 * sc); body.ellipse(cx, hy - 3.6 * sc, 7.2 * sc, 2 * sc, 0, 0, TAU); } // hat / cap brim
          else if (p.look === 3) { body.moveTo(cx + 2.8 * sc, hy - 6.4 * sc); body.arc(cx, hy - 6.4 * sc, 2.8 * sc, 0, TAU); }              // bun
          else if (p.look === 5) { body.moveTo(cx + hr + 1.6 * sc, hy); body.arc(cx, hy, hr + 1.6 * sc, Math.PI, TAU); }                    // big hair
          // arms: hands up when the crowd is lit, one waving arm earlier, phones in the break
          const up = lvl > 0.28 + p.eager * 0.55, one = !up && lvl > 0.14 + p.eager * 0.3;
          if (breakdown && p.phone && p.a > 0.9 && energy > 0.1) {
            const ax = cx + sw + 3 * sc, ay = by - 33 * sc; arms.moveTo(cx + sw - sc, by - 9 * sc); arms.lineTo(ax, ay);
            phones.push(ax, ay - 2.5 * sc, sc);
          } else if (up) {
            const pump = kick * 7 * sc * (0.6 + p.bob * 0.4), wob = Math.sin(this.t * 5 + p.ph) * 2.2 * sc;
            arms.moveTo(cx - sw + sc, by - 9 * sc); arms.lineTo(cx - sw - 5 * sc + wob, by - 36 * sc - pump);
            arms.moveTo(cx + sw - sc, by - 9 * sc); arms.lineTo(cx + sw + 5 * sc - wob, by - 36 * sc - (p.hs ? 0 : pump));
          } else if (one) {
            const wob = Math.sin(this.t * 4.5 + p.ph) * 4 * sc;
            arms.moveTo(cx + sw - sc, by - 9 * sc); arms.lineTo(cx + sw + 6 * sc + wob, by - 31 * sc);
          }
        }
        if (!any) continue;
        // darker (and closer to the viewer) rows; rim light from the stage along the top edges
        const L = lerp(15, 1.5, f), tint = `hsl(${(this.hue + v.hue) % 360},40%,${L}%)`, rim = `hsla(${(this.hue + v.hue + 30) % 360},90%,${58 + 12 * this.kick}%,${lerp(0.5, 0.14, f)})`;
        x.lineCap = 'round'; x.lineWidth = armW;
        x.save(); x.translate(0, -1.6 * u * lerp(0.4, 1, f)); x.fillStyle = rim; x.strokeStyle = rim; x.fill(body); x.stroke(arms); x.restore();
        x.fillStyle = tint; x.strokeStyle = tint; x.fill(body); x.stroke(arms);
      }
      if (phones.length) { // phone screens glow
        x.globalCompositeOperation = 'lighter';
        for (let i = 0; i < phones.length; i += 3) {
          const px = phones[i], py = phones[i + 1], sc = phones[i + 2], fl = 0.7 + 0.3 * Math.sin(this.t * 3 + i);
          x.fillStyle = `rgba(190,225,255,${0.9 * fl})`; x.fillRect(px - 1.5 * sc, py - 2.4 * sc, 3 * sc, 4.8 * sc);
          const gr = x.createRadialGradient(px, py, 0, px, py, 9 * sc); gr.addColorStop(0, `rgba(170,210,255,${0.22 * fl})`); gr.addColorStop(1, 'rgba(0,0,0,0)');
          x.fillStyle = gr; x.fillRect(px - 9 * sc, py - 9 * sc, 18 * sc, 18 * sc);
        }
        x.globalCompositeOperation = 'source-over';
      }
    }
  }

  g.Room = Room; g.Room.VENUES = VENUES; g.Room.ORDER = ORDER;
})(window);
