/* BEATFORGE — Web MIDI controller support (built for the Pioneer DJ DDJ-FLX4).
 *
 *  - Detects a "DDJ-FLX4" (or any DDJ-* controller) by port name, hot-plug aware.
 *  - Default mapping follows the DDJ-400 / FLX4 layout: transport, jog, tempo, 3-band EQ, filter, channel faders,
 *    crossfader, performance pads (hot cue / beat loop / sampler), browse + load, beat FX.
 *  - LED feedback for play / cue / sync / hot-cue pads.
 *  - MIDI monitor + MIDI-learn so any control can be re-bound in two clicks (saved in localStorage).
 *    The default table is written from the published controller layout and has NOT been verified on hardware here,
 *    so the monitor/learn tools are the safety net. */
(function (g) {
  'use strict';
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const HEX = (n) => n.toString(16).toUpperCase().padStart(2, '0');
  const LOOP_PADS = [0.25, 0.5, 1, 2, 4, 8, 16, 32];
  const SFX = ['airhorn', 'laser', 'siren', 'impact'];
  const STORE = 'beatforge.midimap.v1';

  // ---- action catalogue (drives both the default map and the learn dropdown) ----
  const ACTIONS = [];
  const add = (action, deck, arg, label, type, extra) => ACTIONS.push(Object.assign({ id: [action, deck, arg].join(':'), action, deck, arg, label, type }, extra));
  for (const d of [0, 1]) {
    const n = 'Deck ' + 'AB'[d] + ' · ';
    add('play', d, '', n + 'Play / pause', 'btn'); add('cue', d, '', n + 'Cue', 'btn'); add('sync', d, '', n + 'Sync', 'btn');
    for (let k = 0; k < 4; k++) add('hotcue', d, k, n + 'Hot cue ' + 'ABCD'[k], 'btn');
    for (let k = 0; k < 4; k++) add('hotcueclear', d, k, n + 'Clear hot cue ' + 'ABCD'[k], 'btn');
    for (const b of LOOP_PADS) add('loop', d, b, n + 'Loop ' + b + ' beat' + (b === 1 ? '' : 's'), 'btn');
    add('loopexit', d, '', n + 'Loop exit', 'btn');
    add('jog.touch', d, '', n + 'Jog touch', 'btn'); add('jog.side', d, '', n + 'Jog side (bend)', 'rel'); add('jog.top', d, '', n + 'Jog platter (scratch)', 'rel');
    add('tempo', d, '', n + 'Tempo fader', 'abs', { hires: true });
    add('eq.hi', d, '', n + 'EQ high', 'abs'); add('eq.mid', d, '', n + 'EQ mid', 'abs'); add('eq.low', d, '', n + 'EQ low', 'abs');
    add('filter', d, '', n + 'Filter', 'abs'); add('chfader', d, '', n + 'Channel fader', 'abs'); add('load', d, '', n + 'Load selected track', 'btn');
  }
  add('xfader', -1, '', 'Crossfader', 'abs', { hires: true });
  add('fxwet', -1, '', 'FX wet / depth', 'abs');
  add('fx', -1, 'echo', 'FX · Echo on/off', 'btn'); add('fx', -1, 'reverb', 'FX · Reverb on/off', 'btn');
  SFX.forEach((s) => add('sfx', -1, s, 'Sampler · ' + s, 'btn'));
  add('browse', -1, '', 'Browse (library cursor)', 'rel');
  const ACT = Object.fromEntries(ACTIONS.map((a) => [a.id, a]));

  function defaultMap() {
    const map = {};
    const bind = (type, ch, num, id, extra) => { const a = ACT[id]; map[type + ':' + ch + ':' + num] = Object.assign({ action: a.action, deck: a.deck, arg: a.arg, type: a.type, hires: a.hires }, extra); };
    for (const d of [0, 1]) {
      bind('note', d, 0x0b, 'play:' + d + ':'); bind('note', d, 0x0c, 'cue:' + d + ':'); bind('note', d, 0x58, 'sync:' + d + ':');
      bind('note', d, 0x4d, 'loop:' + d + ':4'); bind('note', d, 0x36, 'jog.touch:' + d + ':');
      bind('cc', d, 0x21, 'jog.side:' + d + ':'); bind('cc', d, 0x22, 'jog.top:' + d + ':');
      bind('cc', d, 0x00, 'tempo:' + d + ':');
      bind('cc', d, 0x07, 'eq.hi:' + d + ':'); bind('cc', d, 0x0b, 'eq.mid:' + d + ':'); bind('cc', d, 0x0f, 'eq.low:' + d + ':');
      bind('cc', d, 0x13, 'chfader:' + d + ':');
      bind('cc', 6, 0x17 + d, 'filter:' + d + ':');
      bind('note', 6, 0x46 + d, 'load:' + d + ':');
      for (let k = 0; k < 4; k++) {
        bind('note', 7 + d, k, 'hotcue:' + d + ':' + k);          // pad mode: hot cue
        bind('note', 9 + d, k, 'hotcueclear:' + d + ':' + k);     // shift + pad: clear
        bind('note', 7 + d, 4 + k, 'sfx:-1:' + SFX[k]);           // lower pad row: sampler
        bind('note', 7 + d, 0x30 + k, 'sfx:-1:' + SFX[k]);        // pad mode: sampler
      }
      LOOP_PADS.forEach((b, k) => bind('note', 7 + d, 0x10 + k, 'loop:' + d + ':' + b)); // pad mode: beat loop
    }
    bind('cc', 6, 0x1f, 'xfader:-1:'); bind('cc', 6, 0x40, 'browse:-1:');
    bind('cc', 4, 0x02, 'fxwet:-1:');
    bind('note', 4, 0x47, 'fx:-1:echo'); bind('note', 4, 0x4a, 'fx:-1:reverb');
    return map;
  }

  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  const Midi = {
    api: null, access: null, input: null, output: null, map: defaultMap(),
    status: 'idle', note: '', name: '', opts: { leds: true, invertTempo: false },
    msb: {}, lsbv: {}, touch: [false, false], logLines: [], learning: null, led: {}, total: 0,

    async init(api) {
      this.api = api;
      try { const s = JSON.parse(localStorage.getItem(STORE) || 'null'); if (s) { this.map = defaultMap(); if (s.map && !s.v) { this.map = s.map; } else { for (const k of s.removed || []) delete this.map[k]; Object.assign(this.map, s.added || {}); } Object.assign(this.opts, s.opts || {}); } } catch (e) { /* ignore */ }
      this.buildUI();
      await this.connect();
    },

    async connect() {
      if (!navigator.requestMIDIAccess) { this.setStatus('unsupported', 'Web MIDI is not available in this browser — use Chrome or Edge.'); return; }
      try {
        this.access = await navigator.requestMIDIAccess({ sysex: false });
        this.access.onstatechange = () => this.scan();
        this.scan();
      } catch (e) {
        this.setStatus('denied', 'MIDI permission was blocked. Allow MIDI access for this page (lock icon in the address bar) and press Retry.');
      }
    },

    scan() {
      if (!this.access) return;
      const ins = Array.from(this.access.inputs.values()), outs = Array.from(this.access.outputs.values());
      const flx = (p) => /DDJ[-\s_]?FLX\s?4/i.test(p.name || ''), ddj = (p) => /DDJ/i.test(p.name || '');
      this.inputs = ins;
      let inp = (this.userInputId && ins.find((i) => i.id === this.userInputId)) || ins.find(flx) || ins.find(ddj) || null;
      for (const i of ins) if (i !== inp) i.onmidimessage = null;
      if (inp && inp !== this.input) { this.input = inp; inp.onmidimessage = (e) => this.onMessage(e); this.led = {}; }
      if (!inp) this.input = null;
      this.output = inp ? (outs.find((o) => o.name === inp.name) || outs.find((o) => ddj(o) && ddj(inp))) || null : null;
      if (inp) {
        this.name = inp.name;
        const isFlx = flx(inp);
        this.setStatus('connected', (isFlx ? 'Recognised ' : 'Connected to ') + inp.name + (isFlx ? '' : ' (not an FLX4 — mapping may need MIDI-learn)') + (this.output ? ' · LEDs on' : ' · no LED output found'));
      } else this.setStatus('none', ins.length ? 'No DDJ controller found. Other MIDI inputs: ' + ins.map((i) => i.name).join(', ') : 'No MIDI device found. Plug in the DDJ-FLX4 (USB) and it will connect automatically.');
      this.renderPanel();
    },

    setStatus(s, note) {
      this.status = s; this.note = note;
      const chip = document.getElementById('btnMidi');
      if (chip) {
        chip.textContent = s === 'connected' ? '🎛 ' + (/FLX4/i.test(this.name) ? 'DDJ-FLX4' : this.name) : '🎛 MIDI';
        chip.classList.toggle('on', s === 'connected'); chip.title = note;
      }
      if (this.api && this.api.feed) this.api.feed(note, 'info');
    },

    // ---------------------------------------------------------------- incoming messages
    onMessage(ev) {
      const d = ev.data; if (!d || d.length < 2) return;
      const st = d[0]; if (st >= 0xf0) return;
      const t = st & 0xf0, ch = st & 0x0f, num = d[1], val = d.length > 2 ? d[2] : 0;
      let kind;
      if (t === 0x90) kind = val > 0 ? 'note' : 'noteoff'; else if (t === 0x80) kind = 'noteoff'; else if (t === 0xb0) kind = 'cc'; else return;
      this.total++;
      const key = (kind === 'cc' ? 'cc' : 'note') + ':' + ch + ':' + num;
      let b = this.map[key];
      if (kind === 'cc' && !b && num >= 0x20 && num < 0x40) { // LSB of a 14-bit control
        const mk = 'cc:' + ch + ':' + (num - 0x20), mb = this.map[mk];
        if (mb && mb.hires) { this.lsbv[mk] = val; this.logMsg(d, kind, ch, num, val, mb, true); this.dispatchAbs(mb, (((this.msb[mk] || 0) << 7) | val) / 16383); return; }
      }
      const fineOfMapped = kind === 'cc' && !b && num >= 0x20 && num < 0x40 && this.map['cc:' + ch + ':' + (num - 0x20)];
      if (!fineOfMapped) this.logMsg(d, kind, ch, num, val, b); // hide the 14-bit fine byte of a mapped control
      if (this.learning) { if (kind !== 'noteoff') this.finishLearn(kind === 'cc' ? 'cc' : 'note', ch, num); return; }
      if (!b || !this.api) return;
      try {
        if (b.type === 'btn') { const press = kind === 'note' || (kind === 'cc' && val > 0); this.button(b, press); }
        else if (b.type === 'abs') {
          if (kind !== 'cc') return;
          if (b.hires) { this.msb[key] = val; this.dispatchAbs(b, ((val << 7) | (this.lsbv[key] || 0)) / 16383); }
          else this.dispatchAbs(b, val / 127);
        } else if (b.type === 'rel') this.relative(b, val);
      } catch (e) { console.error('MIDI handler error', e); }
    },

    button(b, press) {
      const a = this.api, d = b.deck;
      switch (b.action) {
        case 'play': if (press) a.actions.play(d, a.el.play(d)); break;
        case 'cue': press ? a.actions.cueDown(d, a.el.cue(d)) : a.actions.cueUp(d); break;
        case 'sync': if (press) a.actions.sync(d); break;
        case 'hotcue': if (press) a.actions.pad(d, +b.arg, a.el.pad(d, +b.arg), false); break;
        case 'hotcueclear': if (press) a.actions.pad(d, +b.arg, a.el.pad(d, +b.arg), true); break;
        case 'loop': if (press) a.actions.loop(d, +b.arg, a.el.loop(d)); break;
        case 'loopexit': if (press) a.actions.exitLoop(d); break;
        case 'jog.touch': this.touch[d] = press; break;
        case 'fx': if (press) a.actions.fx(b.arg, a.el.fx(b.arg)); break;
        case 'sfx': if (press) a.actions.sfx(b.arg, a.el.sfx(b.arg)); break;
        case 'load': if (press) a.loadSelected(d); break;
        default: break;
      }
    },

    relative(b, val) {
      const a = this.api, d = b.deck;
      if (b.action === 'browse') { a.browse(val < 64 ? val : val - 128); return; }
      const delta = val - 64, deck = a.decks[d];
      if (b.action === 'jog.side') a.bend(d, delta * 0.004);
      else if (b.action === 'jog.top') {
        if (!deck.track) return;
        if (!deck.playing && this.touch[d]) deck.seek(deck.getPos() + delta * 0.002);       // scrub a stopped deck
        else if (deck.playing && this.touch[d]) a.bend(d, delta * 0.006);                   // hold + turn = hard bend
        else a.bend(d, delta * 0.004);                                                      // top ring = gentle bend
      }
    },

    dispatchAbs(b, v) {
      const a = this.api, d = b.deck, snap = (x) => (Math.abs(x - 0.5) < 0.02 ? 0.5 : x);
      switch (b.action) {
        case 'eq.hi': a.knob(d, 'hi').set(snap(v), true); break;
        case 'eq.mid': a.knob(d, 'mid').set(snap(v), true); break;
        case 'eq.low': a.knob(d, 'low').set(snap(v), true); break;
        case 'filter': a.knob(d, 'filter').set(snap(v), true); break;
        case 'chfader': a.chfader(d).set(v, true); break;
        case 'xfader': a.xfader().set(v, true); break;
        case 'fxwet': a.fxWet().set(v, true); break;
        case 'tempo': {
          const dk = a.decks[d], t = (this.opts.invertTempo ? 1 - v : v) - 0.5;       // raw 0 = fader at the top
          const p = t * 2 * dk.range; dk.setPitch(Math.abs(p) < dk.range * 0.012 ? 0 : p); break;
        }
        default: break;
      }
    },

    // ---------------------------------------------------------------- LED feedback (diff-based)
    update() {
      const a = this.api;
      if (!this.output || !this.opts.leds || !a) return;
      const want = {};
      a.decks.forEach((d, i) => {
        const other = a.decks[1 - i], bl = a.game.blend.state;
        want['90:' + i + ':' + 0x0b] = d.playing ? 127 : 0;
        want['90:' + i + ':' + 0x0c] = d.track && ((!d.playing && Math.abs(d.pos - d.cue) < 0.05) || d.previewing) ? 127 : 0;
        want['90:' + i + ':' + 0x58] = d.playing && other.playing && (bl === 'perfect' || bl === 'good') ? 127 : 0;
        for (let k = 0; k < 4; k++) want['90:' + (7 + i) + ':' + k] = d.hotcues[k] ? 127 : 0;
      });
      for (const k in want) {
        if (this.led[k] === want[k]) continue;
        this.led[k] = want[k];
        const [s, c, n] = k.split(':').map(Number);
        try { this.output.send([(s === 90 ? 0x90 : 0xb0) | c, n, want[k]]); } catch (e) { /* port closed */ }
      }
    },
    clearLeds() { if (!this.output) return; for (const k in this.led) if (this.led[k]) { const [, c, n] = k.split(':').map(Number); try { this.output.send([0x90 | c, n, 0]); } catch (e) { /* ignore */ } } this.led = {}; },

    // ---------------------------------------------------------------- learn / persistence
    save() {
      // store only the user's overrides on top of the built-in defaults, so default-map fixes still reach everyone
      const def = defaultMap(), added = {}, removed = [];
      for (const k in this.map) if (JSON.stringify(this.map[k]) !== JSON.stringify(def[k])) added[k] = this.map[k];
      for (const k in def) if (!this.map[k]) removed.push(k);
      try { localStorage.setItem(STORE, JSON.stringify({ v: 2, added, removed, opts: this.opts })); } catch (e) { /* ignore */ }
    },
    startLearn(id) { this.learning = id; this.renderPanel(); },
    finishLearn(kind, ch, num) {
      const a = ACT[this.learning], key = kind + ':' + ch + ':' + num;
      for (const k of Object.keys(this.map)) { const m = this.map[k]; if (m.action === a.action && m.deck === a.deck && String(m.arg) === String(a.arg)) delete this.map[k]; }
      this.map[key] = { action: a.action, deck: a.deck, arg: a.arg, type: a.type, hires: a.hires };
      this.save();
      if (this.api && this.api.feed) this.api.feed(`Bound ${a.label} → ${kind.toUpperCase()} ch${ch + 1} 0x${HEX(num)}`, 'info');
      this.learning = null; this.renderPanel();
    },
    resetMap() { this.map = defaultMap(); try { localStorage.removeItem(STORE); } catch (e) { /* ignore */ } this.save(); this.renderPanel(); },

    // ---------------------------------------------------------------- UI: header chip + monitor / learn panel
    logMsg(d, kind, ch, num, val, b, lsb) {
      const label = b ? (ACT[[b.action, b.deck, b.arg].join(':')] || { label: b.action }).label + (lsb ? ' (fine)' : '') : '— unmapped';
      const text = `${Array.from(d).map(HEX).join(' ')}   ${kind === 'cc' ? 'CC' : 'NOTE'} ch${ch + 1} 0x${HEX(num)} = ${val}   ${b ? '→ ' : ''}${label}`;
      this.logLines.unshift(text); if (this.logLines.length > 24) this.logLines.pop();
      if (this.panelOpen) this.renderLog();
    },
    buildUI() {
      const chip = document.createElement('button');
      chip.className = 'chip'; chip.id = 'btnMidi'; chip.textContent = '🎛 MIDI'; chip.title = 'Controller setup';
      chip.addEventListener('click', () => this.togglePanel(true));
      const anchor = document.getElementById('btnShow');
      anchor.parentNode.insertBefore(chip, anchor);
      const ov = document.createElement('div');
      ov.id = 'midiScreen'; ov.className = 'overlay'; ov.hidden = true;
      ov.innerHTML = `<div class="card wide midi">
        <h2>🎛 Controller <small id="midiState"></small></h2>
        <p id="midiNote" class="small"></p>
        <div class="row">
          <label class="small">Input <select id="midiIn"></select></label>
          <label class="small"><input type="checkbox" id="midiLed"> LED feedback</label>
          <label class="small" title="Flip if the tempo faders feel backwards"><input type="checkbox" id="midiInv"> Invert tempo faders</label>
          <button class="btn sm" id="midiRetry">Retry / rescan</button>
        </div>
        <div class="row" id="audioRow"><label class="small">Audio output <select id="audioOut"></select></label><span class="small" id="audioNote"></span></div>
        <h3>Live monitor <small id="midiCount"></small></h3>
        <pre id="midiLog" class="midilog">Move a knob or press a button on the controller…</pre>
        <h3>MIDI learn</h3>
        <div class="row"><select id="learnSel"></select><button class="btn sm" id="learnBtn">Learn</button><button class="btn sm" id="midiReset">Reset mapping</button><span id="learnNote" class="small"></span></div>
        <button id="midiClose" class="big small-btn">Close</button></div>`;
      document.body.appendChild(ov);
      const q = (s) => ov.querySelector(s);
      q('#midiClose').addEventListener('click', () => this.togglePanel(false));
      q('#midiRetry').addEventListener('click', () => (this.access ? this.scan() : this.connect()));
      q('#midiLed').addEventListener('change', (e) => { this.opts.leds = e.target.checked; if (!e.target.checked) this.clearLeds(); this.led = {}; this.save(); });
      q('#midiInv').addEventListener('change', (e) => { this.opts.invertTempo = e.target.checked; this.save(); });
      q('#midiIn').addEventListener('change', (e) => { this.userInputId = e.target.value; this.input = null; this.scan(); });
      q('#midiReset').addEventListener('click', () => this.resetMap());
      q('#learnBtn').addEventListener('click', () => { this.learning ? ((this.learning = null), this.renderPanel()) : this.startLearn(q('#learnSel').value); });
      const sel = q('#learnSel');
      sel.innerHTML = ACTIONS.map((a) => `<option value="${a.id}">${a.label}</option>`).join('');
      q('#audioOut').addEventListener('change', async (e) => { try { await this.api.eng.ctx.setSinkId(e.target.value); } catch (err) { q('#audioNote').textContent = 'Could not switch output: ' + err.message; } });
      window.addEventListener('keydown', (e) => { if (e.key === 'Escape' && this.panelOpen) this.togglePanel(false); });
    },
    togglePanel(open) {
      this.panelOpen = open; document.getElementById('midiScreen').hidden = !open;
      if (open) { this.renderPanel(); this.populateAudio(); }
      else if (this.learning) { this.learning = null; }
    },
    renderPanel() {
      const ov = document.getElementById('midiScreen'); if (!ov) return;
      const q = (s) => ov.querySelector(s);
      q('#midiState').textContent = { connected: '● connected', none: '○ no device', denied: '✕ blocked', unsupported: '✕ unsupported', idle: '…' }[this.status];
      q('#midiState').className = this.status;
      q('#midiNote').textContent = this.note;
      const ins = this.inputs || [];
      q('#midiIn').innerHTML = ins.length ? ins.map((i) => `<option value="${esc(i.id)}" ${this.input && i.id === this.input.id ? 'selected' : ''}>${esc(i.name)}</option>`).join('') : '<option>(none)</option>';
      q('#midiLed').checked = !!this.opts.leds; q('#midiInv').checked = !!this.opts.invertTempo;
      q('#learnBtn').textContent = this.learning ? 'Cancel' : 'Learn';
      q('#learnNote').textContent = this.learning ? 'Now press the button / move the control on your controller…' : '';
      this.renderLog();
    },
    renderLog() {
      const ov = document.getElementById('midiScreen'); if (!ov) return;
      ov.querySelector('#midiLog').textContent = this.logLines.length ? this.logLines.join('\n') : 'Move a knob or press a button on the controller…';
      ov.querySelector('#midiCount').textContent = this.total ? `(${this.total} messages)` : '';
    },
    async populateAudio() {
      const ov = document.getElementById('midiScreen'), sel = ov.querySelector('#audioOut'), note = ov.querySelector('#audioNote');
      if (!this.api || !this.api.eng.ctx.setSinkId || !navigator.mediaDevices) { ov.querySelector('#audioRow').hidden = true; return; }
      try {
        const devs = (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === 'audiooutput');
        sel.innerHTML = '<option value="">System default</option>' + devs.filter((d) => d.deviceId !== 'default').map((d, i) => `<option value="${esc(d.deviceId)}">${esc(d.label || 'Output ' + (i + 1))}</option>`).join('');
        const flx = devs.find((d) => /DDJ|FLX4/i.test(d.label));
        note.textContent = flx ? `Found "${flx.label}" — select it to play through the controller's outputs.` : 'Pick the DDJ-FLX4 to send master out through the controller (names appear once audio permission is granted).';
      } catch (e) { note.textContent = ''; }
    },
  };

  Midi.ACTIONS = ACTIONS; Midi.defaultMap = defaultMap;
  g.Midi = Midi;
})(window);
