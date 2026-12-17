// Remembers the cat between visits. Does nothing in private browsing.

export function load(key, fallback) {
  try { return localStorage.getItem(key) || fallback } catch { return fallback }
}

export function save(key, value) {
  try { localStorage.setItem(key, value) } catch { /* not available */ }
}
