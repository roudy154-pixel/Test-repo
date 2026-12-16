const { chromium } = require('playwright');
const URL = 'file://' + require('path').resolve(__dirname, '../index.html');
(async () => {
  const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
  const errs = [];
  p.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  p.on('pageerror', e => errs.push('PAGEERROR: ' + e.message));
  // Fake Web MIDI: one DDJ-FLX4 input + output; hot-pluggable.
  await p.addInitScript(() => {
    const input = { id: 'in1', name: 'DDJ-FLX4', manufacturer: 'Pioneer DJ', type: 'input', state: 'connected', onmidimessage: null };
    const sent = [];
    const output = { id: 'out1', name: 'DDJ-FLX4', manufacturer: 'Pioneer DJ', type: 'output', state: 'connected', send: (d) => sent.push(Array.from(d)) };
    const access = { inputs: new Map([['in1', input]]), outputs: new Map([['out1', output]]), onstatechange: null };
    navigator.requestMIDIAccess = async () => access;
    window.__midi = { sent, send: (...bytes) => input.onmidimessage && input.onmidimessage({ data: new Uint8Array(bytes) }), access, input };
  });
  await p.goto(URL);
  await p.waitForFunction(() => !document.querySelector('#btnStart').disabled, null, { timeout: 120000 });
  await p.click('#btnStart');
  await p.waitForTimeout(600);
  const m = (...b) => p.evaluate((b) => __midi.send(...b), b);
  const ev = (f, a) => p.evaluate(f, a);
  let failed = 0;
  const ok = (name, cond, extra) => { if (!cond) failed++; console.log((cond ? 'PASS ' : 'FAIL ') + name + (extra !== undefined ? '  ' + JSON.stringify(extra) : '')); };

  ok('recognised as FLX4', await ev(() => Midi.status === 'connected' && /FLX4/.test(Midi.name)), await ev(() => Midi.note));
  ok('header chip shows DDJ-FLX4', (await ev(() => document.querySelector('#btnMidi').textContent)).includes('DDJ-FLX4'));

  // transport
  await m(0x90, 0x0b, 0x7f); await m(0x90, 0x0b, 0x00);                  // deck A play
  await p.waitForTimeout(150);
  ok('play deck A', await ev(() => __bf.decks[0].playing));
  await m(0x91, 0x0b, 0x7f); await m(0x91, 0x0b, 0x00);                  // deck B play
  await p.waitForTimeout(150);
  ok('play deck B', await ev(() => __bf.decks[1].playing));

  // mixer
  await m(0xb6, 0x1f, 0x7f); await m(0xb6, 0x3f, 0x7f);                  // crossfader fully right (14-bit)
  ok('crossfader right', await ev(() => __bf.eng.xf > 0.99), await ev(() => __bf.eng.xf));
  await m(0xb6, 0x1f, 0x00); await m(0xb6, 0x3f, 0x00);
  ok('crossfader left', await ev(() => __bf.eng.xf < 0.01));
  await m(0xb0, 0x0f, 0x00);                                              // deck A low EQ kill
  ok('EQ low kill deck A', await ev(() => __bf.decks[0].eq.low < 0.01), await ev(() => __bf.decks[0].eq.low));
  await m(0xb0, 0x0f, 0x40);
  ok('EQ centre snaps flat', await ev(() => __bf.decks[0].eq.low === 0.5));
  await m(0xb1, 0x07, 0x7f);
  ok('EQ high deck B', await ev(() => __bf.decks[1].eq.hi > 0.99));
  await m(0xb1, 0x13, 0x20);
  ok('channel fader deck B', await ev(() => Math.abs(__bf.decks[1].vol - 32 / 127) < 0.01), await ev(() => __bf.decks[1].vol));
  await m(0xb6, 0x17, 0x00);                                              // filter deck A full left
  ok('filter deck A low-pass', await ev(() => __bf.decks[0].filter < -0.9), await ev(() => __bf.decks[0].filter));
  await m(0xb6, 0x17, 0x40);

  // tempo fader, 14-bit
  await m(0xb0, 0x00, 0x7f); await m(0xb0, 0x20, 0x7f);
  const slow = await ev(() => __bf.decks[0].pitch);
  await m(0xb0, 0x00, 0x00); await m(0xb0, 0x20, 0x00);
  const fast = await ev(() => __bf.decks[0].pitch);
  ok('tempo fader spans range', Math.abs(slow) > 0.07 && Math.abs(fast) > 0.07 && slow * fast < 0, { rawMax: slow, rawMin: fast });
  await ev(() => { Midi.opts.invertTempo = true; });
  await m(0xb0, 0x00, 0x00); await m(0xb0, 0x20, 0x00);
  ok('invert tempo flips direction', await ev(() => __bf.decks[0].pitch) * fast < 0);
  await ev(() => { Midi.opts.invertTempo = false; });
  await m(0xb0, 0x00, 0x40); await m(0xb0, 0x20, 0x00);
  ok('tempo centre detent -> 0%', await ev(() => __bf.decks[0].pitch === 0));

  // pads
  await m(0x97, 0x02, 0x7f); await m(0x97, 0x02, 0x00);                   // hot cue C (DROP)
  await p.waitForTimeout(200);
  ok('hot cue pad jumps deck A to DROP', await ev(() => Math.abs(__bf.decks[0].getPos() - __bf.decks[0].hotcues[2].time) < 1.5), await ev(() => __bf.decks[0].getPos()));
  await m(0x97, 0x12, 0x7f); await m(0x97, 0x12, 0x00);                   // beat-loop pad 3 -> 1... index 2 => 1 beat
  await p.waitForTimeout(100);
  ok('beat-loop pad engages loop', await ev(() => !!__bf.decks[0].loop), await ev(() => __bf.decks[0].loop && __bf.decks[0].loop.beats));
  await m(0x90, 0x4d, 0x7f); await m(0x90, 0x4d, 0x00);                   // 4-beat button
  await p.waitForTimeout(100);
  ok('4-beat button sets 4-beat loop', await ev(() => __bf.decks[0].loop && __bf.decks[0].loop.beats === 4), await ev(() => __bf.decks[0].loop && __bf.decks[0].loop.beats));
  await m(0x90, 0x4d, 0x7f); await m(0x90, 0x4d, 0x00);
  ok('4-beat button again exits loop', await ev(() => __bf.decks[0].loop === null));
  await m(0x99, 0x00, 0x7f); await m(0x99, 0x00, 0x00);                   // shift + pad 1 = clear
  ok('shift+pad clears hot cue', await ev(() => __bf.decks[0].hotcues[0] === null));
  await m(0x97, 0x04, 0x7f);
  ok('lower pad row fires sampler (no crash)', true);

  // jog
  await m(0x91, 0x0b, 0x7f); await m(0x91, 0x0b, 0x00);                   // pause B
  await m(0x91, 0x36, 0x7f);                                              // touch B jog
  const p0 = await ev(() => __bf.decks[1].getPos());
  for (let i = 0; i < 20; i++) await m(0xb1, 0x22, 0x40 + 5);
  await m(0x91, 0x36, 0x00);
  const p1 = await ev(() => __bf.decks[1].getPos());
  ok('jog scrubs a paused, touched deck', p1 > p0 + 0.1, { p0, p1 });
  await m(0xb0, 0x21, 0x40 + 10);
  await p.waitForTimeout(50);
  ok('jog side bends playing deck', await ev(() => Math.abs(__bf.decks[0].bend) > 0.001), await ev(() => __bf.decks[0].bend));

  // browse + load
  await m(0xb6, 0x40, 0x01); await m(0xb6, 0x40, 0x01);
  ok('browse knob moves library cursor', (await ev(() => document.querySelector('#lib tr.sel td').textContent)) === '3');
  await m(0x91, 0x0b, 0x7f); await m(0x91, 0x0b, 0x00);                   // ensure B paused (was paused already? toggle)
  await ev(() => __bf.decks[1].pause());
  await m(0x96, 0x47, 0x7f); await m(0x96, 0x47, 0x00);                   // load -> deck B
  ok('load button loads selected track into B', await ev(() => __bf.decks[1].track.title === __bf.tracks[2].title), await ev(() => __bf.decks[1].track.title));

  // LEDs
  await p.waitForTimeout(300);
  const sent = await ev(() => __midi.sent);
  const has = (a) => sent.some((x) => x[0] === a[0] && x[1] === a[1] && x[2] === a[2]);
  ok('LED: play A lit', has([0x90, 0x0b, 127]), sent.length + ' msgs');
  ok('LED: hot-cue pad lit on deck B', sent.some((x) => x[0] === 0x98 && x[2] === 127));

  // monitor + learn
  ok('monitor logged messages', (await ev(() => Midi.logLines.length)) > 5);
  await p.click('#btnMidi');
  ok('panel open', await ev(() => !document.querySelector('#midiScreen').hidden));
  await p.screenshot({ path: 'midi.png' });
  await p.selectOption('#learnSel', 'sync:0:');
  await p.click('#learnBtn');
  await m(0x90, 0x50, 0x7f);                                              // arbitrary new button
  ok('learn binds new control', await ev(() => !!Midi.map['note:0:80'] && Midi.map['note:0:80'].action === 'sync'));
  ok('learn removed the old sync binding', await ev(() => !Midi.map['note:0:88']));
  await p.click('#midiClose');
  await ev(() => __bf.decks[1].pause());
  const hadTempo = await ev(() => { __bf.decks[0].setPitch(0.03); return __bf.decks[0].pitch; });
  await m(0x90, 0x50, 0x7f); await m(0x90, 0x50, 0x00);
  ok('learned button works (sync A to B)', await ev(() => Math.abs(__bf.decks[0].effBpm - __bf.decks[1].effBpm) < 0.2));
  await p.click('#btnMidi'); await p.click('#midiReset'); await p.click('#midiClose');
  ok('reset restores default map', await ev(() => !!Midi.map['note:0:88'] && !Midi.map['note:0:80']));

  // hot-unplug / replug
  await ev(() => { __midi.access.inputs.clear(); __midi.access.outputs.clear(); __midi.access.onstatechange(); });
  ok('unplug -> no device', await ev(() => Midi.status === 'none'));
  await ev(() => { __midi.access.inputs.set('in1', __midi.input); __midi.access.onstatechange(); });
  ok('replug -> connected again', await ev(() => Midi.status === 'connected'));
  await ev(() => { Midi.opts.invertTempo = true; Midi.save(); });
  ok('saved settings hold overrides only, not the whole default map', await ev(() => { const s = JSON.parse(localStorage.getItem('beatforge.midimap.v1')); return s.v === 2 && Object.keys(s.added).length === 0 && s.opts.invertTempo === true; }));
  console.log(errs.join('\n') || 'no page errors');
  await b.close();
  process.exit(failed || errs.length ? 1 : 0);
})();
