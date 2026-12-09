// Helpers for a menu bar: the shortcut text of a menu item, and the place of
// a menu under its title or of a submenu beside its item.

/** True on Apple platforms (Mac, iPad, iPhone), where `mod` is ⌘. */
export function isApple(): boolean {
  return typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent)
}

const KEY_SYMBOLS: Record<string, string> = {
  enter: '↩',
  return: '↩',
  backspace: '⌫',
  delete: '⌦',
  escape: '⎋',
  esc: '⎋',
  tab: '⇥',
  space: 'Space',
  arrowup: '↑',
  arrowdown: '↓',
  arrowleft: '←',
  arrowright: '→',
  pageup: '⇞',
  pagedown: '⇟',
  home: '↖',
  end: '↘',
}
const KEY_NAMES: Record<string, string> = {
  enter: 'Enter',
  return: 'Enter',
  backspace: 'Backspace',
  delete: 'Del',
  escape: 'Esc',
  esc: 'Esc',
  tab: 'Tab',
  space: 'Space',
  arrowup: '↑',
  arrowdown: '↓',
  arrowleft: '←',
  arrowright: '→',
  pageup: 'PgUp',
  pagedown: 'PgDn',
  home: 'Home',
  end: 'End',
}

/**
 * The text of a shortcut such as "mod+shift+n", as menus show it. On Apple
 * platforms it is symbols in the Apple order (⌃⌥⇧⌘), such as "⇧⌘N".
 * Elsewhere it is names joined with "+", such as "Ctrl+Shift+N".
 * `mod` is ⌘ on Apple platforms and Ctrl elsewhere. Set `apple` to choose.
 */
export function formatShortcut(spec: string, apple = isApple()): string {
  const parts = spec.toLowerCase().split('+').map((p) => p.trim())
  // "mod++" is the plus key.
  if (spec.endsWith('++')) parts.splice(-2, 2, '+')
  const key = parts.pop() ?? ''
  const has = (m: string) => parts.includes(m) || (m === (apple ? 'meta' : 'ctrl') && parts.includes('mod'))
  const label = (apple ? KEY_SYMBOLS[key] : KEY_NAMES[key]) ?? (key.length === 1 ? key.toUpperCase() : key[0]?.toUpperCase() + key.slice(1))
  if (apple) return (has('ctrl') ? '⌃' : '') + (has('alt') ? '⌥' : '') + (has('shift') ? '⇧' : '') + (has('meta') ? '⌘' : '') + label
  const mods = [has('ctrl') && 'Ctrl', has('alt') && 'Alt', has('shift') && 'Shift', has('meta') && 'Win'].filter(Boolean)
  return [...mods, label].join('+')
}

const ARIA_KEYS: Record<string, string> = {
  return: 'Enter',
  esc: 'Escape',
  space: 'Space',
  arrowup: 'ArrowUp',
  arrowdown: 'ArrowDown',
  arrowleft: 'ArrowLeft',
  arrowright: 'ArrowRight',
  pageup: 'PageUp',
  pagedown: 'PageDown',
}

/** The `aria-keyshortcuts` value of a shortcut such as "mod+shift+n": "Meta+Shift+N" on Apple platforms. */
export function ariaShortcut(spec: string, apple = isApple()): string {
  const parts = spec.toLowerCase().split('+').map((p) => p.trim())
  if (spec.endsWith('++')) parts.splice(-2, 2, 'plus')
  const key = parts.pop() ?? ''
  const names: Record<string, string> = { mod: apple ? 'Meta' : 'Control', ctrl: 'Control', alt: 'Alt', shift: 'Shift', meta: 'Meta' }
  const mods = [...new Set(parts.map((p) => names[p]).filter(Boolean))]
  const name = ARIA_KEYS[key] ?? (key.length === 1 ? key.toUpperCase() : key[0]?.toUpperCase() + key.slice(1))
  return [...mods, name].join('+')
}

/** A place for a menu, in px from the top-left corner of its container. */
export interface MenuPlace {
  left: number
  top: number
  /** The transform origin, in panel px. */
  originX: number
  originY: number
}

/**
 * Places a menu next to `anchor`, inside `container` (both in viewport
 * coordinates). `below` puts it under the anchor, with the leading edges
 * aligned, as a menu bar menu under its title. `beside` puts it at the
 * trailing side of `parent` (the open menu), level with the anchor item, as
 * a submenu. When there is no room there, it goes to the leading side. When
 * there is no room on either side, it goes over the parent, under the anchor
 * item and moved in from the leading edge, as on iPhone.
 */
export function placeMenu(
  anchor: DOMRectReadOnly,
  container: DOMRectReadOnly,
  panel: { width: number; height: number },
  side: 'below' | 'beside',
  parent?: DOMRectReadOnly,
  { gap = 6, margin = 8, rtl = false }: { gap?: number; margin?: number; rtl?: boolean } = {},
): MenuPlace {
  const maxLeft = container.width - panel.width - margin
  const maxTop = container.height - panel.height - margin
  const clampX = (x: number) => Math.max(margin, Math.min(x, maxLeft))
  const clampY = (y: number) => Math.max(margin, Math.min(y, maxTop))
  if (side === 'below') {
    const want = (rtl ? anchor.right - panel.width : anchor.left) - container.left
    const left = clampX(want)
    const top = clampY(anchor.bottom - container.top + gap)
    return { left, top, originX: anchor.left + anchor.width / 2 - container.left - left, originY: -gap }
  }
  const p = parent ?? anchor
  // The submenu overlaps its parent by a little, as on iPadOS and macOS.
  const after = p.right - container.left - 4
  const before = p.left - container.left - panel.width + 4
  const fitsAfter = after + panel.width <= container.width - margin
  const fitsBefore = before >= margin
  if (!fitsAfter && !fitsBefore) {
    // No room beside the parent: cover it under the anchor item, so the item stays in view.
    const inset = 16
    const left = clampX(rtl ? p.right - container.left - inset - panel.width : p.left - container.left + inset)
    const top = clampY(anchor.bottom - container.top + 2)
    return { left, top, originX: rtl ? panel.width - inset : inset, originY: anchor.top + anchor.height / 2 - container.top - top }
  }
  const left = clampX(rtl ? (fitsBefore ? before : after) : fitsAfter ? after : before)
  // The first item of the submenu lines up with its anchor item.
  const top = clampY(anchor.top - container.top - gap)
  return { left, top, originX: left < p.left - container.left ? panel.width : 0, originY: anchor.top + anchor.height / 2 - container.top - top }
}

/**
 * True when the key event `e` is the shortcut `spec` of a menu item, such as
 * "mod+shift+n". It works as `matchShortcut`, but reads letter and digit
 * keys from the key position: then Alt+R matches on a Mac too, where the
 * key types "®".
 */
export function matchMenuShortcut(e: KeyboardEvent, spec: string): boolean {
  const parts = spec.toLowerCase().split('+').map((p) => p.trim())
  if (spec.endsWith('++')) parts.splice(-2, 2, '+')
  const key = parts.pop()
  if (!key) return false
  const apple = isApple()
  const want = { ctrl: false, meta: false, alt: false, shift: false }
  for (const p of parts) {
    if (p === 'mod') want[apple ? 'meta' : 'ctrl'] = true
    else if (p in want) want[p as keyof typeof want] = true
  }
  if (e.ctrlKey !== want.ctrl || e.metaKey !== want.meta || e.altKey !== want.alt || e.shiftKey !== want.shift) return false
  if (/^[a-z]$/.test(key)) return e.code === `Key${key.toUpperCase()}` || e.key.toLowerCase() === key
  if (/^[0-9]$/.test(key)) return e.code === `Digit${key}` || e.key === key
  return e.key.toLowerCase() === key
}
