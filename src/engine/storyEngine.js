// Čistá logika příběhu – žádný text scénáře, žádné React importy.
// Používá ji hra i validátor scénáře (scripts/validate-story.mjs).

export const STYLE_ORDER = ['elegant', 'sporty', 'cozy', 'goofy', 'edgy']
export const CATEGORIES = ['head', 'top', 'bottom', 'shoes']

/** Sestaví mapu uzlů ze souborů scénáře. Chybějící `next` = další uzel v pořadí. */
export function buildNodes(filesByChar) {
  const nodes = {}
  const entry = {}
  for (const [char, files] of Object.entries(filesByChar)) {
    const flat = files.flat()
    flat.forEach((n, i) => {
      if (nodes[n.id]) throw new Error(`Duplicitní id uzlu: ${n.id}`)
      const node = { ...n, char }
      if (!node.type) node.type = node.speaker && node.speaker !== 'narrator' ? 'dialogue' : 'narration'
      const needsNext = !node.choices && node.type !== 'epilogue' && !node.next
      if (needsNext && flat[i + 1]) node.next = flat[i + 1].id
      nodes[n.id] = node
    })
    entry[char] = flat[0].id
  }
  return { nodes, entry }
}

export function chapterOf(node) {
  if (node.chapter) return node.chapter
  const m = /^[mp](\d)_/.exec(node.id)
  return m ? Number(m[1]) : null
}

/** Které styly mají položky outfitu → dominantní styl a počet shod. */
export function styleInfo(items) {
  const counts = {}
  for (const it of items) for (const t of new Set(it.tags || [])) counts[t] = (counts[t] || 0) + 1
  let dominant = null
  let best = 0
  for (const s of STYLE_ORDER) {
    if ((counts[s] || 0) > best) { best = counts[s]; dominant = s }
  }
  return { dominant, count: best, counts }
}

export function styleBonusFor(count, cfg) {
  const b = cfg.styleBonus
  return b.base + (count >= 4 ? b.match4 : count === 3 ? b.match3 : count === 2 ? b.match2 : 0)
}

export function isUnlocked(item, char, global, cfg) {
  const u = item.unlock
  if (!u) return true
  if (u.xp != null) return global.xp >= u.xp
  if (u.completed) return !!global.completed[cfg.characters[char].other]
  return false
}

/** Vyhodnotí podmínku. Více klíčů v jednom objektu = AND. */
export function evalCond(cond, ctx) {
  if (!cond) return true
  if (cond.all) return cond.all.every((c) => evalCond(c, ctx))
  if (cond.any) return cond.any.some((c) => evalCond(c, ctx))
  if (cond.not) return !evalCond(cond.not, ctx)
  if (cond.flag) {
    const list = Array.isArray(cond.flag) ? cond.flag : [cond.flag]
    if (!list.every((f) => ctx.flags[f])) return false
  }
  if (cond.notFlag) {
    const list = Array.isArray(cond.notFlag) ? cond.notFlag : [cond.notFlag]
    if (list.some((f) => ctx.flags[f])) return false
  }
  if (cond.chemMin != null && ctx.chemistry < cond.chemMin) return false
  if (cond.chemMax != null && ctx.chemistry > cond.chemMax) return false
  if (cond.style && ctx.style !== cond.style) return false
  if (cond.partnerStyle && ctx.partnerStyle !== cond.partnerStyle) return false
  if (cond.completedOther != null && !!ctx.completedOther !== cond.completedOther) return false
  return true
}

/** Text uzlu (první odpovídající varianta, jinak výchozí). */
export function pickText(node, ctx) {
  if (node.variants) {
    for (const v of node.variants) if (evalCond(v.if, ctx)) return v.text
  }
  return node.text || ''
}

export function visibleChoices(node, ctx) {
  return (node.choices || []).filter((c) => evalCond(c.requires, ctx))
}

export function walkFlags(obj, out = new Set()) {
  if (!obj || typeof obj !== 'object') return out
  if (Array.isArray(obj)) { obj.forEach((o) => walkFlags(o, out)); return out }
  for (const [k, v] of Object.entries(obj)) {
    if ((k === 'flag' || k === 'notFlag') && v) (Array.isArray(v) ? v : [v]).forEach((f) => out.add(f))
    else walkFlags(v, out)
  }
  return out
}
