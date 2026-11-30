// Bezpečné ukládání do localStorage (funguje i když je úložiště zablokované).

export function loadSave(key) {
  try {
    const raw = window.localStorage.getItem(key)
    if (!raw) return null
    const data = JSON.parse(raw)
    if (!data || data.v !== 1) return null
    return data
  } catch {
    return null
  }
}

export function writeSave(key, payload) {
  try {
    window.localStorage.setItem(key, JSON.stringify({ v: 1, ...payload }))
    return true
  } catch {
    return false
  }
}

export function wipeSave(key) {
  try { window.localStorage.removeItem(key) } catch { /* ignore */ }
}
