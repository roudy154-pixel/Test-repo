// Validátor scénáře: kontrola grafu uzlů + simulace tisíců náhodných průchodů přes skutečný reducer.
// Spuštění: npm run validate
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import { buildNodes, evalCond, visibleChoices, walkFlags, isUnlocked } from '../src/engine/storyEngine.js'
import { createGame } from '../src/engine/gameReducer.js'

const root = join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'data')
const read = (p) => JSON.parse(readFileSync(join(root, p), 'utf8'))

const config = read('config.json')
const wardrobe = read('wardrobe.json')
const achievements = read('achievements.json')
const reveals = read('reveals.json')
const files = (c) => ['ch1', 'ch2', 'ch3', 'ch4', 'epilogue'].map((f) => read(`story/${f}.${c}.json`))
const { nodes, entry } = buildNodes({ maja: files('maja'), peta: files('peta') })
const DATA = { nodes, entry, config, wardrobe, achievements, reveals }
const game = createGame(DATA)

const errors = []
const warnings = []
const err = (m) => errors.push(m)
const warn = (m) => warnings.push(m)

const MOODS = new Set(['neutral', 'smile', 'laugh', 'blush', 'nervous', 'surprised', 'think', 'wink'])
const SPEAKERS = new Set(['maja', 'peta', 'karel', 'kuba', 'tyna', 'narrator'])
const TYPES = new Set(['dialogue', 'narration', 'thought', 'phone', 'chapter', 'wardrobe', 'epilogue', 'branch'])
const BGS = new Set(['phone', 'room', 'pub', 'pubLate', 'street', 'river'])
const badgeIds = new Set(achievements.map((a) => a.id))
const itemIds = new Set(Object.values(wardrobe.characters).flatMap((c) => c.items.map((i) => i.id)))

// ---------- statické kontroly ----------
const setFlags = new Set()
const usedFlags = new Set()
for (const node of Object.values(nodes)) {
  const where = node.id
  if (!TYPES.has(node.type)) err(`${where}: neznámý typ "${node.type}"`)
  if (node.speaker && !SPEAKERS.has(node.speaker)) err(`${where}: neznámý speaker "${node.speaker}"`)
  if (node.mood && !MOODS.has(node.mood)) err(`${where}: neznámá nálada "${node.mood}"`)
  for (const m of Object.values(node.moods || {})) if (!MOODS.has(m)) err(`${where}: neznámá nálada "${m}" v moods`)
  if (node.bg && !BGS.has(node.bg)) err(`${where}: neznámé pozadí "${node.bg}"`)
  if (!['chapter', 'wardrobe', 'branch', 'epilogue'].includes(node.type) && !node.text) err(`${where}: prázdný text`)
  if (node.type === 'epilogue' && (!node.title || !node.text || !node.ending)) err(`${where}: epilog potřebuje title, text a ending`)
  if (node.type === 'epilogue' && !config.endings[node.ending]) err(`${where}: neznámý ending ${node.ending}`)
  if (node.type !== 'epilogue' && !node.next && !node.choices) err(`${where}: slepá ulička (žádné next ani choices)`)
  if (node.next && !nodes[node.next]) err(`${where}: next -> neexistující uzel ${node.next}`)
  for (const b of node.branch || []) if (!nodes[b.next]) err(`${where}: branch -> neexistující uzel ${b.next}`)
  const ids = new Set()
  for (const c of node.choices || []) {
    if (ids.has(c.id)) err(`${where}: duplicitní choice id ${c.id}`)
    ids.add(c.id)
    if (!c.label) err(`${where}/${c.id}: prázdný label`)
    if (!nodes[c.next]) err(`${where}/${c.id}: next -> neexistující uzel ${c.next}`)
    for (const f of c.flags || []) setFlags.add(f)
    if (c.badge && !badgeIds.has(c.badge)) err(`${where}/${c.id}: neznámý odznak ${c.badge}`)
    if (c.reveal && !reveals[c.reveal]) err(`${where}/${c.id}: neznámý reveal ${c.reveal}`)
    for (const f of walkFlags(c.requires)) usedFlags.add(f)
    for (const t of c.thread || []) if (!['me', 'them', 'sys'].includes(t.from)) err(`${where}/${c.id}: thread.from`)
  }
  if (node.choices && node.choices.length < 2) warn(`${where}: jen ${node.choices.length} volba`)
  if (node.choices && node.choices.filter((c) => !c.requires).length < 2) err(`${where}: méně než 2 volby bez podmínky`)
  for (const f of node.effects?.flags || []) setFlags.add(f)
  const eff = node.effects || {}
  for (const b of [].concat(eff.badge || [])) if (!badgeIds.has(b)) err(`${where}: neznámý odznak ${b}`)
  for (const r of [].concat(eff.reveal || [])) if (!reveals[r]) err(`${where}: neznámý reveal ${r}`)
  for (const m of node.messages || []) {
    if (!['them', 'sys', 'me'].includes(m.from)) err(`${where}: messages.from`)
    for (const f of walkFlags(m.if)) usedFlags.add(f)
  }
  for (const v of node.variants || []) for (const f of walkFlags(v.if)) usedFlags.add(f)
  for (const b of node.branch || []) for (const f of walkFlags(b.if)) usedFlags.add(f)
}
for (const f of usedFlags) if (!setFlags.has(f)) err(`Příznak "${f}" se používá v podmínce, ale nikde se nenastavuje`)
for (const a of achievements) if (a.rule?.story && !Object.values(nodes).some((n) => (n.choices || []).some((c) => c.badge === a.id) || [].concat(n.effects?.badge || []).includes(a.id))) err(`Odznak ${a.id} je „story“, ale scénář ho nikde neuděluje`)
for (const char of ['maja', 'peta']) {
  const w = wardrobe.characters[char]
  for (const cat of ['head', 'top', 'bottom', 'shoes']) {
    const list = w.items.filter((i) => i.cat === cat)
    const free = list.filter((i) => !i.unlock).length
    const locked = list.filter((i) => i.unlock).length
    if (free < 3 || free > 4) err(`${char}/${cat}: odemčených položek má být 3–4, je ${free}`)
    if (locked !== 2) err(`${char}/${cat}: zamčených položek mají být 2, je ${locked}`)
    if (!list.some((i) => i.unlock?.xp)) err(`${char}/${cat}: chybí XP zámek`)
    if (!list.some((i) => i.unlock?.completed)) err(`${char}/${cat}: chybí zámek „dohraj druhou postavu“`)
  }
  for (const id of Object.values(w.default)) if (!itemIds.has(id)) err(`${char}: výchozí outfit odkazuje na neznámou položku ${id}`)
}

// ---------- dosažitelnost ----------
for (const char of ['maja', 'peta']) {
  const seen = new Set()
  const stack = [entry[char]]
  while (stack.length) {
    const id = stack.pop()
    if (seen.has(id) || !nodes[id]) continue
    seen.add(id)
    const n = nodes[id]
    if (n.next) stack.push(n.next)
    for (const c of n.choices || []) stack.push(c.next)
    for (const b of n.branch || []) stack.push(b.next)
  }
  for (const n of Object.values(nodes)) if (n.char === char && !seen.has(n.id)) err(`${char}: uzel ${n.id} je nedosažitelný`)
}

// ---------- simulace ----------
const rand = (arr) => arr[Math.floor(Math.random() * arr.length)]
const RUNS = 4000
const report = {}
for (const char of ['maja', 'peta']) {
  const endings = {}
  const chem = []
  const chosen = new Set()
  const visited = new Set()
  let failed = 0
  let secretsMax = 0
  let maxSteps = 0
  for (let r = 0; r < RUNS; r++) {
    let s = game.initialState(null)
    // část her začíná s odemčenou druhou postavou a trochu XP, aby se pokryly i zámky
    if (r % 3 === 1) { s.global.completed.maja = s.global.completed.peta = true; s.global.xp = 300 }
    s = game.reducer(s, { type: 'START', char })
    let steps = 0
    while (steps++ < 500) {
      const node = nodes[s.run.nodeId]
      visited.add(node.id)
      if (node.type === 'epilogue') break
      if (node.type === 'wardrobe') {
        const items = wardrobe.characters[char].items
        for (const cat of ['head', 'top', 'bottom', 'shoes']) {
          const ok = items.filter((i) => i.cat === cat && isUnlocked(i, char, s.global, config))
          s = game.reducer(s, { type: 'SET_ITEM', id: rand(ok).id })
        }
        s = game.reducer(s, { type: 'SAVE_OUTFIT', advance: true })
        continue
      }
      if (node.choices) {
        const ctx = game.helpers.makeCtx(s)
        const vis = visibleChoices(node, ctx)
        if (!vis.length) { err(`${char}: žádná viditelná volba v ${node.id}`); break }
        const c = rand(vis)
        chosen.add(`${node.id}:${c.id}`)
        s = game.reducer(s, { type: 'CHOOSE', id: c.id })
      } else {
        s = game.reducer(s, { type: 'ADVANCE' })
      }
    }
    maxSteps = Math.max(maxSteps, steps)
    const last = nodes[s.run.nodeId]
    if (last.type !== 'epilogue') { failed++; continue }
    endings[last.ending] = (endings[last.ending] || 0) + 1
    chem.push(s.run.chemistry)
    secretsMax = Math.max(secretsMax, s.run.secrets)
    if (!s.global.completed[char]) err(`${char}: dohrání se nezapsalo`)
  }
  if (failed) err(`${char}: ${failed} průchodů nedošlo do epilogu`)
  for (const e of Object.keys(config.endings)) if (!endings[e]) err(`${char}: ending "${e}" se nikdy nepodařilo dosáhnout`)
  for (const n of Object.values(nodes)) if (n.char === char && n.type !== 'branch' && !visited.has(n.id)) warn(`${char}: uzel ${n.id} se v simulaci nenavštívil`)
  for (const n of Object.values(nodes)) if (n.char === char) for (const c of n.choices || []) if (!chosen.has(`${n.id}:${c.id}`)) warn(`${char}: volba ${n.id}:${c.id} nebyla nikdy vybrána`)
  chem.sort((a, b) => a - b)
  report[char] = {
    uzlů: Object.values(nodes).filter((n) => n.char === char).length,
    endings,
    chemie: { min: chem[0], p10: chem[Math.floor(chem.length * 0.1)], medián: chem[Math.floor(chem.length / 2)], p90: chem[Math.floor(chem.length * 0.9)], max: chem[chem.length - 1] },
    maxTajnýchOdpovědí: secretsMax,
    nejdelšíCesta: maxSteps,
  }
}

// ---------- „ideální“ a „nejhorší“ hra: chamtivý výběr podle chemie ----------
for (const char of ['maja', 'peta']) {
  for (const mode of ['best', 'worst']) {
    let s = game.reducer(game.initialState(null), { type: 'START', char })
    let steps = 0
    while (steps++ < 500) {
      const node = nodes[s.run.nodeId]
      if (node.type === 'epilogue') break
      if (node.type === 'wardrobe') { s = game.reducer(s, { type: 'SAVE_OUTFIT', advance: true }); continue }
      if (node.choices) {
        const vis = visibleChoices(node, game.helpers.makeCtx(s))
        const score = (c) => (c.chemistry || 0) * 10 + (c.xp || 0) + (c.flags?.includes('honest') ? 50 : 0)
        const pick = vis.slice().sort((a, b) => (mode === 'best' ? score(b) - score(a) : score(a) - score(b)))[0]
        s = game.reducer(s, { type: 'CHOOSE', id: pick.id })
      } else s = game.reducer(s, { type: 'ADVANCE' })
    }
    const ending = nodes[s.run.nodeId].ending
    report[char][mode === 'best' ? 'nejlepšíHra' : 'nejhoršíHra'] = `${ending} (chemie ${s.run.chemistry}, XP ${s.run.runXp})`
    if (mode === 'best' && ending !== 'forever') err(`${char}: ideální hra nevede k endingu "forever" (${ending})`)
    if (mode === 'worst' && ending !== 'friends') err(`${char}: nejhorší hra nevede k endingu "friends" (${ending})`)
  }
}

console.log(JSON.stringify(report, null, 2))
if (warnings.length) console.log(`\nVarování (${warnings.length}):\n - ${warnings.slice(0, 25).join('\n - ')}`)
if (errors.length) {
  console.error(`\nCHYBY (${errors.length}):\n - ${[...new Set(errors)].join('\n - ')}`)
  process.exit(1)
}
console.log('\n✔ Scénář je v pořádku.')
