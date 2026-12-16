/* BEATFORGE — reactive visuals.
 * bg canvas: spectrum bars, radial spectrum ring, hex tunnel, lasers, embers (layers unlock with level).
 * fg canvas: rating popups, shockwaves, particle bursts, confetti, flash and glitch overlays. */
(function (g) {
  'use strict';
  const TAU = Math.PI * 2;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const UNLOCK = { bars: 1, rings: 1, lasers: 2, tunnel: 3, strobe: 4 };

  class Visuals {
    constructor(bg, fg, appEl, room, roomCv) {
      this.bg = bg; this.fg = fg; this.app = appEl; this.room = room || null; this.roomCv = roomCv || null;
      this.rx = roomCv ? roomCv.getContext('2d') : null; this.roomOn = true; this.rw = 0; this.rh = 0;
      this.bx = bg.getContext('2d'); this.fx = fg.getContext('2d');
      this.layers = { bars: true, rings: true, lasers: true, tunnel: true, strobe: true };
      this.safe = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
      this.level = 1; this.particles = []; this.fgp = []; this.shocks = []; this.popups = []; this.confettis = [];
      this.flashA = 0; this.flashC = '#fff'; this.shakeA = 0; this.glitchA = 0; this.t = 0; this.rot = 0;
      this.beatKick = 0; this.barKick = 0; this.dropFan = 0;
      this.resize(); window.addEventListener('resize', () => this.resize());
    }
    resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      this.w = window.innerWidth; this.h = window.innerHeight; this.dpr = dpr;
      for (const c of [this.bg, this.fg]) { c.width = Math.round(this.w * dpr); c.height = Math.round(this.h * dpr); }
      this.bx.setTransform(dpr, 0, 0, dpr, 0, 0); this.fx.setTransform(dpr, 0, 0, dpr, 0, 0);
      this.resizeRoom();
    }
    resizeRoom() {
      const c = this.roomCv; if (!c) return;
      const w = c.clientWidth, h = c.clientHeight; if (!w || !h) return;
      const d = Math.min(window.devicePixelRatio || 1, 1.25);
      this.rw = Math.round(w * d); this.rh = Math.round(h * d);
      if (c.width !== this.rw || c.height !== this.rh) { c.width = this.rw; c.height = this.rh; }
    }
    isOn(name) { return this.layers[name] && this.level >= UNLOCK[name]; }

    // ---------- events from the game / app ----------
    kick(strength) { this.beatKick = Math.max(this.beatKick, strength); }
    bar() { this.barKick = 1; }
    flash(a, color) { this.flashA = Math.max(this.flashA, this.safe ? a * 0.35 : a); this.flashC = color || '#fff'; }
    shake(a) { if (!this.safe) this.shakeA = Math.max(this.shakeA, a); }
    glitch(a) { if (!this.safe) this.glitchA = Math.max(this.glitchA, a); }
    shock(x, y, color, size) { this.shocks.push({ x, y, r: 6, max: size || 220, color: color || '#fff', life: 1 }); }
    burst(x, y, color, n, speed) {
      for (let i = 0; i < n && this.fgp.length < 900; i++) {
        const a = Math.random() * TAU, s = (0.3 + Math.random()) * (speed || 260);
        this.fgp.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 40, life: 0.7 + Math.random() * 0.7, max: 1.4, size: 1.5 + Math.random() * 2.5, color, g: 220, add: true });
      }
    }
    popup(text, color, x, y, size) {
      this.popups.push({ text, color: color || '#fff', x: x ?? this.w / 2, y: y ?? this.h * 0.3, life: 1, size: size || 26, vy: -46 });
    }
    confetti(n) {
      const cols = ['#19d3ff', '#ff3df2', '#ffb703', '#3ddc84', '#ffffff', '#8a6bff'];
      for (let i = 0; i < n && this.confettis.length < 500; i++)
        this.confettis.push({ x: Math.random() * this.w, y: -20 - Math.random() * 200, vx: (Math.random() - 0.5) * 120, vy: 120 + Math.random() * 220, rot: Math.random() * TAU, vr: (Math.random() - 0.5) * 12, w: 5 + Math.random() * 6, h: 3 + Math.random() * 4, color: cols[i % cols.length], life: 4 });
    }
    cheer(a) { if (this.room) this.room.cheer(a); }
    dropBlast() {
      if (this.room) this.room.drop();
      this.flash(0.8, '#ffffff'); this.shake(14); this.confetti(90); this.dropFan = 1;
      this.shock(this.w / 2, this.h / 2, '#ff3d7a', Math.max(this.w, this.h) * 0.7);
      this.shock(this.w / 2, this.h / 2, '#19d3ff', Math.max(this.w, this.h) * 0.5);
      this.burst(this.w / 2, this.h / 2, '#ffd24d', 120, 520);
    }

    // ---------- per-frame ----------
    frame(dt, s) {
      this.t += dt; this.rot += dt * (0.1 + s.intensity * 0.5);
      this.beatKick *= Math.exp(-dt * 7); this.barKick *= Math.exp(-dt * 4); this.dropFan *= Math.exp(-dt * 0.9);
      this.level = s.level;
      const hueNow = lerp(190, 315, s.xf) + (s.hype ? 40 * Math.sin(this.t * 3) : 0);
      this.rs = Object.assign({}, s, { kick: this.beatKick, hue: hueNow });
      this.show = document.body.classList.contains('showtime');
      if (this.room) this.room.update(dt, this.rs);
      this.drawBg(dt, s);
      if (this.room && !this.show && this.rx && this.roomOn) { // the room panel
        if (this.t - (this.rzT || 0) > 0.5) { this.rzT = this.t; this.resizeRoom(); }
        if (this.rw) this.room.draw(this.rx, this.rw, this.rh, this.rs);
      }
      this.drawFg(dt, s);
      // screen shake / glitch on the app container
      if (this.shakeA > 0.05) {
        this.app.style.transform = `translate(${((Math.random() - 0.5) * this.shakeA).toFixed(1)}px,${((Math.random() - 0.5) * this.shakeA).toFixed(1)}px)`;
        this.shakeA *= Math.exp(-dt * 9);
      } else if (this.app.style.transform) { this.app.style.transform = ''; this.shakeA = 0; }
      this.app.classList.toggle('glitch', this.glitchA > 0.1);
      this.glitchA *= Math.exp(-dt * 2.5);
    }

    drawBg(dt, s) {
      const x = this.bx, w = this.w, h = this.h, t = this.t;
      const hue = lerp(190, 315, s.xf) + (s.hype ? 40 * Math.sin(t * 3) : 0);
      const warm = s.energy > 70 ? (s.energy - 70) / 30 : 0;
      x.globalCompositeOperation = 'source-over';
      x.fillStyle = '#05050c'; x.fillRect(0, 0, w, h);
      if (this.room && this.show) this.room.draw(x, w, h, this.rs); // SHOW mode: the whole screen is the room
      const pulse = clamp(s.bass * 0.7 + this.beatKick * 0.6, 0, 1.3);
      if (!this.show) { // in SHOW mode the room itself is the picture; keep the abstract layers out of its way
        const rg = x.createRadialGradient(w / 2, h * 0.55, 0, w / 2, h * 0.55, Math.max(w, h) * 0.7);
        rg.addColorStop(0, `hsla(${hue},90%,${28 + 18 * pulse}%,${0.18 + 0.4 * s.intensity + 0.2 * pulse})`);
        rg.addColorStop(1, 'rgba(0,0,0,0)');
        x.fillStyle = rg; x.fillRect(0, 0, w, h);
      }
      x.globalCompositeOperation = 'lighter';

      if (!this.show) {
        if (this.isOn('tunnel')) this.drawTunnel(x, w, h, hue, s);
        if (this.isOn('rings')) this.drawRing(x, w, h, hue, s);
        if (this.isOn('bars')) this.drawBars(x, w, h, hue, s, warm);
      }
      if (this.isOn('lasers')) this.drawLasers(x, w, h, hue, s);

      // embers + beat sparkles
      if (s.playing && this.particles.length < 700) {
        const rate = 6 + s.intensity * 40 + warm * 60;
        for (let n = rate * dt + (this.beatKick > 0.5 ? 6 : 0); n > 0; n--) {
          if (n < 1 && Math.random() > n) break;
          const fire = warm > 0 && Math.random() < warm;
          this.particles.push({ x: Math.random() * w, y: h + 6, vx: (Math.random() - 0.5) * 40, vy: -(60 + Math.random() * (140 + s.intensity * 220)), life: 1.2 + Math.random() * 1.5, max: 2.7, size: 1 + Math.random() * 2.4, color: fire ? `hsl(${20 + Math.random() * 30},100%,60%)` : `hsl(${hue + Math.random() * 50 - 25},95%,65%)`, g: -20, add: true });
        }
      }
      this.stepParticles(x, dt);
      x.globalCompositeOperation = 'source-over';
    }

    drawBars(x, w, h, hue, s, warm) {
      const N = 72, spec = s.spectrum, bw = w / N;
      for (let i = 0; i < N; i++) {
        const idx = Math.floor(Math.pow(i / N, 1.6) * (spec.length * 0.7)) + 1;
        const v = spec[idx] / 255, bh = Math.pow(v, 1.4) * h * (0.28 + 0.18 * s.intensity);
        const hh = (hue + (i / N) * 70 - warm * 140 + 360) % 360;
        x.fillStyle = `hsla(${hh},95%,${50 + v * 18}%,${0.14 + v * 0.4})`;
        x.fillRect(i * bw + 1, h - bh, bw - 2, bh);
        x.fillStyle = `hsla(${hh},95%,70%,${0.05 + v * 0.18})`; // reflection on top edge
        x.fillRect(i * bw + 1, 0, bw - 2, bh * 0.35);
      }
    }
    drawRing(x, w, h, hue, s) {
      const cx = w / 2, cy = h * 0.55, base = Math.min(w, h) * (0.2 + 0.05 * this.beatKick + 0.04 * s.bass);
      const spec = s.spectrum, N = 128;
      x.lineWidth = 2; x.strokeStyle = `hsla(${hue},95%,65%,${0.22 + 0.4 * s.intensity})`;
      x.beginPath();
      for (let i = 0; i <= N; i++) {
        const k = i % N, idx = 1 + Math.floor(Math.abs(k - N / 2) / (N / 2) * 90);
        const v = spec[idx] / 255, r = base + Math.pow(v, 1.3) * Math.min(w, h) * 0.2, a = (k / N) * TAU + this.rot;
        const px = cx + Math.cos(a) * r, py = cy + Math.sin(a) * r;
        i ? x.lineTo(px, py) : x.moveTo(px, py);
      }
      x.stroke();
      x.strokeStyle = `hsla(${hue + 60},95%,70%,${0.12 + 0.2 * this.beatKick})`;
      x.beginPath(); x.arc(cx, cy, base * (0.82 - 0.06 * this.beatKick), 0, TAU); x.stroke();
    }
    drawTunnel(x, w, h, hue, s) {
      const cx = w / 2, cy = h * 0.55, R = Math.max(w, h) * 0.75, n = 9;
      const speed = 0.08 + s.intensity * 0.22 + this.beatKick * 0.12;
      this.tz = ((this.tz || 0) + speed * 0.016) % 1;
      for (let i = 0; i < n; i++) {
        const z = (i / n + this.tz) % 1, r = Math.pow(z, 2.2) * R + 8;
        x.lineWidth = 1 + z * 5; x.strokeStyle = `hsla(${(hue + i * 14) % 360},90%,60%,${(1 - z) * (0.18 + 0.5 * s.intensity)})`;
        x.beginPath();
        for (let k = 0; k <= 6; k++) { const a = (k / 6) * TAU + this.rot * 0.6 + z; const px = cx + Math.cos(a) * r, py = cy + Math.sin(a) * r; k ? x.lineTo(px, py) : x.moveTo(px, py); }
        x.stroke();
      }
    }
    drawLasers(x, w, h, hue, s) {
      const n = 7, power = 0.1 + 0.5 * s.intensity + 0.5 * this.dropFan + 0.2 * this.beatKick;
      for (let i = 0; i < n; i++) {
        const ox = (i + 0.5) * (w / n), sw = Math.sin(this.t * (0.7 + i * 0.13) + i * 1.7) * 0.7 + (this.dropFan ? Math.sin(this.t * 6 + i) * this.dropFan : 0);
        const ang = Math.PI / 2 + sw, len = h * 1.3;
        const ex = ox + Math.cos(ang) * len, ey = Math.sin(ang) * len;
        const col = i % 2 ? (hue + 90) % 360 : hue;
        const gr = x.createLinearGradient(ox, 0, ex, ey);
        gr.addColorStop(0, `hsla(${col},100%,70%,${0.95 * power})`); gr.addColorStop(1, `hsla(${col},100%,60%,0)`);
        x.strokeStyle = gr; x.lineWidth = 2.5 + this.beatKick * 4 + this.dropFan * 7;
        x.beginPath(); x.moveTo(ox, 0); x.lineTo(ex, ey); x.stroke();
      }
    }

    stepParticles(x, dt, arr) {
      const ps = arr || this.particles;
      for (let i = ps.length - 1; i >= 0; i--) {
        const p = ps[i]; p.life -= dt;
        if (p.life <= 0) { ps[i] = ps[ps.length - 1]; ps.pop(); continue; }
        p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt;
        const a = clamp(p.life / p.max * 1.6, 0, 1);
        x.globalAlpha = a; x.fillStyle = p.color;
        x.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
      }
      x.globalAlpha = 1;
    }

    drawFg(dt, s) {
      const x = this.fx, w = this.w, h = this.h;
      x.clearRect(0, 0, w, h);
      // shockwaves
      x.globalCompositeOperation = 'lighter';
      for (let i = this.shocks.length - 1; i >= 0; i--) {
        const k = this.shocks[i]; k.r += (k.max - k.r) * Math.min(1, dt * 4.5) + dt * 60; k.life -= dt * 1.8;
        if (k.life <= 0) { this.shocks.splice(i, 1); continue; }
        x.globalAlpha = clamp(k.life, 0, 1); x.strokeStyle = k.color; x.lineWidth = 2 + 8 * k.life;
        x.beginPath(); x.arc(k.x, k.y, k.r, 0, TAU); x.stroke();
      }
      x.globalAlpha = 1;
      // burst particles live on fg so they float above the UI
      x.globalCompositeOperation = 'lighter';
      this.stepParticles(x, dt, this.fgp);
      x.globalCompositeOperation = 'source-over';
      // confetti
      for (let i = this.confettis.length - 1; i >= 0; i--) {
        const c = this.confettis[i]; c.life -= dt; c.x += c.vx * dt; c.y += c.vy * dt; c.rot += c.vr * dt; c.vx *= 0.995;
        if (c.life <= 0 || c.y > h + 20) { this.confettis.splice(i, 1); continue; }
        x.save(); x.translate(c.x, c.y); x.rotate(c.rot); x.globalAlpha = clamp(c.life, 0, 1);
        x.fillStyle = c.color; x.fillRect(-c.w / 2, -c.h / 2, c.w, c.h); x.restore();
      }
      x.globalAlpha = 1;
      // popups
      x.textAlign = 'center'; x.textBaseline = 'middle';
      for (let i = this.popups.length - 1; i >= 0; i--) {
        const p = this.popups[i]; p.life -= dt * 0.95; p.y += p.vy * dt; p.vy *= 0.97;
        if (p.life <= 0) { this.popups.splice(i, 1); continue; }
        const sc = 1 + Math.max(0, p.life - 0.8) * 2.2;
        x.save(); x.translate(p.x, p.y); x.scale(sc, sc); x.globalAlpha = clamp(p.life * 1.6, 0, 1);
        x.font = `900 ${p.size}px "Segoe UI", system-ui, sans-serif`;
        x.lineWidth = 5; x.strokeStyle = 'rgba(0,0,0,.65)'; x.strokeText(p.text, 0, 0);
        x.shadowColor = p.color; x.shadowBlur = 16; x.fillStyle = p.color; x.fillText(p.text, 0, 0);
        x.restore();
      }
      x.globalAlpha = 1;
      // strobe on beats when the crowd is on fire (never in safe mode)
      if (this.isOn('strobe') && !this.safe && s.energy > 85 && this.beatKick > 0.85) this.flash(0.1, '#ffffff');
      // flash
      if (this.flashA > 0.01) {
        x.globalAlpha = this.flashA; x.fillStyle = this.flashC; x.fillRect(0, 0, w, h); x.globalAlpha = 1;
        this.flashA *= Math.exp(-dt * 7);
      }
      // glitch slices
      if (this.glitchA > 0.1) {
        for (let i = 0; i < 6; i++) {
          const y = Math.random() * h, hh = 4 + Math.random() * 26;
          x.globalAlpha = 0.14 * Math.min(1, this.glitchA);
          x.fillStyle = ['#ff2d55', '#19d3ff', '#ffee00'][i % 3];
          x.fillRect(0, y, w, hh);
        }
        x.globalAlpha = 1;
      }
    }
  }

  g.Visuals = Visuals;
  g.Visuals.UNLOCK = UNLOCK;
})(window);
