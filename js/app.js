/* BEATFORGE — application wiring: builds the booth UI, binds controls, runs the frame loop. */
(function () {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const TAU = Math.PI * 2;
  const { DECK_COL, HOT_COL } = Waveform;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const fmt = (s) => { s = Math.max(0, s); return Math.floor(s / 60) + ':' + (s % 60).toFixed(1).padStart(4, '0'); };

  const tracks = [];
  let eng, decks, game, vis, room, started = false;
  const rolls = [], overs = [], dui = [];
  const mix = { knobs: [{}, {}], faders: [], prev: [{ low: 0.5 }, { low: 0.5 }] };
  const jogBend = [0, 0];
  const keysDown = {};

  // ---------------------------------------------------------------- boot: synthesise tracks
  async function boot() {
    const total = Synth.SPECS.length; let done = 0;
    const prog = () => { $('#loadFill').style.width = (done / total) * 100 + '%'; $('#loadText').textContent = `Synthesising tracks… ${done} / ${total}`; };
    prog();
    const res = await Promise.all(Synth.SPECS.map(async (spec) => {
      const t = await Synth.renderTrack(spec); t.an = Analysis.analyze(t.buffer); done++; prog(); return t;
    }));
    res.forEach((t) => tracks.push(t));
    $('#loadText').textContent = `${total} tracks ready.`;
    $('#btnStart').disabled = false; $('#btnStart').focus();
    renderLibrary();
  }

  // ---------------------------------------------------------------- start
  function start() {
    if (started) return; started = true;
    eng = Engine.init();
    decks = eng.decks;
    eng.ctx.resume();
    room = new Room();
    try { const sv = localStorage.getItem('beatforge.venue'); if (sv) room.setVenue(sv); } catch (e) { /* ignore */ }
    vis = new Visuals($('#bg'), $('#fg'), $('#app'), room, $('#roomCv'));
    game = new Game({ eng, decks, fx: vis, ui: gameUI() });
    buildDeck(0); buildDeck(1); buildMixer();
    decks.forEach((d, i) => {
      rolls.push(new Waveform.RollView($(i ? '#rollB' : '#rollA'), d));
      overs.push(new Waveform.OverView($(i ? '#ovB' : '#ovA'), d));
      d.on((type) => { if (type === 'load') { updateMeta(i); renderLibrary(); } if (type === 'play' || type === 'pause') syncPlayBtn(i); });
    });
    $$('.roll').forEach((c) => c.addEventListener('wheel', (e) => { e.preventDefault(); rolls.forEach((r) => { r.zoom = clamp(r.zoom * (e.deltaY > 0 ? 1.12 : 0.89), 2, 16); }); }, { passive: false }));
    decks[0].load(tracks[0]); decks[1].load(tracks[1]);
    buildLayerChips(); bindGlobal(); renderLibrary();
    $('#startScreen').hidden = true;
    last = performance.now(); requestAnimationFrame(frame);
    window.__bf = { eng, decks, game, vis, tracks, actions, mix, midi: Midi, renderLibrary, get room() { return room; } };
    Midi.init(midiApi()); // asks the browser for MIDI access (we're inside the Start click, so the prompt is allowed)
  }

  // ---------------------------------------------------------------- actions (mouse + keyboard share these)
  const actions = {
    play(i, el) {
      const d = decks[i]; if (!d.track) return;
      if (!d.playing) { game.judge('play', d, el); d.play(); } else d.pause();
    },
    cueDown(i, el) {
      const d = decks[i]; if (!d.track) return;
      if (!d.playing && Math.abs(d.pos - d.cue) < 0.03) game.judge('cue', d, el);
      d.cueDown();
    },
    cueUp(i) { decks[i].cueUp(); },
    sync(i) {
      const other = decks[1 - i];
      const both = decks[i].playing && other.playing;
      if (decks[i].track && other.track && decks[i].sync(other) && both) game.syncPressed();
    },
    pad(i, k, el, clear) {
      const d = decks[i]; if (!d.track) return;
      if (clear) { d.clearHotcue(k); return; }
      if (d.hotcues[k]) game.judge('pad', d, el);
      d.triggerHotcue(k);
    },
    loop(i, beats, el) {
      const d = decks[i]; if (!d.track) return;
      if (d.loop && d.loop.beats === beats) d.exitLoop();
      else { game.judge('loop', d, el); d.setLoop(beats); }
    },
    exitLoop(i) { decks[i].exitLoop(); },
    fx(name, el) {
      const on = !eng.fx[name];
      if (on) game.judge('fx', null, el);
      eng.setFx(name, on);
      $(name === 'echo' ? '#fxEcho' : '#fxRev').classList.toggle('on', on);
    },
    sfx(kind, el) { game.judge('sfx', null, el); eng.sfx(kind); },
    xfade(v) { mixerFaderXf.set(v, true); },
    nudge(i, v) { decks[i].setBend(v); },
  };
  let mixerFaderXf;

  // ---------------------------------------------------------------- deck panel
  const PAD_KEYS = [['1', '2', '3', '4'], ['7', '8', '9', '0']];
  function buildDeck(i) {
    const root = $('#deck' + i);
    root.innerHTML = `
      <div class="beat-glow"></div>
      <div class="deck-head">
        <div class="deck-badge">${'AB'[i]}</div>
        <div class="deck-title"><b class="t-title">No track</b><small class="t-artist">Load from library</small></div>
        <div class="deck-key t-key">—</div>
        <div class="deck-time"><span class="t-el">0:00.0</span><small class="t-rem">-0:00.0</small></div>
      </div>
      <div class="deck-body">
        <canvas class="jog" width="400" height="400" aria-label="Jog wheel"></canvas>
        <div class="deck-ctl">
          <div class="bpm-row"><div class="bpm"><span class="bpm-val">---.-</span><small>BPM</small></div><div class="pitch-val">+0.0%</div></div>
          <div class="row"><button class="btn cue" aria-label="Cue">CUE</button><button class="btn play" aria-label="Play or pause">▶ PLAY</button><button class="btn sync">SYNC</button></div>
          <div class="row"><span class="lbl">LOOP</span>${[1, 2, 4, 8].map((b) => `<button class="btn sm loop" data-b="${b}">${b}</button>`).join('')}<button class="btn sm exit">EXIT</button></div>
          <div class="pads">${[0, 1, 2, 3].map((k) => `<button class="pad" data-k="${k}" style="--pc:${HOT_COL[k]}" aria-label="Hot cue ${'ABCD'[k]}"><kbd>${PAD_KEYS[i][k]}</kbd><span>${'ABCD'[k]}</span></button>`).join('')}</div>
        </div>
        <div class="pitchcol"><span class="lbl">PITCH</span><div class="pitch-fader"></div><button class="btn sm rng">±8%</button></div>
      </div>
      <div class="deck-foot"><button class="btn sm bend" data-s="-1" title="Nudge slower">◀ NUDGE</button><button class="btn sm bend" data-s="1" title="Nudge faster">NUDGE ▶</button>
        <span class="hint">${i ? 'P play · L cue · K sync · 7-0 pads · M loop · I/O nudge' : 'Q play · A cue · S sync · 1-4 pads · Z loop · W/E nudge'}</span></div>`;
    const u = (dui[i] = {
      root, jog: $('.jog', root), title: $('.t-title', root), artist: $('.t-artist', root), key: $('.t-key', root),
      el: $('.t-el', root), rem: $('.t-rem', root), bpm: $('.bpm-val', root), pv: $('.pitch-val', root),
      play: $('.play', root), cue: $('.cue', root), sync: $('.sync', root), angle: 0, tx: {},
    });
    u.jogCtx = u.jog.getContext('2d');
    u.glow = $('.beat-glow', root); u.loops = $$('.loop', root); u.pads = $$('.pad', root);
    const d = decks[i];
    u.play.addEventListener('pointerdown', (e) => { e.preventDefault(); actions.play(i, u.play); });
    u.cue.addEventListener('pointerdown', (e) => { e.preventDefault(); u.cue.setPointerCapture(e.pointerId); actions.cueDown(i, u.cue); });
    u.cue.addEventListener('pointerup', () => actions.cueUp(i));
    u.cue.addEventListener('pointercancel', () => actions.cueUp(i));
    u.sync.addEventListener('pointerdown', (e) => { e.preventDefault(); actions.sync(i); });
    $$('.loop', root).forEach((b) => b.addEventListener('pointerdown', (e) => { e.preventDefault(); actions.loop(i, +b.dataset.b, b); }));
    $('.exit', root).addEventListener('pointerdown', (e) => { e.preventDefault(); actions.exitLoop(i); });
    $$('.pad', root).forEach((p) => {
      p.addEventListener('pointerdown', (e) => { if (e.button === 2) return; e.preventDefault(); actions.pad(i, +p.dataset.k, p, e.shiftKey); });
      p.addEventListener('contextmenu', (e) => { e.preventDefault(); actions.pad(i, +p.dataset.k, p, true); });
    });
    u.pitch = new UI.Fader($('.pitch-fader', root), {
      value: 0.5, def: 0.5, label: 'Deck ' + 'AB'[i] + ' pitch',
      onInput: (v) => { const t = (v - 0.5) * 2 * d.range; d.setPitch(Math.abs(t) < d.range * 0.012 ? 0 : t); },
    });
    $$('.bend', root).forEach((b) => {
      b.addEventListener('pointerdown', (e) => { e.preventDefault(); b.setPointerCapture(e.pointerId); d.setBend(+b.dataset.s * 0.06); });
      b.addEventListener('pointerup', () => d.setBend(0)); b.addEventListener('pointercancel', () => d.setBend(0));
    });
    $('.rng', root).addEventListener('click', (e) => { d.cycleRange(); e.target.textContent = '±' + Math.round(d.range * 100) + '%'; });
    // jog: nudge while playing, scrub when paused
    let drag = false;
    u.jog.addEventListener('pointerdown', (e) => { drag = true; u.jog.setPointerCapture(e.pointerId); u.jog.style.cursor = 'grabbing'; });
    u.jog.addEventListener('pointermove', (e) => {
      if (!drag || !d.track) return;
      if (d.playing) jogBend[i] = clamp(jogBend[i] + e.movementX * 0.006, -0.2, 0.2);
      else d.seek(d.pos + e.movementX * 0.012);
    });
    const up = () => { drag = false; u.jog.style.cursor = 'grab'; };
    u.jog.addEventListener('pointerup', up); u.jog.addEventListener('pointercancel', up);
    // drop an audio file on a deck
    root.addEventListener('dragover', (e) => e.preventDefault());
    root.addEventListener('drop', (e) => { e.preventDefault(); if (e.dataTransfer.files.length) importFiles(e.dataTransfer.files, i); });
  }

  function updateMeta(i) {
    const d = decks[i], u = dui[i], t = d.track;
    u.title.textContent = t.title; u.artist.textContent = t.artist; u.key.textContent = t.key;
    $$('.pad', u.root).forEach((p) => p.classList.toggle('set', !!d.hotcues[+p.dataset.k]));
  }
  function syncPlayBtn(i) { const u = dui[i]; u.play.classList.toggle('on', decks[i].playing); u.play.textContent = decks[i].playing ? '❚❚ PAUSE' : '▶ PLAY'; }
  const setTx = (u, key, el, val) => { if (u.tx[key] !== val) { u.tx[key] = val; el.textContent = val; } };

  function drawJog(i, dt) {
    const d = decks[i], u = dui[i], x = u.jogCtx, S = u.jog.width, R = S / 2, col = DECK_COL[i];
    x.clearRect(0, 0, S, S);
    const tr = d.track, pos = tr ? d.getPos() : 0, ph = tr && d.playing ? d.phase() : 1;
    const punch = Math.pow(1 - ph, 3);
    if (d.playing) u.angle += dt * d.rate * TAU * 0.5556;
    const arc = (r, a0, a1, w, c) => { x.beginPath(); x.arc(R, R, r, a0, a1); x.lineWidth = w; x.strokeStyle = c; x.stroke(); };
    // progress + loop + hot cue markers
    arc(R * 0.93, 0, TAU, S * 0.03, 'rgba(255,255,255,.1)');
    if (tr) {
      arc(R * 0.93, -Math.PI / 2, -Math.PI / 2 + (pos / tr.duration) * TAU, S * 0.03, col);
      if (d.loop) arc(R * 0.93, -Math.PI / 2 + (d.loop.start / tr.duration) * TAU, -Math.PI / 2 + (d.loop.end / tr.duration) * TAU + 0.03, S * 0.045, '#ffc400');
      d.hotcues.forEach((h, k) => { if (!h) return; const a = -Math.PI / 2 + (h.time / tr.duration) * TAU; x.beginPath(); x.arc(R + Math.cos(a) * R * 0.93, R + Math.sin(a) * R * 0.93, S * 0.022, 0, TAU); x.fillStyle = HOT_COL[k]; x.fill(); });
    }
    // beat LEDs
    const bib = tr && d.playing ? d.beatIndex(pos) % 4 : -1;
    for (let k = 0; k < 4; k++) {
      const a = -Math.PI / 2 + (k - 1.5) * 0.28 - Math.PI / 2 + Math.PI / 2;
      x.beginPath(); x.arc(R + Math.cos(a) * R * 0.8, R + Math.sin(a) * R * 0.8, S * 0.022, 0, TAU);
      x.fillStyle = k === bib ? (k === 0 ? '#fff' : col) : 'rgba(255,255,255,.12)'; x.fill();
      if (k === bib) { x.beginPath(); x.arc(R + Math.cos(a) * R * 0.8, R + Math.sin(a) * R * 0.8, S * (0.03 + 0.03 * punch), 0, TAU); x.fillStyle = col; x.globalAlpha = 0.35; x.fill(); x.globalAlpha = 1; }
    }
    // platter
    const pr = R * 0.7, g = x.createRadialGradient(R * 0.85, R * 0.8, 0, R, R, pr);
    g.addColorStop(0, '#2b3050'); g.addColorStop(1, '#0a0c18');
    x.beginPath(); x.arc(R, R, pr, 0, TAU); x.fillStyle = g; x.fill();
    x.lineWidth = 1.5; x.strokeStyle = 'rgba(255,255,255,.07)';
    for (let r = 0.3; r < 1; r += 0.12) { x.beginPath(); x.arc(R, R, pr * r, 0, TAU); x.stroke(); }
    x.strokeStyle = col; x.globalAlpha = 0.2 + 0.6 * punch; x.lineWidth = 4; x.beginPath(); x.arc(R, R, pr, 0, TAU); x.stroke(); x.globalAlpha = 1;
    x.save(); x.translate(R, R); x.rotate(u.angle);
    x.fillStyle = col; x.fillRect(-3, -pr * 0.95, 6, pr * 0.32);
    x.fillStyle = 'rgba(255,255,255,.05)'; x.beginPath(); x.moveTo(0, 0); x.arc(0, 0, pr, 0, 0.7); x.fill();
    x.restore();
    x.fillStyle = 'rgba(255,255,255,.85)'; x.font = '900 ' + S * 0.16 + 'px system-ui'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillText('AB'[i], R, R + 2);
  }

  // ---------------------------------------------------------------- mixer
  function buildMixer() {
    const root = $('#mixer');
    root.innerHTML = `
      <div class="mixer-chs">${[0, 1].map((i) => `
        <div class="ch" data-i="${i}"><div class="ch-h">CH ${'AB'[i]}</div>
          <div class="kgrid"><div class="k" data-b="hi"></div><div class="k" data-b="mid"></div><div class="k" data-b="low"></div><div class="k" data-b="filter"></div></div>
          <div class="ch-low"><canvas class="meter" width="28" height="208"></canvas><div class="chfader"></div></div></div>`).join('')}</div>
      <div class="xf"><span style="color:var(--a)">A</span><div id="xfader"></div><span style="color:var(--b)">B</span></div>
      <div class="fxrow"><button class="btn" id="fxEcho">ECHO <kbd>F</kbd></button><button class="btn" id="fxRev">REVERB <kbd>G</kbd></button><div id="fxWet"></div></div>
      <div class="sfx">${[['airhorn', 'AIRHORN', 'B'], ['laser', 'LASER', 'N'], ['siren', 'SIREN', 'V'], ['impact', 'IMPACT', 'C']].map(([k, n, key]) => `<button class="btn" data-k="${k}"><kbd>${key}</kbd>${n}</button>`).join('')}</div>`;
    $$('.ch', root).forEach((ch) => {
      const i = +ch.dataset.i, d = decks[i];
      $$('.k', ch).forEach((el) => {
        const band = el.dataset.b, isF = band === 'filter';
        mix.knobs[i][band] = new UI.Knob(el, {
          value: 0.5, def: 0.5, label: band.toUpperCase(),
          onInput: (v) => {
            if (isF) {
              const fv = Math.abs(v - 0.5) < 0.03 ? 0 : (v - 0.5) * 2; d.setFilter(fv);
              game.event({ type: 'filter', deck: i, value: fv });
            } else {
              const prev = mix.prev[i][band] ?? 0.5; mix.prev[i][band] = v; d.setEq(band, v);
              game.event({ type: 'eq', deck: i, band, value: v, prev });
            }
          },
        });
      });
      mix.faders[i] = new UI.Fader($('.chfader', ch), { value: d.vol, def: 0.85, label: 'Channel ' + 'AB'[i] + ' fader', onInput: (v) => d.setVol(v) });
      dui[i].meter = $('.meter', ch); dui[i].mctx = dui[i].meter.getContext('2d'); dui[i].level = 0;
    });
    mixerFaderXf = new UI.Fader($('#xfader'), {
      vertical: false, value: 0.5, def: 0.5, label: 'Crossfader',
      onInput: (v) => { eng.setCrossfader(v); game.event({ type: 'xfade', value: v }); },
    });
    mix.fxWet = new UI.Knob($('#fxWet'), { value: 0.6, def: 0.6, label: 'WET', onInput: (v) => eng.setFxWet(v) });
    $('#fxEcho').addEventListener('pointerdown', (e) => { e.preventDefault(); actions.fx('echo', e.currentTarget); });
    $('#fxRev').addEventListener('pointerdown', (e) => { e.preventDefault(); actions.fx('reverb', e.currentTarget); });
    $$('.sfx .btn', root).forEach((b) => b.addEventListener('pointerdown', (e) => { e.preventDefault(); actions.sfx(b.dataset.k, b); }));
  }

  function drawMeter(i) {
    const u = dui[i], x = u.mctx, W = u.meter.width, H = u.meter.height;
    const lv = decks[i].playing ? decks[i].level() : 0;
    u.level = Math.max(lv, u.level - 0.04);
    x.clearRect(0, 0, W, H);
    const n = 14, gap = 3, sh = (H - gap * (n - 1)) / n;
    for (let s = 0; s < n; s++) {
      const on = u.level * n > s;
      x.fillStyle = on ? (s > 11 ? '#ff4466' : s > 8 ? '#ffd24d' : '#3ddc84') : 'rgba(255,255,255,.07)';
      x.fillRect(0, H - (s + 1) * sh - s * gap, W, sh);
    }
  }

  // ---------------------------------------------------------------- library
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  let libSel = 0;
  function renderLibrary() {
    const tb = $('#lib tbody'); if (!tb) return;
    tb.innerHTML = '';
    tracks.forEach((t, n) => {
      const tr = document.createElement('tr');
      if (n === libSel) tr.classList.add('sel');
      if (decks && decks[0] && decks[0].track === t) tr.classList.add('onA');
      if (decks && decks[1] && decks[1].track === t) tr.classList.add('onB');
      tr.innerHTML = `<td class="num">${n + 1}</td><td><b>${esc(t.title)}</b>${t.genre ? ` <small class="genre">${esc(t.genre)}</small>` : ''}</td><td>${esc(t.artist)}</td><td class="num">${t.bpm.toFixed(1)}</td><td class="num">${t.key}</td><td class="num">${fmt(t.duration).replace(/\.\d$/, '')}</td><td><button class="ld a" data-d="0">→ A</button> <button class="ld b" data-d="1">→ B</button></td>`;
      tr.addEventListener('dblclick', () => { const i = decks && !decks[0].playing && decks[0].track !== t ? 0 : 1; loadTrack(i, t); });
      $$('.ld', tr).forEach((b) => b.addEventListener('click', () => loadTrack(+b.dataset.d, t)));
      tb.appendChild(tr);
    });
    $('#libStatus').textContent = tracks.length ? `${tracks.length} tracks` : 'Rendering tracks…';
  }
  function browse(delta) {
    if (!tracks.length || !delta) return;
    libSel = clamp(libSel + Math.sign(delta), 0, tracks.length - 1);
    renderLibrary();
    const row = $('#lib tbody tr.sel'); if (row) row.scrollIntoView({ block: 'nearest' });
  }
  // Everything the MIDI layer needs from the app, in one place.
  function midiApi() {
    const sfxIdx = { airhorn: 0, laser: 1, siren: 2, impact: 3 };
    return {
      eng, decks, game, actions, feed: (m, c) => game.ui.feed(m, c),
      el: {
        play: (i) => dui[i].play, cue: (i) => dui[i].cue, pad: (i, k) => dui[i].pads[k],
        loop: (i) => dui[i].loops[2], fx: (n) => $(n === 'echo' ? '#fxEcho' : '#fxRev'), sfx: (k) => $$('.sfx .btn')[sfxIdx[k]],
      },
      knob: (i, band) => mix.knobs[i][band], chfader: (i) => mix.faders[i], xfader: () => mixerFaderXf, fxWet: () => mix.fxWet,
      bend: (i, d) => { jogBend[i] = clamp(jogBend[i] + d, -0.2, 0.2); },
      browse, loadSelected: (i) => { if (tracks[libSel]) loadTrack(i, tracks[libSel]); },
    };
  }
  function loadTrack(i, t) {
    if (!started) return;
    if (decks[i].playing) { game.ui.feed(`Deck ${'AB'[i]} is playing — pause it before loading.`, 'info'); vis.popup('DECK ' + 'AB'[i] + ' IS LIVE', '#ff8a3d', null, null, 22); return; }
    decks[i].load(t);
  }
  async function importFiles(files, deckIdx) {
    for (const f of files) {
      try {
        const buf = await eng.ctx.decodeAudioData(await f.arrayBuffer());
        const { bpm, firstBeat } = Analysis.detectBpm(buf);
        const t = { id: 'file-' + tracks.length, title: f.name.replace(/\.[^.]+$/, ''), artist: 'Local file', bpm, key: '—', firstBeat, duration: buf.duration, buffer: buf, sections: [], synthetic: false };
        t.an = Analysis.analyze(buf); tracks.push(t); renderLibrary();
        game.ui.feed(`Imported "${t.title}" — detected ${bpm} BPM`, 'info');
        if (deckIdx !== undefined) loadTrack(deckIdx, t);
      } catch (e) { game.ui.feed(`Could not decode ${f.name}`, 'info'); }
    }
  }

  // ---------------------------------------------------------------- HUD / game UI
  function gameUI() {
    return {
      popup: (t, c, x, y, s) => vis.popup(t, c, x, y, s),
      pos: (el) => { if (!el || !el.getBoundingClientRect) return null; const r = el.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top - 8 }; },
      feed(msg, cls) {
        const ul = $('#feed'), li = document.createElement('li'); li.textContent = msg; li.className = cls || '';
        ul.prepend(li); while (ul.children.length > 6) ul.lastChild.remove();
      },
      toast(title, sub) {
        const t = document.createElement('div'); t.className = 'toast'; t.innerHTML = `<b>${title}</b><small>${sub}</small>`;
        $('#toasts').appendChild(t); setTimeout(() => t.classList.add('out'), 3800); setTimeout(() => t.remove(), 4300);
      },
      over(info) {
        const s = info.stats;
        $('#overStats').innerHTML = [['SCORE', info.score.toLocaleString() + (info.best ? ' 🏆' : '')], ['MAX COMBO', info.maxCombo], ['PERFECTS', s.perfect], ['CLEAN DROPS', s.drops], ['QUESTS', s.quests], ['BLEND TIME', Math.round(s.blendTime) + 's']]
          .map(([k, v]) => `<div><b>${v}</b><small>${k}</small></div>`).join('');
        $('#overScreen').hidden = false;
      },
      levelUp: () => buildLayerChips(),
    };
  }
  const hudCache = {};
  function hud(id, val, cls) { const el = $('#' + id); if (hudCache[id] !== val) { hudCache[id] = val; el.textContent = val; } if (cls !== undefined && el.dataset.c !== cls) { el.dataset.c = cls; el.className = cls; } }
  function renderHud() {
    hud('score', game.score.toLocaleString()); hud('hiscore', 'BEST ' + Math.max(game.prog.hiscore, game.score).toLocaleString());
    hud('combo', String(game.combo)); hud('mult', '×' + game.totalMult.toFixed(game.totalMult % 1 ? 1 : 0));
    hud('mood', game.mood); hud('lvl', String(game.level));
    $('#energyFill').style.width = game.energy.toFixed(1) + '%';
    $('#xpFill').style.width = (game.level >= 10 ? 100 : (game.xp / game.xpNeed) * 100).toFixed(1) + '%';
    hud('xpText', game.level >= 10 ? 'MAX LEVEL' : `${Math.floor(game.xp)} / ${game.xpNeed} XP`);
    const b = game.blend;
    const txt = { perfect: 'BLEND: PERFECT', good: 'BLEND: GOOD', ok: 'BLEND: DRIFTING', clash: '⚠ TRAIN WRECK', none: game.state === 'idle' ? 'PRESS PLAY' : '—' }[b.state];
    hud('blendState', txt + (b.state !== 'none' ? ` · ${b.bpmDiff.toFixed(1)} bpm · ${Math.round(b.errMs)}ms` : ''), b.state === 'perfect' || b.state === 'good' || b.state === 'clash' ? b.state : '');
    $('#assist').hidden = !game.assisted; $('#hypeBadge').hidden = !(game.hype > 0);
    if (game.hype > 0) $('#hypeBadge').textContent = `HYPE ×2 · ${Math.ceil(game.hype)}s`;
    // quests
    const sig = game.quests.map((q) => q.def.id + ':' + Math.floor(q.p * 10) + q.done).join('|') + Object.keys(game.prog.ach).length;
    if (hudCache.q !== sig) {
      hudCache.q = sig;
      $('#questList').innerHTML = game.quests.map((q) => {
        const pct = clamp(q.p / q.def.goal, 0, 1) * 100, shown = q.def.goal > 1 ? `${Math.min(q.def.goal, Math.floor(q.p))}/${q.def.goal}${q.def.unit}` : q.done ? '✓' : '';
        return `<div class="quest ${q.done ? 'done' : ''}"><b>${q.def.title}</b><span class="qn">${q.done ? '✓ DONE' : shown}</span><small>${q.def.desc}</small><div class="qbar"><i style="width:${pct}%"></i></div></div>`;
      }).join('');
      $('#achCount').textContent = `🏆 ${Object.keys(game.prog.ach).length}/${Object.keys(Game.ACH).length}`;
    }
  }

  function buildLayerChips() {
    const box = $('#layerChips'); box.innerHTML = '';
    for (const name of Object.keys(Visuals.UNLOCK)) {
      const need = Visuals.UNLOCK[name], locked = game.level < need;
      const b = document.createElement('button'); b.className = 'chip' + (locked ? ' locked' : ''); b.textContent = locked ? `🔒 ${name} L${need}` : name;
      b.setAttribute('aria-pressed', String(!locked && vis.layers[name])); b.title = locked ? `Unlocks at level ${need}` : 'Toggle ' + name;
      b.addEventListener('click', () => { if (game.level < need) { vis.popup(`Reach level ${need} to unlock`, '#ffd24d', null, null, 20); return; } vis.layers[name] = !vis.layers[name]; b.setAttribute('aria-pressed', String(vis.layers[name])); });
      box.appendChild(b);
    }
  }

  // ---------------------------------------------------------------- keyboard + global bindings
  function bindGlobal() {
    $('#btnSafe').setAttribute('aria-pressed', String(vis.safe));
    $('#btnSafe').addEventListener('click', (e) => { vis.safe = !vis.safe; e.currentTarget.setAttribute('aria-pressed', String(vis.safe)); });
    const venueBtn = $('#btnVenue');
    const cycleVenue = () => { const n = room.next(1); venueBtn.textContent = n + ' ▸'; try { localStorage.setItem('beatforge.venue', room.id); } catch (e) { /* ignore */ } vis.popup(n, '#ffffff', null, window.innerHeight * 0.3, 30); };
    venueBtn.textContent = room.v.name + ' ▸'; venueBtn.addEventListener('click', cycleVenue);
    $('#btnRoom').addEventListener('click', (e) => { vis.roomOn = !vis.roomOn; $('#room').hidden = !vis.roomOn; e.currentTarget.setAttribute('aria-pressed', String(vis.roomOn)); });
    const toggleShow = () => { const on = document.body.classList.toggle('showtime'); $('#btnShow').setAttribute('aria-pressed', String(on)); };
    $('#btnShow').addEventListener('click', toggleShow);
    $('#btnFree').addEventListener('click', (e) => { game.mode = game.mode === 'free' ? 'gig' : 'free'; e.currentTarget.setAttribute('aria-pressed', String(game.mode === 'free')); });
    $('#btnHelp').addEventListener('click', () => { $('#helpScreen').hidden = false; });
    $('#btnHelpClose').addEventListener('click', () => { $('#helpScreen').hidden = true; });
    $('#btnRetry').addEventListener('click', () => { game.restart(); $('#overScreen').hidden = true; });
    $('#btnKeep').addEventListener('click', () => { game.mode = 'free'; $('#btnFree').setAttribute('aria-pressed', 'true'); game.state = 'playing'; game.energy = 40; $('#overScreen').hidden = true; });
    $('#file').addEventListener('change', (e) => importFiles(e.target.files));

    const pad = (i, k) => $$('.pad', dui[i].root)[k];
    const map = {
      q: () => actions.play(0, dui[0].play), a: () => actions.cueDown(0, dui[0].cue), s: () => actions.sync(0),
      z: () => actions.loop(0, 4, $$('.loop', dui[0].root)[2]), x: () => actions.exitLoop(0),
      p: () => actions.play(1, dui[1].play), l: () => actions.cueDown(1, dui[1].cue), k: () => actions.sync(1),
      m: () => actions.loop(1, 4, $$('.loop', dui[1].root)[2]), ',': () => actions.exitLoop(1),
      f: () => actions.fx('echo', $('#fxEcho')), g: () => actions.fx('reverb', $('#fxRev')),
      b: () => actions.sfx('airhorn', $$('.sfx .btn')[0]), n: () => actions.sfx('laser', $$('.sfx .btn')[1]),
      v: () => actions.sfx('siren', $$('.sfx .btn')[2]), c: () => actions.sfx('impact', $$('.sfx .btn')[3]),
      h: toggleShow, t: cycleVenue,
    };
    ['1', '2', '3', '4'].forEach((key, k) => { map[key] = () => actions.pad(0, k, pad(0, k), false); });
    ['7', '8', '9', '0'].forEach((key, k) => { map[key] = () => actions.pad(1, k, pad(1, k), false); });
    const nudge = { w: [0, -1], e: [0, 1], i: [1, -1], o: [1, 1] };

    window.addEventListener('keydown', (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
      if (k === '?' || (k === '/' && e.shiftKey)) { $('#helpScreen').hidden = !$('#helpScreen').hidden; return; }
      if (k === 'Escape') { $('#helpScreen').hidden = true; return; }
      if (document.querySelector('.overlay:not([hidden])')) return;
      if (k === 'ArrowLeft' || k === 'ArrowRight') {
        if (document.activeElement && /slider/.test(document.activeElement.getAttribute('role') || '')) return;
        e.preventDefault(); actions.xfade(clamp(eng.xf + (k === 'ArrowLeft' ? -0.04 : 0.04), 0, 1)); return;
      }
      if (nudge[k]) { const [i, s] = nudge[k]; if (!e.repeat) actions.nudge(i, s * 0.06); return; }
      if (e.repeat || !map[k]) return;
      if (document.activeElement && /BUTTON/.test(document.activeElement.tagName) && (e.key === ' ' || e.key === 'Enter')) return;
      keysDown[k] = true; e.preventDefault(); map[k]();
    });
    window.addEventListener('keyup', (e) => {
      const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
      if (nudge[k]) { actions.nudge(nudge[k][0], 0); return; }
      if (k === 'a' && keysDown.a) actions.cueUp(0);
      if (k === 'l' && keysDown.l) actions.cueUp(1);
      delete keysDown[k];
    });
    window.addEventListener('blur', () => {
      actions.cueUp(0); actions.cueUp(1);
      for (const i of [0, 1]) { jogBend[i] = 0; if (decks[i]) decks[i].setBend(0); }
      for (const k in keysDown) delete keysDown[k];
    });
  }

  // ---------------------------------------------------------------- frame loop
  let last = 0, lastBeat = -1, frameN = 0;
  const spec = { buf: null };
  function frame(now) {
    requestAnimationFrame(frame); // schedule first so one bad frame can never freeze the booth
    const dt = Math.min(0.1, (now - last) / 1000); last = now;

    // jog bend decay
    for (let i = 0; i < 2; i++) {
      if (jogBend[i] !== 0) {
        jogBend[i] *= Math.exp(-dt * 5); if (Math.abs(jogBend[i]) < 0.002) jogBend[i] = 0;
        decks[i].setBend(jogBend[i]);
      }
    }

    // beat events from the loudest playing deck
    const live = decks.filter((d) => d.playing && d.track).sort((a, b) => b.audibility() - a.audibility());
    const master = live[0];
    if (master && master.audibility() > 0.1) {
      const bi = master.beatIndex(master.getPos());
      if (bi !== lastBeat) { lastBeat = bi; vis.kick(bi % 4 === 0 ? 1 : 0.65); if (bi % 4 === 0) vis.bar(); }
      eng.setEchoBeat(master.beatLenReal());
    }

    game.update(dt);

    for (let i = 0; i < 2; i++) {
      const d = decks[i], u = dui[i];
      rolls[i].draw(); overs[i].draw(); drawJog(i, dt); drawMeter(i);
      const pos = d.track ? d.getPos() : 0;
      setTx(u, 'el', u.el, fmt(pos)); setTx(u, 'rem', u.rem, '-' + fmt((d.track ? d.track.duration : 0) - pos));
      setTx(u, 'bpm', u.bpm, d.track ? (d.bpm * d.rate).toFixed(1) : '---.-');
      setTx(u, 'pv', u.pv, ((d.rate - 1) * 100 >= 0 ? '+' : '') + ((d.rate - 1) * 100).toFixed(1) + '%');
      u.pitch.set(0.5 + d.pitch / (2 * d.range), false);
      u.glow.style.opacity = d.playing ? Math.pow(1 - d.phase(), 3).toFixed(2) : '0';
      u.loops.forEach((b) => b.classList.toggle('on', !!d.loop && d.loop.beats === +b.dataset.b));
      u.sync.classList.toggle('on', game.blend.state === 'perfect' || (d.playing && game.blend.state === 'good'));
      u.pads.forEach((p) => p.classList.toggle('set', !!d.hotcues[+p.dataset.k]));
    }

    renderHud();
    Midi.update(); // controller LEDs

    if (!spec.buf) spec.buf = new Uint8Array(eng.analyser.frequencyBinCount);
    eng.analyser.getByteFrequencyData(spec.buf);
    const avg = (a, b) => { let s = 0; for (let i = a; i < b; i++) s += spec.buf[i]; return s / (b - a) / 255; };
    let section = '';
    if (master && master.track.sections) { const pp = master.getPos(), sec = master.track.sections.find((q) => pp >= q.start && pp < q.end); section = sec ? sec.name : ''; }
    if (vis.room && !((frameN = (frameN + 1) % 15))) $('#crowdCount').textContent = '👥 ' + Math.round(40 + vis.room.crowd * vis.room.v.density * 1400);
    vis.frame(dt, {
      section,
      spectrum: spec.buf, bass: avg(1, 6), mid: avg(6, 40), high: avg(40, 160),
      energy: game.energy, intensity: Math.max(0.12, (game.energy / 100) * (game.hype > 0 ? 1.25 : 1)),
      xf: eng.xf, level: game.level, playing: live.length > 0, hype: game.hype > 0,
    });
  }

  // ---------------------------------------------------------------- go
  $('#btnStart').addEventListener('click', start);
  boot().catch((e) => { $('#loadText').textContent = 'Failed to synthesise tracks: ' + e.message; console.error(e); });
})();
