/* BEATFORGE — audio engine: two decks, 3-band EQ, DJ filter, crossfader, echo / reverb, sampler. */
(function (g) {
  'use strict';
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

  // knob 0..1 (0.5 = flat). Fully left kills the band like a real DJ EQ.
  function eqDb(v) { return v < 0.5 ? -40 * Math.pow(1 - v / 0.5, 1.2) : 6 * ((v - 0.5) / 0.5); }

  const Engine = {
    ctx: null, decks: [], xf: 0.5,

    init() {
      const AC = window.AudioContext || window.webkitAudioContext;
      const ctx = (this.ctx = new AC({ latencyHint: 'interactive' }));
      this.busIn = ctx.createGain();
      this.masterGain = ctx.createGain(); this.masterGain.gain.value = 0.8;
      this.limiter = ctx.createDynamicsCompressor();
      this.limiter.threshold.value = -6; this.limiter.knee.value = 6; this.limiter.ratio.value = 12;
      this.limiter.attack.value = 0.003; this.limiter.release.value = 0.1;
      this.analyser = ctx.createAnalyser(); this.analyser.fftSize = 1024; this.analyser.smoothingTimeConstant = 0.72;
      this.busIn.connect(this.masterGain);

      // Echo send (beat-synced delay) and reverb send (generated impulse response)
      this.echoSend = ctx.createGain(); this.echoSend.gain.value = 0;
      this.echoDelay = ctx.createDelay(2); this.echoDelay.delayTime.value = 0.45;
      const fb = ctx.createGain(); fb.gain.value = 0.5;
      const tone = ctx.createBiquadFilter(); tone.type = 'lowpass'; tone.frequency.value = 3200;
      this.busIn.connect(this.echoSend); this.echoSend.connect(this.echoDelay);
      this.echoDelay.connect(tone); tone.connect(fb); fb.connect(this.echoDelay); tone.connect(this.masterGain);

      this.revSend = ctx.createGain(); this.revSend.gain.value = 0;
      const conv = ctx.createConvolver();
      const len = ctx.sampleRate * 2.4, ir = ctx.createBuffer(2, len, ctx.sampleRate);
      for (let c = 0; c < 2; c++) {
        const d = ir.getChannelData(c);
        for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6);
      }
      conv.buffer = ir;
      const revRet = ctx.createGain(); revRet.gain.value = 0.9;
      this.busIn.connect(this.revSend); this.revSend.connect(conv); conv.connect(revRet); revRet.connect(this.masterGain);

      this.masterGain.connect(this.limiter); this.limiter.connect(this.analyser); this.analyser.connect(ctx.destination);
      this.fx = { echo: false, reverb: false, wet: 0.6 };
      this.decks = [new Deck(0, this), new Deck(1, this)];
      this.setCrossfader(0.5);
      return this;
    },

    // Position of the audio the player is actually *hearing* (context time shifted by output latency).
    now() {
      const c = this.ctx;
      try {
        const ts = c.getOutputTimestamp();
        if (ts && ts.contextTime > 0 && ts.performanceTime > 0) {
          const t = ts.contextTime + (performance.now() - ts.performanceTime) / 1000;
          if (isFinite(t) && Math.abs(t - c.currentTime) < 1) return t;
        }
      } catch (e) { /* fall through */ }
      return c.currentTime;
    },

    setCrossfader(x) {
      this.xf = clamp(x, 0, 1);
      // Sharp curve: full level until centre, then fade the far side out.
      const ga = this.xf <= 0.5 ? 1 : Math.cos((this.xf - 0.5) * Math.PI);
      const gb = this.xf >= 0.5 ? 1 : Math.cos((0.5 - this.xf) * Math.PI);
      const t = this.ctx.currentTime;
      this.decks[0].xfGain.gain.setTargetAtTime(Math.max(0, ga), t, 0.01);
      this.decks[1].xfGain.gain.setTargetAtTime(Math.max(0, gb), t, 0.01);
      this.decks[0].xfVal = Math.max(0, ga); this.decks[1].xfVal = Math.max(0, gb);
    },
    setMaster(v) { this.masterGain.gain.setTargetAtTime(v, this.ctx.currentTime, 0.02); },
    setFx(name, on) {
      this.fx[name] = on; this.applyFx();
    },
    setFxWet(w) { this.fx.wet = w; this.applyFx(); },
    applyFx() {
      const t = this.ctx.currentTime, w = this.fx.wet;
      this.echoSend.gain.setTargetAtTime(this.fx.echo ? 0.25 + 0.75 * w : 0, t, 0.015);
      this.revSend.gain.setTargetAtTime(this.fx.reverb ? 0.3 + 0.9 * w : 0, t, 0.02);
    },
    setEchoBeat(beatSec) { this.echoDelay.delayTime.setTargetAtTime(clamp(beatSec * 0.75, 0.05, 1.9), this.ctx.currentTime, 0.05); },

    // Sampler / SFX pads, synthesised on the fly
    sfx(kind) {
      const c = this.ctx, t = c.currentTime, out = c.createGain();
      out.connect(this.busIn);
      const env = (gn, a, d, v) => { gn.gain.setValueAtTime(0.0001, t); gn.gain.linearRampToValueAtTime(v, t + a); gn.gain.exponentialRampToValueAtTime(0.001, t + d); };
      if (kind === 'airhorn') {
        const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1100; bp.Q.value = 0.8;
        bp.connect(out); env(out, 0.02, 1.1, 0.5);
        for (const f of [392, 494, 587, 740]) for (const det of [-6, 6]) {
          const o = c.createOscillator(); o.type = 'sawtooth'; o.frequency.setValueAtTime(f, t);
          o.frequency.exponentialRampToValueAtTime(f * 0.93, t + 1.1); o.detune.value = det;
          o.connect(bp); o.start(t); o.stop(t + 1.15);
        }
      } else if (kind === 'laser') {
        const o = c.createOscillator(); o.type = 'sawtooth';
        o.frequency.setValueAtTime(3200, t); o.frequency.exponentialRampToValueAtTime(140, t + 0.4);
        const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 5000;
        o.connect(lp); lp.connect(out); env(out, 0.005, 0.45, 0.4); o.start(t); o.stop(t + 0.5);
      } else if (kind === 'siren') {
        const o = c.createOscillator(), lfo = c.createOscillator(), lg = c.createGain();
        o.type = 'square'; o.frequency.value = 700; lfo.frequency.value = 3; lg.gain.value = 300;
        lfo.connect(lg); lg.connect(o.frequency);
        const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2500;
        o.connect(lp); lp.connect(out); env(out, 0.02, 1.4, 0.28); o.start(t); lfo.start(t); o.stop(t + 1.45); lfo.stop(t + 1.45);
      } else { // impact
        const o = c.createOscillator(); o.frequency.setValueAtTime(110, t); o.frequency.exponentialRampToValueAtTime(28, t + 0.8);
        const og = c.createGain(); o.connect(og); og.connect(out); env(og, 0.003, 0.9, 1);
        const nb = c.createBuffer(1, c.sampleRate, c.sampleRate), d = nb.getChannelData(0);
        for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
        const ns = c.createBufferSource(); ns.buffer = nb;
        const hp = c.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 1500;
        const ng = c.createGain(); ns.connect(hp); hp.connect(ng); ng.connect(out); env(ng, 0.002, 0.9, 0.7);
        o.start(t); o.stop(t + 1); ns.start(t); ns.stop(t + 1);
        out.gain.value = 0.8;
      }
    },
  };

  class Deck {
    constructor(idx, eng) {
      const ctx = eng.ctx;
      this.idx = idx; this.eng = eng; this.name = 'AB'[idx];
      this.track = null; this.buffer = null;
      this.playing = false; this.pos = 0; this.offset = 0; this.startC = 0; this.src = null;
      this.pitch = 0; this.bend = 0; this.range = 0.08; this.vol = 0.85; this.xfVal = 1;
      this.cue = 0; this.loop = null; this.previewing = false;
      this.hotcues = [null, null, null, null];
      this.eq = { hi: 0.5, mid: 0.5, low: 0.5 }; this.filter = 0;

      this.input = ctx.createGain();
      this.eLow = ctx.createBiquadFilter(); this.eLow.type = 'lowshelf'; this.eLow.frequency.value = 180;
      this.eMid = ctx.createBiquadFilter(); this.eMid.type = 'peaking'; this.eMid.frequency.value = 1100; this.eMid.Q.value = 0.7;
      this.eHi = ctx.createBiquadFilter(); this.eHi.type = 'highshelf'; this.eHi.frequency.value = 3800;
      this.lp = ctx.createBiquadFilter(); this.lp.type = 'lowpass'; this.lp.frequency.value = 22000;
      this.hp = ctx.createBiquadFilter(); this.hp.type = 'highpass'; this.hp.frequency.value = 10;
      this.chGain = ctx.createGain(); this.chGain.gain.value = this.vol;
      this.meter = ctx.createAnalyser(); this.meter.fftSize = 512;
      this.meterBuf = new Float32Array(512);
      this.xfGain = ctx.createGain();
      this.input.connect(this.eLow); this.eLow.connect(this.eMid); this.eMid.connect(this.eHi);
      this.eHi.connect(this.lp); this.lp.connect(this.hp); this.hp.connect(this.chGain);
      this.chGain.connect(this.meter); this.chGain.connect(this.xfGain); this.xfGain.connect(eng.busIn);
      this.listeners = [];
    }

    on(fn) { this.listeners.push(fn); }
    emit(type, data) { for (const f of this.listeners) f(type, data, this); }

    get rate() { return (1 + this.pitch) * (1 + this.bend); }
    get bpm() { return this.track ? this.track.bpm : 0; }
    get effBpm() { return this.bpm * (1 + this.pitch); }
    get beatLen() { return this.track ? 60 / this.track.bpm : 0.5; }
    beatLenReal() { return this.beatLen / this.rate; }
    audibility() { return this.vol * this.xfVal; }

    load(track) {
      this.stopSrc();
      this.track = track; this.buffer = track.buffer;
      this.playing = false; this.pos = 0; this.pitch = 0; this.bend = 0; this.loop = null; this.previewing = false;
      this.cue = track.firstBeat || 0;
      this.hotcues = [null, null, null, null];
      if (track.sections && track.sections.length) {
        const first = (name) => track.sections.find((s) => s.name === name);
        [first('INTRO'), first('BUILD'), first('DROP'), first('BREAK')].forEach((s, i) => { if (s) this.hotcues[i] = { time: s.start, label: s.name }; });
      }
      this.emit('load', track);
    }

    stopSrc() {
      if (this.src) { try { this.src.stop(); } catch (e) { /* already stopped */ } this.src.disconnect(); this.src = null; }
    }

    posAt(c) {
      if (!this.track) return 0;
      if (!this.playing) return this.pos;
      const u = this.offset + (c - this.startC) * this.rate;
      const dur = this.buffer.duration;
      let ls = 0, le = dur;
      if (this.loop) { ls = this.loop.start; le = this.loop.end; }
      if (u < le) return Math.max(0, u);
      return ls + ((u - ls) % (le - ls));
    }
    getPos() { return this.posAt(this.eng.now()); }

    _rebase() { // fold the current position into offset so rate / loop changes stay continuous
      if (!this.playing) return;
      const c = this.eng.ctx.currentTime;
      this.offset = this.posAt(c); this.startC = c;
    }

    _start(offset) {
      const ctx = this.eng.ctx;
      this.stopSrc();
      const s = ctx.createBufferSource();
      s.buffer = this.buffer; s.playbackRate.value = this.rate; s.loop = true;
      s.loopStart = this.loop ? this.loop.start : 0; s.loopEnd = this.loop ? this.loop.end : this.buffer.duration;
      s.connect(this.input);
      this.offset = clamp(offset, 0, this.buffer.duration - 0.01);
      this.startC = ctx.currentTime;
      s.start(0, this.offset);
      this.src = s; this.playing = true;
    }

    play() { if (!this.track || this.playing) return; this._start(this.pos); this.emit('play'); }
    pause() {
      if (!this.track || !this.playing) return;
      this.pos = this.getPos(); this.stopSrc(); this.playing = false; this.emit('pause');
    }
    toggle() { this.playing ? this.pause() : this.play(); }

    seek(t) {
      if (!this.track) return;
      t = clamp(t, 0, this.buffer.duration - 0.01);
      if (this.loop && (t < this.loop.start || t >= this.loop.end)) { this.loop = null; this.emit('loop'); }
      if (this.playing) this._start(t); else this.pos = t;
    }

    quantize(t) {
      if (!this.track) return t;
      const fb = this.track.firstBeat, bl = this.beatLen;
      return Math.max(0, fb + Math.round((t - fb) / bl) * bl);
    }
    phaseAt(p) { const x = (p - this.track.firstBeat) / this.beatLen; return x - Math.floor(x); }
    phase() { return this.track ? this.phaseAt(this.getPos()) : 0; }
    beatIndex(p) { return Math.floor((p - this.track.firstBeat) / this.beatLen + 1e-6); }

    // CUE: playing -> return to cue & stop; paused on cue -> preview while held; paused elsewhere -> set cue
    cueDown() {
      if (!this.track) return 'none';
      if (this.playing) { this.pause(); this.pos = this.cue; this.emit('cue'); return 'return'; }
      if (Math.abs(this.pos - this.cue) < 0.03) { this.previewing = true; this._start(this.cue); this.emit('play'); return 'preview'; }
      this.cue = this.quantize(this.pos); this.pos = this.cue; this.emit('cue'); return 'set';
    }
    cueUp() {
      if (this.previewing) { this.previewing = false; this.pause(); this.pos = this.cue; }
    }

    setHotcue(i, t) {
      this.hotcues[i] = { time: this.quantize(t === undefined ? this.getPos() : t), label: 'CUE' };
      this.emit('hotcue');
    }
    clearHotcue(i) { this.hotcues[i] = null; this.emit('hotcue'); }
    triggerHotcue(i) {
      const h = this.hotcues[i];
      if (!h) { this.setHotcue(i); return 'set'; }
      this.previewing = false;
      if (this.playing) this.seek(h.time); else { this.pos = h.time; this.play(); }
      this.emit('hotcue-jump', i);
      return 'jump';
    }

    setLoop(beats) {
      if (!this.track) return false;
      const pos = this.getPos(), bl = this.beatLen, fb = this.track.firstBeat;
      const start = Math.max(0, fb + Math.floor((pos - fb) / bl + 1e-6) * bl);
      const end = Math.min(start + beats * bl, this.buffer.duration);
      this._rebase();
      this.loop = { start, end, beats };
      if (this.src) { this.src.loopStart = start; this.src.loopEnd = end; }
      if (!this.playing) this.pos = start;
      this.emit('loop');
      return true;
    }
    exitLoop() {
      if (!this.loop) return;
      this._rebase();
      this.loop = null;
      if (this.src) { this.src.loopStart = 0; this.src.loopEnd = this.buffer.duration; }
      this.emit('loop');
    }

    _applyRate() {
      this._rebase();
      if (this.src) this.src.playbackRate.setValueAtTime(this.rate, this.eng.ctx.currentTime);
    }
    setPitch(p) {
      while (Math.abs(p) > this.range + 1e-9 && this.range < 0.5) this.range = this.range < 0.1 ? 0.16 : this.range < 0.2 ? 0.24 : 0.5;
      this.pitch = clamp(p, -this.range, this.range);
      this._applyRate(); this.emit('pitch');
    }
    cycleRange() { this.range = this.range < 0.1 ? 0.16 : this.range < 0.2 ? 0.24 : 0.08; this.setPitch(clamp(this.pitch, -this.range, this.range)); }
    setBend(b) { this.bend = clamp(b, -0.25, 0.25); this._applyRate(); }

    // Tempo + phase sync to another deck
    sync(other) {
      if (!this.track || !other || !other.track) return false;
      this.setPitch(other.effBpm / this.bpm - 1);
      if (this.playing && other.playing) {
        let d = other.phase() - this.phase();
        d -= Math.round(d);
        this.seek(this.getPos() + d * this.beatLen);
      }
      this.emit('sync');
      return true;
    }

    setVol(v) { this.vol = clamp(v, 0, 1); this.chGain.gain.setTargetAtTime(this.vol, this.eng.ctx.currentTime, 0.01); }
    setEq(band, v) {
      this.eq[band] = v;
      const node = band === 'hi' ? this.eHi : band === 'mid' ? this.eMid : this.eLow;
      node.gain.setTargetAtTime(eqDb(v), this.eng.ctx.currentTime, 0.01);
    }
    // DJ filter: left = low-pass sweep, right = high-pass sweep
    setFilter(v) {
      this.filter = v;
      const t = this.eng.ctx.currentTime;
      if (v < -0.02) {
        this.lp.frequency.setTargetAtTime(22000 * Math.pow(160 / 22000, -v), t, 0.02);
        this.lp.Q.setTargetAtTime(4, t, 0.02);
        this.hp.frequency.setTargetAtTime(10, t, 0.02);
      } else if (v > 0.02) {
        this.hp.frequency.setTargetAtTime(10 * Math.pow(6000 / 10, v), t, 0.02);
        this.hp.Q.setTargetAtTime(4, t, 0.02);
        this.lp.frequency.setTargetAtTime(22000, t, 0.02);
      } else {
        this.lp.frequency.setTargetAtTime(22000, t, 0.02); this.hp.frequency.setTargetAtTime(10, t, 0.02);
        this.lp.Q.setTargetAtTime(0.7, t, 0.02); this.hp.Q.setTargetAtTime(0.7, t, 0.02);
      }
    }

    level() {
      this.meter.getFloatTimeDomainData(this.meterBuf);
      let s = 0; for (let i = 0; i < this.meterBuf.length; i++) s += this.meterBuf[i] * this.meterBuf[i];
      return Math.min(1, Math.sqrt(s / this.meterBuf.length) * 2.6);
    }
  }

  g.Engine = Engine;
})(window);
