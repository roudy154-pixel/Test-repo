// Vyhodnocení odznaků. Odznaky s pravidlem { story: true } uděluje přímo scénář (pole `badge`).

export function premiumCount(global, wardrobe, cfg, isUnlocked) {
  let best = 0
  for (const char of Object.keys(wardrobe.characters)) {
    const n = wardrobe.characters[char].items.filter((i) => i.unlock && isUnlocked(i, char, global, cfg)).length
    best = Math.max(best, n)
  }
  return best
}

export function earnedAchievements(global, defs, extras) {
  const out = []
  for (const d of defs) {
    if (global.badges[d.id]) continue
    const r = d.rule || {}
    let ok = false
    if (r.story) ok = false
    else if (r.chapter != null) ok = global.maxChapter >= r.chapter
    else if (r.xp != null) ok = global.xp >= r.xp
    else if (r.secrets != null) ok = global.secretIds.length >= r.secrets
    else if (r.saveOutfit) ok = !!global.styleSaved
    else if (r.styleMatch != null) ok = global.maxStyleMatch >= r.styleMatch
    else if (r.premiumUnlocked != null) ok = extras.premium >= r.premiumUnlocked
    else if (r.maxChemistry != null) ok = global.maxChemistry >= r.maxChemistry
    else if (r.completed) ok = !!global.completed[r.completed]
    else if (r.completedBoth) ok = global.completed.maja && global.completed.peta
    else if (r.ending) ok = global.endingsSeen.includes(r.ending)
    if (ok) out.push(d.id)
  }
  return out
}
