// Herní reducer: drží celý stav (trvalý + běh příběhu + UI efekty).
// Dostává data scénáře zvenčí (createGame(DATA)) – díky tomu ho umí použít i validátor.

import { chapterOf, evalCond, isUnlocked, styleBonusFor, styleInfo } from './storyEngine.js'
import { earnedAchievements, premiumCount } from './achievements.js'

const clone = (o) => JSON.parse(JSON.stringify(o))

export function createGame(DATA) {
  const { nodes, entry, config, wardrobe, achievements, reveals } = DATA
  const items = {}
  for (const [char, c] of Object.entries(wardrobe.characters)) for (const it of c.items) items[it.id] = { ...it, char }

  const otherOf = (char) => config.characters[char].other

  function freshGlobal() {
    return {
      xp: 0,
      badges: {},
      completed: { maja: false, peta: false },
      unlockedItems: [],
      reveals: [],
      secretIds: [],
      savedOutfits: {},
      endings: {},
      endingsSeen: [],
      styleSaved: false,
      maxStyleMatch: 0,
      maxChemistry: 0,
      maxChapter: 0,
      muted: false,
    }
  }

  function freshRun(char, global) {
    return {
      char,
      nodeId: entry[char],
      chapter: 1,
      chemistry: config.startChemistry,
      flags: {},
      runXp: 0,
      outfit: { ...(global.savedOutfits[char] || wardrobe.characters[char].default) },
      moods: { maja: 'neutral', peta: 'neutral' },
      bg: 'phone',
      clock: null,
      thread: [],
      styleBonusGiven: false,
      secrets: 0,
      ending: null,
      done: false,
    }
  }

  function outfitItems(char, outfit) {
    return Object.values(outfit || {}).map((id) => items[id]).filter(Boolean)
  }
  function partnerOutfit(global, char) {
    const other = otherOf(char)
    return global.savedOutfits[other] || wardrobe.characters[other].default
  }
  function makeCtx(s) {
    const { run, global } = s
    return {
      flags: run.flags,
      chemistry: run.chemistry,
      style: styleInfo(outfitItems(run.char, run.outfit)).dominant,
      partnerStyle: styleInfo(outfitItems(otherOf(run.char), partnerOutfit(global, run.char))).dominant,
      completedOther: global.completed[otherOf(run.char)],
    }
  }

  // ---------- pomocné mutace nad klonovaným stavem ----------
  function pushToast(s, t) {
    s.ui.seq += 1
    s.ui.toasts.push({ id: s.ui.seq, ...t })
  }
  function pushFx(s, t) {
    s.ui.seq += 1
    s.ui.fx.push({ id: s.ui.seq, ...t })
  }
  function award(s, id) {
    if (!achievements.find((a) => a.id === id)) return
    if (s.global.badges[id]) return
    s.global.badges[id] = Date.now()
    pushToast(s, { kind: 'badge', badge: id })
  }

  function appendThread(s, list) {
    if (!list) return
    for (const m of list) {
      if (!evalCond(m.if, makeCtx(s))) continue
      s.run.thread.push({ id: s.run.thread.length, from: m.from, text: m.text, node: s.run.nodeId })
    }
  }

  function applyEffects(s, e) {
    if (!e) return
    const { run, global } = s
    if (e.xp) {
      global.xp += e.xp
      run.runXp += e.xp
      pushFx(s, { kind: 'xp', amount: e.xp })
    }
    if (e.chemistry) {
      run.chemistry = Math.max(0, Math.min(100, run.chemistry + e.chemistry))
      global.maxChemistry = Math.max(global.maxChemistry, run.chemistry)
      pushFx(s, { kind: 'chem', amount: e.chemistry })
    }
    for (const f of e.flags || []) run.flags[f] = true
    for (const f of e.unflags || []) delete run.flags[f]
    const badges = e.badge ? (Array.isArray(e.badge) ? e.badge : [e.badge]) : []
    for (const b of badges) award(s, b)
    const rev = e.reveal ? (Array.isArray(e.reveal) ? e.reveal : [e.reveal]) : []
    for (const r of rev) if (!global.reveals.includes(r)) global.reveals.push(r)
    if (e.ending) run.ending = e.ending
  }

  function enter(s, id) {
    let node = nodes[id]
    let guard = 0
    while (node && node.type === 'branch' && guard++ < 30) {
      const ctx = makeCtx(s)
      const hit = (node.branch || []).find((b) => evalCond(b.if, ctx))
      id = hit ? hit.next : node.next
      node = nodes[id]
    }
    if (!node) {
      s.ui.screen = 'title'
      return
    }
    const { run, global } = s
    run.nodeId = id
    const ch = chapterOf(node)
    if (ch) {
      run.chapter = ch
      global.maxChapter = Math.max(global.maxChapter, ch)
    }
    if (node.clock) run.clock = node.clock
    if (node.bg) run.bg = node.bg
    if (node.moods) run.moods = { ...run.moods, ...node.moods }
    if (node.mood && (node.speaker === 'maja' || node.speaker === 'peta')) run.moods[node.speaker] = node.mood
    appendThread(s, node.messages)
    applyEffects(s, node.effects)
    if (node.type === 'epilogue') {
      run.done = true
      global.completed[run.char] = true
      if (run.ending) {
        global.endings[run.char] = run.ending
        if (!global.endingsSeen.includes(run.ending)) global.endingsSeen.push(run.ending)
      }
    }
  }

  function finalize(s) {
    const { global } = s
    for (const it of Object.values(items)) {
      if (it.unlock && isUnlocked(it, it.char, global, config) && !global.unlockedItems.includes(it.id)) {
        global.unlockedItems.push(it.id)
        pushToast(s, { kind: 'unlock', name: it.name, char: it.char })
      }
    }
    const extras = { premium: premiumCount(global, wardrobe, config, isUnlocked) }
    for (const id of earnedAchievements(global, achievements, extras)) award(s, id)
  }

  // ---------- stav ----------
  function initialState(saved) {
    const base = freshGlobal()
    const global = saved?.global ? { ...base, ...saved.global, completed: { ...base.completed, ...saved.global.completed } } : base
    let run = saved?.run && nodes[saved.run.nodeId] ? saved.run : null
    if (run) run = { ...freshRun(run.char, global), ...run }
    return {
      global,
      run,
      ui: { screen: 'title', back: 'title', wardrobeOpen: false, toasts: [], fx: [], seq: 0 },
    }
  }

  function reducer(state, action) {
    switch (action.type) {
      case 'START': {
        const s = clone(state)
        s.run = freshRun(action.char, s.global)
        s.ui.screen = 'story'
        s.ui.wardrobeOpen = false
        enter(s, s.run.nodeId)
        finalize(s)
        return s
      }
      case 'RESUME': {
        if (!state.run) return state
        const s = clone(state)
        s.ui.screen = 'story'
        return s
      }
      case 'ADVANCE': {
        const node = nodes[state.run?.nodeId]
        if (!node || !node.next) return state
        const s = clone(state)
        enter(s, node.next)
        finalize(s)
        return s
      }
      case 'CHOOSE': {
        const node = nodes[state.run?.nodeId]
        if (!node?.choices) return state
        const choice = node.choices.find((c) => c.id === action.id)
        if (!choice) return state
        const s = clone(state)
        if (!evalCond(choice.requires, makeCtx(s))) return state
        if (choice.tag === 'secret') {
          const key = `${node.id}:${choice.id}`
          if (!s.global.secretIds.includes(key)) {
            s.global.secretIds.push(key)
            s.run.secrets += 1
            pushFx(s, { kind: 'secret' })
          }
        }
        appendThread(s, choice.thread)
        applyEffects(s, choice)
        enter(s, choice.next)
        finalize(s)
        return s
      }
      case 'SET_ITEM': {
        if (!state.run) return state
        const it = items[action.id]
        if (!it || it.char !== state.run.char) return state
        if (!isUnlocked(it, it.char, state.global, config)) return state
        const s = clone(state)
        s.run.outfit[it.cat] = it.id
        return s
      }
      case 'SAVE_OUTFIT': {
        if (!state.run) return state
        const s = clone(state)
        const { run, global } = s
        global.savedOutfits[run.char] = { ...run.outfit }
        global.styleSaved = true
        const info = styleInfo(outfitItems(run.char, run.outfit))
        global.maxStyleMatch = Math.max(global.maxStyleMatch, info.count)
        if (!run.styleBonusGiven) {
          run.styleBonusGiven = true
          applyEffects(s, { xp: styleBonusFor(info.count, config) })
        }
        pushToast(s, { kind: 'saved' })
        if (action.advance) {
          const node = nodes[run.nodeId]
          if (node?.next) enter(s, node.next)
        } else {
          s.ui.wardrobeOpen = false
        }
        finalize(s)
        return s
      }
      case 'WARDROBE': {
        const s = clone(state)
        s.ui.wardrobeOpen = !!action.open
        return s
      }
      case 'SCREEN': {
        const s = clone(state)
        if (action.screen === 'badges') s.ui.back = state.ui.screen === 'badges' ? state.ui.back : state.ui.screen
        s.ui.screen = action.screen
        s.ui.wardrobeOpen = false
        return s
      }
      case 'BACK': {
        const s = clone(state)
        s.ui.screen = s.ui.back === 'story' && !s.run ? 'title' : s.ui.back
        return s
      }
      case 'TO_TITLE': {
        const s = clone(state)
        s.ui.screen = 'title'
        s.ui.wardrobeOpen = false
        return s
      }
      case 'RESTART': {
        if (!state.run) return state
        return reducer(state, { type: 'START', char: state.run.char })
      }
      case 'SWITCH': {
        const char = action.char || (state.run ? otherOf(state.run.char) : 'maja')
        return reducer(state, { type: 'START', char })
      }
      case 'MUTE': {
        const s = clone(state)
        s.global.muted = action.value ?? !s.global.muted
        return s
      }
      case 'DISMISS_TOAST': {
        if (!state.ui.toasts.some((t) => t.id === action.id)) return state
        const s = clone(state)
        s.ui.toasts = s.ui.toasts.filter((t) => t.id !== action.id)
        return s
      }
      case 'DISMISS_FX': {
        if (!state.ui.fx.some((t) => t.id === action.id)) return state
        const s = clone(state)
        s.ui.fx = s.ui.fx.filter((t) => t.id !== action.id)
        return s
      }
      case 'RESET_ALL': {
        const s = initialState(null)
        return s
      }
      default:
        return state
    }
  }

  return {
    reducer,
    initialState,
    items,
    nodes,
    config,
    wardrobe,
    achievements,
    reveals,
    helpers: { makeCtx, outfitItems, partnerOutfit, otherOf },
  }
}
