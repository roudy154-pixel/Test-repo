/* BEATFORGE — game layer ("Crowd Control").
 *  - Judge: every pad / loop / FX / sampler hit is rated against the beat grid you can hear.
 *  - Blend meter: both decks audible -> rates your beatmatch (perfect / good / ok / TRAIN WRECK).
 *  - Crowd energy: rises with skill, drains on clashes, dead air and boredom. Hit 0 and the crowd leaves.
 *  - Hype mode, drops (clean vs muddy), quests, XP levels that unlock visual layers, achievements. */
(function (g) {
  'use strict';
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const RATINGS = [
    { name: 'PERFECT', ms: 40, pts: 300, e: 4, color: '#7dff7a' },
    { name: 'GREAT', ms: 80, pts: 150, e: 2.5, color: '#4dd2ff' },
    { name: 'GOOD', ms: 140, pts: 60, e: 1, color: '#ffd24d' },
  ];
  const MISS = { name: 'MISS', pts: 0, e: -2, color: '#ff4466' };
  const MAX_LEVEL = 10;
  const need = (lvl) => 400 + 250 * (lvl - 1);
  const good = (r) => r === 'PERFECT' || r === 'GREAT';

  const QUESTS = [
    { id: 'match', title: 'Lock It In', desc: 'Hold a PERFECT beatmatch with both decks audible', goal: 8, unit: 's',
      tick(q, dt, G) { if (G.blend.state === 'perfect') q.p += dt; else q.p = Math.max(0, q.p - dt * 0.7); } },
    { id: 'bass', title: 'Bass Swap', desc: 'Kill the bass on one deck and open it on the other within 2 s', goal: 1, unit: '',
      on(q, e, G) {
        if (e.type !== 'eq' || e.band !== 'low') return;
        const o = 1 - e.deck, now = G.clock;
        if (e.value < 0.15 && e.prev >= 0.15) G.lowKill[e.deck] = now;
        if (e.value > 0.45 && e.prev <= 0.45) G.lowOpen[e.deck] = now;
        const both = G.decks[0].playing && G.decks[1].playing;
        if (both && now - (G.lowKill[o] || -9) < 2 && now - (G.lowOpen[e.deck] || -9) < 2 && G.lowKill[o] && G.lowOpen[e.deck]) q.p = 1;
        if (both && now - (G.lowKill[e.deck] || -9) < 2 && now - (G.lowOpen[o] || -9) < 2 && G.lowKill[e.deck] && G.lowOpen[o]) q.p = 1;
      } },
    { id: 'pads', title: 'Cue Sniper', desc: 'Land 4 hot cues on the beat (GREAT or better)', goal: 4, unit: '',
      on(q, e) { if (e.type === 'judge' && e.kind === 'pad' && good(e.rating)) q.p++; } },
    { id: 'loop', title: 'Loop Lord', desc: 'Engage 2 beat loops on the beat', goal: 2, unit: '',
      on(q, e) { if (e.type === 'judge' && e.kind === 'loop' && good(e.rating)) q.p++; } },
    { id: 'sweep', title: 'Filter Sweep', desc: 'Sweep a deck filter across its range in under 3 s', goal: 1, unit: '',
      on(q, e, G) {
        if (e.type !== 'filter') return;
        const h = (G.filterHist[e.deck] = (G.filterHist[e.deck] || []).filter((x) => G.clock - x.t < 3));
        h.push({ t: G.clock, v: e.value });
        const vs = h.map((x) => x.v);
        if (Math.max(...vs) - Math.min(...vs) >= 0.8) { q.p = 1; G.filterHist[e.deck] = []; }
      } },
    { id: 'fx', title: 'FX Fanatic', desc: 'Trigger Echo or Reverb on the beat 3 times', goal: 3, unit: '',
      on(q, e) { if (e.type === 'judge' && e.kind === 'fx' && good(e.rating)) q.p++; } },
    { id: 'hype', title: 'Hype Man', desc: 'Hit the sampler on the beat 3 times', goal: 3, unit: '',
      on(q, e) { if (e.type === 'judge' && e.kind === 'sfx' && good(e.rating)) q.p++; } },
    { id: 'drop', title: 'Clean Drops', desc: 'Land 2 clean drops (the other deck silent or bass-killed)', goal: 2, unit: '',
      on(q, e) { if (e.type === 'drop' && e.clean) q.p++; } },
    { id: 'trans', title: 'Smooth Operator', desc: 'Crossfade A↔B over 6+ s while beatmatched', goal: 1, unit: '',
      on(q, e, G) {
        if (e.type !== 'xfade') return;
        const side = e.value <= 0.08 ? 'A' : e.value >= 0.92 ? 'B' : null;
        const st = G.xfState || (G.xfState = { side: null, from: null, leftAt: 0 });
        if (side) {
          if (st.from && st.from !== side && G.clock - st.leftAt >= 6 && G.blend.seen >= 3) q.p = 1;
          st.side = side; st.from = side; st.leftAt = G.clock; G.blend.seen = 0;
        } else if (st.side) { st.side = null; st.leftAt = G.clock; G.blend.seen = 0; }
      } },
    { id: 'combo', title: 'Streak Machine', desc: 'Reach a 20 combo', goal: 20, unit: 'x',
      tick(q, dt, G) { q.p = Math.max(q.p, G.combo); } },
  ];

  const ACH = {
    first: ['First Blood', 'Land your first PERFECT'],
    combo25: ['Combo 25', 'Reach a 25 combo'],
    combo50: ['Unstoppable', 'Reach a 50 combo'],
    drop: ['Clean Drop', 'Land a clean drop'],
    blend30: ['Photo Finish', '30 seconds of PERFECT blend in one set'],
    fire: ['On Fire', 'Push the crowd to 90 energy'],
    hype: ['Frenzy', 'Trigger HYPE mode'],
    quest3: ['Side Hustle', 'Complete 3 quests'],
    level5: ['Headliner', 'Reach level 5'],
  };

  class Game {
    constructor(o) {
      this.eng = o.eng; this.decks = o.decks; this.fx = o.fx; this.ui = o.ui || {};
      this.mode = 'gig';
      this.prog = { xp: 0, level: 1, hiscore: 0, ach: {} };
      this.loadProg();
      this.reset();
    }
    loadProg() {
      try { const j = JSON.parse(localStorage.getItem('beatforge.v1') || 'null'); if (j) Object.assign(this.prog, j); } catch (e) { /* storage unavailable */ }
      const m = /[?&]lvl=(\d+)/.exec(location.search); // test hook: unlock visuals
      if (m) { this.prog.level = clamp(+m[1], 1, MAX_LEVEL); this.noSave = true; } // preview only: never written to storage
    }
    save() { if (this.noSave) return; try { localStorage.setItem('beatforge.v1', JSON.stringify(this.prog)); } catch (e) { /* ignore */ } }

    reset() {
      Object.assign(this, {
        state: 'idle', clock: 0, score: 0, combo: 0, maxCombo: 0, energy: 50, idle: 0, silence: 0,
        hype: 0, hypeCd: 0, assistUntil: 0, blend: { state: 'none', bpmDiff: 0, errMs: 0, seen: 0 },
        stats: { perfect: 0, great: 0, good: 0, miss: 0, drops: 0, quests: 0, blendTime: 0 },
        lowKill: {}, lowOpen: {}, filterHist: {}, xfState: null, quests: [], wreck: 0, mood: 'WARMING UP',
        barSeen: -1, saveT: 0, carry: 0,
      });
      this.pickQuests();
    }

    get level() { return this.prog.level; }
    get xp() { return this.prog.xp; }
    get xpNeed() { return need(this.prog.level); }
    get mult() { return Math.min(8, 1 + Math.floor(this.combo / 10)); }
    get assisted() { return this.assistUntil > this.clock; }
    get totalMult() { return this.mult * (this.hype > 0 ? 2 : 1) * (this.assisted ? 0.5 : 1); }

    // ---------- quests ----------
    pickQuests() {
      const have = new Set(this.quests.map((q) => q.def.id));
      while (this.quests.length < 3) {
        const pool = QUESTS.filter((d) => !have.has(d.id));
        const def = pool[Math.floor(Math.random() * pool.length)];
        have.add(def.id);
        this.quests.push({ def, p: 0, done: false, doneAt: 0 });
      }
    }
    event(e) {
      for (const q of this.quests) if (!q.done && q.def.on) q.def.on(q, e, this);
      this.checkQuests();
    }
    checkQuests() {
      for (const q of this.quests) {
        if (!q.done && q.p >= q.def.goal) {
          q.done = true; q.doneAt = this.clock;
          this.stats.quests++; this.idle = 0;
          const pts = this.addScore(1000, true);
          this.addXp(120); this.energy = clamp(this.energy + 12, 0, 100);
          this.ui.feed && this.ui.feed(`Quest complete: ${q.def.title} +${pts}`, 'quest');
          this.ui.popup && this.ui.popup('QUEST COMPLETE!', '#ffd24d', null, null, 34);
          this.fx.confetti(70); this.fx.flash(0.25, '#ffd24d'); this.fx.shock(window.innerWidth / 2, window.innerHeight * 0.4, '#ffd24d', 400);
          if (this.stats.quests >= 3) this.unlock('quest3');
        }
      }
    }

    // ---------- scoring ----------
    addScore(base, raw) {
      const pts = Math.round(base * (raw ? 1 : this.totalMult));
      this.score += pts; this.addXp(pts / 10);
      return pts;
    }
    addXp(x) {
      const p = this.prog;
      if (p.level >= MAX_LEVEL) { p.xp = 0; return; }
      p.xp += x;
      while (p.level < MAX_LEVEL && p.xp >= need(p.level)) {
        p.xp -= need(p.level); p.level++;
        this.onLevelUp(p.level);
      }
    }
    onLevelUp(lvl) {
      const unlocks = { 2: 'LASERS unlocked', 3: 'HEX TUNNEL unlocked', 4: 'STROBE + fire unlocked' };
      this.ui.popup && this.ui.popup(`LEVEL ${lvl}!`, '#ff3df2', null, window.innerHeight * 0.38, 54);
      if (unlocks[lvl]) this.ui.popup && this.ui.popup(unlocks[lvl], '#ffffff', null, window.innerHeight * 0.46, 26);
      this.ui.feed && this.ui.feed(`Level up! You are now level ${lvl}` + (unlocks[lvl] ? ' — ' + unlocks[lvl] : ''), 'level');
      this.fx.confetti(140); this.fx.flash(0.45, '#ff3df2'); this.fx.shake(10);
      this.fx.shock(window.innerWidth / 2, window.innerHeight / 2, '#ff3df2', Math.max(window.innerWidth, window.innerHeight) * 0.6);
      if (lvl >= 5) this.unlock('level5');
      this.save(); this.ui.levelUp && this.ui.levelUp(lvl);
    }
    unlock(id) {
      if (this.prog.ach[id]) return;
      this.prog.ach[id] = true; this.save();
      this.ui.toast && this.ui.toast('🏆 ' + ACH[id][0], ACH[id][1]);
      this.ui.feed && this.ui.feed('Achievement: ' + ACH[id][0], 'ach');
    }

    // ---------- timing judgement ----------
    // The reference deck is the one whose beats the crowd can hear.
    refFor(actor) {
      const aud = (d) => d && d.track && d.playing && d.audibility() > 0.2;
      if (actor && aud(actor)) return actor;
      for (const d of this.decks) if (d !== actor && aud(d)) return d;
      return null;
    }
    judge(kind, actor, el) {
      if (this.state !== 'playing') return null;
      const ref = this.refFor(actor);
      if (!ref) return null;
      const ph = ref.phase(), ms = Math.min(ph, 1 - ph) * ref.beatLenReal() * 1000;
      const r = RATINGS.find((x) => ms <= x.ms) || MISS;
      const pos = this.ui.pos ? this.ui.pos(el) : null;
      const px = pos ? pos.x : null, py = pos ? pos.y : null;
      if (r === MISS) {
        this.stats.miss++;
        if (this.combo >= 5) this.ui.popup && this.ui.popup('COMBO LOST', '#ff4466', px, py ? py - 24 : null, 18);
        this.combo = 0;
        this.energy = clamp(this.energy + r.e, 0, 100);
        this.ui.popup && this.ui.popup('OFF BEAT', r.color, px, py, 22);
        this.fx.shake(3);
      } else {
        this.combo++; this.maxCombo = Math.max(this.maxCombo, this.combo); this.idle = 0;
        this.stats[r.name.toLowerCase()]++;
        const w = kind === 'loop' ? 1.5 : kind === 'drop' ? 2 : 1;
        const pts = this.addScore(r.pts * w);
        this.energy = clamp(this.energy + r.e, 0, 100);
        this.ui.popup && this.ui.popup(`${r.name} +${pts}`, r.color, px, py, r.name === 'PERFECT' ? 28 : 22);
        const sx = px ?? window.innerWidth / 2, sy = py ?? window.innerHeight / 2;
        if (r.name === 'PERFECT') { this.fx.cheer && this.fx.cheer(0.35); this.fx.shock(sx, sy, r.color, 150); this.fx.burst(sx, sy, r.color, 26, 300); this.unlock('first'); this.fx.kick(1); }
        else this.fx.burst(sx, sy, r.color, 10, 200);
        if (this.combo === 25) this.unlock('combo25');
        if (this.combo === 50) this.unlock('combo50');
        if (this.combo % 10 === 0) { this.ui.popup && this.ui.popup(`${this.combo} COMBO  ×${this.mult}`, '#ffd24d', null, window.innerHeight * 0.26, 34); this.fx.flash(0.15, '#ffd24d'); }
      }
      this.event({ type: 'judge', kind, rating: r.name, deck: actor ? actor.idx : -1 });
      return r;
    }
    syncPressed() { this.assistUntil = this.clock + 30; this.ui.feed && this.ui.feed('SYNC assist on — score ×0.5 for 30 s', 'info'); }

    // ---------- drops ----------
    onDrop(d) {
      if (d.audibility() < 0.4) return;
      const o = this.decks[1 - d.idx];
      const clean = !o.playing || o.audibility() < 0.1 || o.eq.low < 0.2;
      this.event({ type: 'drop', clean });
      if (clean) {
        this.stats.drops++;
        const pts = this.addScore(800);
        this.energy = clamp(this.energy + 15, 0, 100); this.idle = 0;
        this.ui.popup && this.ui.popup(`CLEAN DROP +${pts}`, '#ff5a8a', null, window.innerHeight * 0.32, 40);
        this.ui.feed && this.ui.feed(`Clean drop! +${pts}`, 'drop');
        this.fx.dropBlast(); this.unlock('drop');
      } else {
        this.energy = clamp(this.energy - 5, 0, 100);
        this.ui.popup && this.ui.popup('MUDDY DROP — kill the other bass!', '#ff8a3d', null, window.innerHeight * 0.32, 24);
        this.fx.shake(6);
      }
    }

    // ---------- main tick ----------
    update(dt) {
      this.clock += dt;
      const [A, B] = this.decks;
      const pa = A.playing && A.track, pb = B.playing && B.track;
      const aa = pa ? A.audibility() : 0, ab = pb ? B.audibility() : 0;
      if (this.state === 'idle') {
        if (aa > 0.05 || ab > 0.05) { this.state = 'playing'; this.ui.feed && this.ui.feed('The doors are open — keep the crowd moving!', 'info'); }
        else return;
      }
      if (this.state !== 'playing') return;
      this.saveT += dt; if (this.saveT > 6) { this.saveT = 0; this.save(); }

      // section crossings -> drops
      for (const d of this.decks) {
        if (!d.playing || !d.track || !d.track.sections) { d._sec = undefined; continue; }
        const pos = d.getPos();
        const idx = d.track.sections.findIndex((s) => pos >= s.start && pos < s.end);
        if (d._sec !== undefined && idx !== d._sec && idx >= 0) {
          const s = d.track.sections[idx];
          // only a natural run-in from the previous section counts, and at most once per 8 s per deck (no loop/hot-cue farming)
          if (s.name === 'DROP' && idx === d._sec + 1 && Math.abs(pos - s.start) < 0.6 && this.clock - (d._dropAt === undefined ? -99 : d._dropAt) > 8) { d._dropAt = this.clock; this.onDrop(d); }
        }
        d._sec = idx;
      }

      // blend rating
      let b = { state: 'none', bpmDiff: 0, errMs: 0, seen: this.blend.seen };
      if (pa && pb && aa > 0.25 && ab > 0.25) {
        const bpmDiff = Math.abs(A.effBpm - B.effBpm);
        let dph = A.phase() - B.phase(); dph -= Math.round(dph);
        const errMs = Math.abs(dph) * A.beatLenReal() * 1000;
        let st = 'ok';
        if (bpmDiff < 0.35 && errMs < 40) st = 'perfect';
        else if (bpmDiff < 1 && errMs < 90) st = 'good';
        else if (bpmDiff > 3 || errMs > 150) st = 'clash';
        b = { state: st, bpmDiff, errMs, seen: this.blend.seen + (st === 'perfect' || st === 'good' ? dt : 0) };
      }
      this.blend = b;

      let dE = 0;
      if (b.state === 'perfect') {
        dE += 4; this.idle = 0; this.stats.blendTime += dt;
        this.carry += 40 * this.totalMult * dt;
        if (this.stats.blendTime > 30) this.unlock('blend30');
      } else if (b.state === 'good') { dE += 2; this.idle = 0; this.carry += 15 * this.totalMult * dt; }
      if (b.state === 'clash') {
        dE -= 6; this.wreck += dt;
        if (this.wreck > 0.3) { this.fx.glitch(1); }
        if (this.wreck > 1.5 && this.combo > 0) { this.combo = 0; this.ui.popup && this.ui.popup('TRAIN WRECK!', '#ff2d55', null, window.innerHeight * 0.3, 40); this.fx.shake(8); this.fx.flash(0.2, '#ff2d55'); }
      } else this.wreck = Math.max(0, this.wreck - dt * 2);
      if (this.carry >= 1) { const whole = Math.floor(this.carry); this.carry -= whole; this.score += whole; this.addXp(whole / 10); }

      // one bar of tight blending = +1 combo
      const ref = this.refFor(null);
      if (ref && b.state === 'perfect') {
        const bi = Math.floor(ref.beatIndex(ref.getPos()) / 4);
        if (bi !== this.barSeen) { if (this.barSeen >= 0) { this.combo++; this.maxCombo = Math.max(this.maxCombo, this.combo); } this.barSeen = bi; }
      }

      // dead air & boredom
      if (aa < 0.05 && ab < 0.05) { this.silence += dt; if (this.silence > 3) dE -= 5; } else this.silence = 0;
      this.idle += dt;
      if (this.idle > 14) dE -= 1.2;
      this.energy = clamp(this.energy + dE * dt, 0, 100);

      // hype mode
      if (this.hype > 0) {
        this.hype -= dt; this.energy = 100;
        if (this.hype <= 0) { this.hype = 0; this.hypeCd = 12; this.energy = 70; this.ui.popup && this.ui.popup('HYPE OVER', '#ffffff', null, window.innerHeight * 0.3, 24); }
      } else {
        this.hypeCd = Math.max(0, this.hypeCd - dt);
        if (this.energy >= 99.5 && this.hypeCd <= 0) {
          this.hype = 10;
          this.ui.popup && this.ui.popup('HYPE MODE  ×2', '#ff3df2', null, window.innerHeight * 0.3, 52);
          this.ui.feed && this.ui.feed('HYPE MODE! Double points for 10 s', 'hype');
          this.fx.dropBlast(); this.unlock('hype');
        }
      }
      if (this.energy >= 90) this.unlock('fire');
      const e = this.energy;
      this.mood = this.hype > 0 ? 'FRENZY' : e < 20 ? 'BORED' : e < 40 ? 'WARMING UP' : e < 60 ? 'GROOVING' : e < 80 ? 'HYPED' : 'ON FIRE';

      for (const q of this.quests) if (!q.done && q.def.tick) q.def.tick(q, dt, this);
      this.checkQuests();
      if (this.quests.some((q) => q.done && this.clock - q.doneAt > 2.2)) {
        this.quests = this.quests.filter((q) => !(q.done && this.clock - q.doneAt > 2.2));
        this.pickQuests();
      }

      if (this.mode === 'gig' && this.energy <= 0 && this.clock > 8) this.gameOver();
      if (this.mode === 'free' && this.energy < 8) this.energy = 8;
    }

    gameOver() {
      this.state = 'over';
      const best = this.score > this.prog.hiscore;
      if (best) this.prog.hiscore = this.score;
      this.save();
      this.ui.over && this.ui.over({ score: this.score, best, maxCombo: this.maxCombo, stats: this.stats });
    }
    restart() { this.reset(); }
  }

  Game.ACH = ACH; Game.RATINGS = RATINGS;
  g.Game = Game;
})(window);
