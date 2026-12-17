// Game-logic regression tests (run with: npm test). Needs playwright + chromium.
const { chromium } = require('playwright');
const path = require('path');
const URL = 'file://' + path.resolve(__dirname, '../index.html');
(async () => {
  const b = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required'] });
  const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
  const errs = [];
  p.on('pageerror', (e) => errs.push('PAGEERROR: ' + e.message));
  let failed = 0;
  const ok = (name, cond, extra) => { if (!cond) failed++; console.log((cond ? 'PASS ' : 'FAIL ') + name + (extra !== undefined ? '  ' + JSON.stringify(extra) : '')); };
  await p.goto(URL + '?lvl=4');
  await p.waitForFunction(() => !document.querySelector('#btnStart').disabled, null, { timeout: 120000 });
  await p.click('#btnStart');
  await p.waitForTimeout(500);
  const ev = (f, a) => p.evaluate(f, a);

  // ?lvl= must not be persisted
  await ev(() => __bf.game.save());
  ok('?lvl hook is not written to storage', await ev(() => { const j = JSON.parse(localStorage.getItem('beatforge.v1') || '{}'); return !j.level || j.level === 1; }));

  // drop farming: looping across the drop boundary must pay out at most once
  const drops = await ev(async () => {
    const { decks, game, actions } = __bf;
    const t = decks[0].track, drop = t.sections.find((s) => s.name === 'DROP');
    decks[1].pause && decks[1].pause();
    decks[0].seek(drop.start - decks[0].beatLen * 2.1); decks[0].play();
    game.stats.drops = 0;
    decks[0].setLoop(4); // 4-beat loop straddles BUILD -> DROP
    await new Promise((r) => setTimeout(r, decks[0].beatLen * 1000 * 4 * 3.2));
    return game.stats.drops;
  });
  ok('looped drop boundary pays exactly once', drops === 1, drops);

  // sync with nothing playing must not trigger the score-halving assist
  const assisted = await ev(() => { const { decks, game, actions } = __bf; decks[0].pause(); decks[1].pause(); game.assistUntil = 0; actions.sync(0); return game.assisted; });
  ok('SYNC on stopped decks does not apply the assist penalty', assisted === false);

  // library escapes HTML in titles
  const injected = await ev(() => {
    const { tracks } = __bf; const t = Object.assign({}, tracks[0], { title: '<img src=x onerror="window.__xss=1">' });
    tracks.push(t); __bf.renderLibrary();
    return t.title;
  });
  ok('no script injected by track title', await ev(() => !window.__xss));

  // nudge is released on blur
  const bend = await ev(() => { const { actions, decks } = __bf; actions.nudge(0, 0.06); window.dispatchEvent(new Event('blur')); return decks[0].bend; });
  ok('blur clears a held nudge', !bend, bend);

  // room: venues cycle, the crowd follows the energy, and every venue draws without errors
  const room = await ev(async () => {
    const { room, game, decks } = __bf; const out = {};
    out.venues = []; for (let i = 0; i < Room.ORDER.length; i++) { out.venues.push(room.next(1)); await new Promise((r) => setTimeout(r, 300)); }
    decks[0].play(); game.energy = 5; await new Promise((r) => setTimeout(r, 4000)); out.low = room.crowd;
    game.energy = 95; await new Promise((r) => setTimeout(r, 4000)); out.high = room.crowd;
    out.people = room.people.length; out.genres = [...new Set(__bf.tracks.map((t) => t.genre))].length;
    return out;
  });
  ok('8 venues cycle through and back to the start', room.venues.length === 8 && new Set(room.venues).size === 8 && room.venues[7] === 'NEON CLUB', room.venues);
  ok('crowd grows with crowd energy', room.high > room.low + 0.2 && room.people > 100, { low: +room.low.toFixed(2), high: +room.high.toFixed(2), people: room.people });
  ok('library has 8 genres', room.genres >= 8, room.genres);

  console.log(errs.join('\n') || 'no page errors');
  await b.close();
  process.exit(failed || errs.length ? 1 : 0);
})();
