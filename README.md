# BEATFORGE — DJ Crowd Control

A playable DJ-booth prototype in the style of Rekordbox, with extra visual effects and game mechanics.
Pure HTML/CSS/JS + Web Audio: no build step, no dependencies, no audio files, works offline.

## Run it

Open `index.html` in a recent Chrome / Edge / Firefox (double-click is fine), wait ~8 s while ten tracks are
synthesised, then click **ENTER THE BOOTH**. Use `?lvl=4` in the URL to unlock every visual layer immediately.

Or serve it: `python3 -m http.server` and visit <http://localhost:8000>.

## Where this came from (and what it is not)

The request was to "reverse engineer" Rekordbox. This is **not** derived from Rekordbox's binaries, assets or code —
decompiling it would breach its licence and wasn't possible from the cloud session this was built in anyway.
It is a clean-room implementation of the *publicly visible workflow*: two decks, rolling 3-band waveforms with a beat
grid, full-track overviews, cue / hot cues, beat loops, tempo + phase sync, 3-band EQ, DJ filter, crossfader, FX
sends, a sampler and a track library with BPM / key. Everything is original code.

## DJ features

| Area | What's there |
| --- | --- |
| Decks | Play / pause, CUE (set, return, hold-to-preview), 4 hot cues (pre-set to INTRO / BUILD / DROP / BREAK), beat loops 1-2-4-8, pitch fader (±8/16/24/50%), nudge, jog scrub, SYNC (tempo + phase) |
| Waveforms | Rolling 3-band waveform (bass blue, mids orange, highs white) scaled to *real time* so matched decks line up, beat/bar grid, section labels, "DROP in 3.9 bars" countdown, overview with click-to-seek |
| Mixer | Per-channel Hi / Mid / Low (full kill) EQ, bipolar filter, channel faders + level meters, crossfader |
| FX | Beat-synced Echo, Reverb, wet knob, 4 synthesised sampler pads (airhorn, laser, siren, impact) |
| Library | 10 procedurally synthesised tracks in 8 styles — house, electro, techno, trance, **deep house (120), nu-disco (122), trap (140), drum & bass (172/174)** — each with intro / build / drop / break / build / drop) + **Open audio** / drag-and-drop of your own files with automatic BPM + beat-grid detection |

## The room (crowd + venues)

A camera view from the back of the crowd towards the stage sits under the header (toggle with **ROOM**; **SHOW** / `H` makes it full screen).
A few hundred silhouettes bounce on the beat, raise one or both hands as the crowd energy climbs, hold up glowing phones in the intro and breakdown,
do a wave when you land a PERFECT streak and jump on a clean drop. The room fills up with your crowd energy (the 👥 counter) and empties when you lose them.
Eight venues — **Neon Club, Warehouse, Festival, Rooftop, Beach Sunset, Forest Rave, Arena, Orbital** — change the stage, lights and crowd density. Switch with the venue chip or `T`; the choice is remembered.

## Visual effects

Reactive background: spectrum bars, radial spectrum ring, hex tunnel, lasers, embers/sparkles — hue follows the
crossfader and the crowd's energy (fire colours when it's hot). Beat-synced deck glow, pulsing jog LEDs and
waveform backlight. Event effects: shockwaves, particle bursts, confetti, screen shake, flash, strobe, RGB-split
glitch on a train wreck, floating rating popups. **SHOW** (`H`) fades the UI so the light show fills the screen.
**SAFE** (on by default if your OS asks for reduced motion) tones down flashing and shaking.

## Game: Crowd Control

* **Judge** – every pad, loop, FX and sampler hit (and starting a deck) is timed against the beat you can hear:
  PERFECT ≤40 ms, GREAT ≤80 ms, GOOD ≤140 ms, otherwise OFF BEAT.
* **Combo & multiplier** – ×1 → ×8; a bar of PERFECT blending also adds to it.
* **Blend meter** – with both decks audible it rates your beatmatch (perfect / good / drifting / **train wreck**).
  Using **SYNC** counts as assist: ×0.5 score for 30 s, so beatmatching by ear pays.
* **Crowd energy** – rises with skill; drains on clashes, dead air and 14 s+ of boredom. At 0 the crowd leaves
  (Free Play mode removes the fail state). Fill it for **HYPE MODE** (×2 for 10 s).
* **Drops** – land a track's DROP while the other deck is silent or its bass is killed for a *clean drop*; a
  muddy drop costs energy.
* **Quests** – three live at a time: beatmatch hold, bass swap, cue sniper, loop lord, filter sweep, FX fanatic,
  hype man, clean drops, 6 s+ smooth transition, streak machine.
* **Progression** – XP and levels (saved in `localStorage`); levels unlock lasers (2), hex tunnel (3), strobe + fire (4).
  Achievements, best score and level persist.

## Controls

| | Deck A | Deck B |
| --- | --- | --- |
| Play / Cue / Sync | `Q` / `A` / `S` | `P` / `L` / `K` |
| Hot cues | `1` `2` `3` `4` | `7` `8` `9` `0` |
| 4-beat loop / exit | `Z` / `X` | `M` / `,` |
| Nudge | `W` `E` | `I` `O` |

`←` `→` crossfader · `F` echo · `G` reverb · `B` `N` `V` `C` sampler · `H` light show · `?` help.
Mouse: drag knobs vertically (double-click resets), drag the jog to nudge (or scrub when paused), right-click or
Shift-click a hot cue to clear it, scroll a waveform to zoom.

## Pioneer DJ DDJ-FLX4 (and other DDJ controllers)

Plug the controller in over USB **before** loading the page, use **Chrome or Edge** (Firefox/Safari don't offer
Web MIDI the same way), and click *Allow* when the browser asks for MIDI access. The header chip turns into
**🎛 DDJ-FLX4** when it's recognised. Click it to open the controller panel.

Default mapping (per deck unless noted): Play, Cue (hold = preview), Sync, jog touch / platter (scrub when stopped
and touched, bend while playing) / side ring (bend), tempo fader (14-bit, centre detent), Hi/Mid/Low EQ, filter,
channel fader, crossfader, 4-beat loop button, performance pads (**Hot Cue** mode = hot cues A–D, lower row =
sampler; **Beat Loop** mode = loops ¼ … 32 beats; **Sampler** mode = sampler; **Shift + hot cue pad** = clear),
browse knob + Load buttons (pick a track, send it to a deck), Beat FX on/off + level. LEDs follow play, cue, sync
and hot-cue pads. The panel's **Audio output** list lets you send the master out through the controller's USB audio.

**Honest caveat:** the default table is written from the DDJ-400 / FLX4 MIDI layout and was only tested against a
simulated controller, not real hardware. If anything is off, open the panel: the **live monitor** shows every raw
message and what it resolved to, **MIDI learn** re-binds any action to whatever you touch next (saved in
`localStorage`), and **Invert tempo faders** fixes the common "slider feels backwards" case.
Faders jump to the hardware position when first touched (no soft-takeover).

## Code map

```
index.html         page shell
css/style.css      theme + layout
js/synth.js        procedural tracks (direct DSP into Float32Arrays — ~1 s per track)
js/analysis.js     3-band peaks, BPM + first-beat detection
js/engine.js       Web Audio decks, EQ, filter, crossfader, FX, sampler
js/waveform.js     rolling + overview waveform renderers
js/room.js         the room: venues, DJ booth, beams and the animated crowd
js/visuals.js      background + foreground effects
js/game.js         judging, energy, quests, XP, achievements
js/midi.js         Web MIDI: DDJ-FLX4 detection, mapping, LEDs, monitor + learn
js/app.js          UI wiring and the frame loop
```

`window.__bf` exposes the engine, decks, game and visuals for poking around in the console.

## Tests

```bash
npm install && npx playwright install chromium   # once
npm test                                          # game-logic + mock DDJ-FLX4 checks
```

## Known limitations

* Pitch changes speed *and* pitch (no key-lock).
* Loop and hot-cue jumps are sample-accurate to the browser's scheduling, not to a hardware clock.
* BPM detection assumes a steady tempo; generated tracks have exact grids.
