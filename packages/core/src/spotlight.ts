// Helpers for a Spotlight search panel: filter, sections and the shortcut key.

/** The fields of an item that the default filter reads. */
export interface SpotlightMatchable {
  label: string
  detail?: string
  keywords?: readonly string[]
}

/**
 * The default Spotlight filter: every word of `query` is at the start of a
 * word in the label, the detail or the keywords. Case and accents do not
 * count. An empty query matches all items.
 */
export function spotlightMatch(item: SpotlightMatchable, query: string): boolean {
  const fold = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
  const words = fold(query).split(/\s+/).filter(Boolean)
  if (!words.length) return true
  const hay = fold([item.label, item.detail ?? '', ...(item.keywords ?? [])].join(' '))
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean)
  return words.every((w) => hay.some((h) => h.startsWith(w)))
}

/** A section of results: its title (empty for items without a section) and the items with their index in the full list. */
export interface SpotlightSection<T> {
  title: string
  items: { item: T; index: number }[]
}

/** Groups `items` by `section`, in the order the sections first come. */
export function spotlightSections<T extends { section?: string }>(items: readonly T[]): SpotlightSection<T>[] {
  const out: SpotlightSection<T>[] = []
  items.forEach((item, index) => {
    const title = item.section ?? ''
    let s = out.find((x) => x.title === title)
    if (!s) out.push((s = { title, items: [] }))
    s.items.push({ item, index })
  })
  return out
}

/**
 * True when the key event `e` is the shortcut `spec`, such as "mod+k".
 * `mod` is ⌘ on Apple platforms and Ctrl elsewhere. Other modifiers:
 * `ctrl`, `meta`, `alt`, `shift`.
 */
export function matchShortcut(e: KeyboardEvent, spec: string): boolean {
  const parts = spec.toLowerCase().split('+').map((p) => p.trim())
  const key = parts.pop()
  if (!key) return false
  const apple = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent)
  const want = { ctrl: false, meta: false, alt: false, shift: false }
  for (const p of parts) {
    if (p === 'mod') want[apple ? 'meta' : 'ctrl'] = true
    else if (p in want) want[p as keyof typeof want] = true
  }
  return (
    e.key.toLowerCase() === key &&
    e.ctrlKey === want.ctrl &&
    e.metaKey === want.meta &&
    e.altKey === want.alt &&
    e.shiftKey === want.shift
  )
}
