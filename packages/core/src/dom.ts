/** Keeps pointer events coming to `e.currentTarget` until release. Never throws. */
export function capture(e: { currentTarget: EventTarget | null; pointerId: number }) {
  try {
    ;(e.currentTarget as Element).setPointerCapture(e.pointerId)
  } catch {
    /* synthetic or already released pointer */
  }
}

/** True when `el` can scroll further in the direction of a drag of `d` px. */
function canScroll(el: Element, vertical: boolean, d: number): boolean {
  const cs = getComputedStyle(el)
  const overflow = vertical ? cs.overflowY : cs.overflowX
  if (overflow !== 'auto' && overflow !== 'scroll') return false
  // A drag down or right shows content above or to the left.
  if (vertical) return d > 0 ? el.scrollTop > 0 : el.scrollTop + el.clientHeight < el.scrollHeight - 1
  return d > 0 ? el.scrollLeft > 0 : el.scrollLeft + el.clientWidth < el.scrollWidth - 1
}

/**
 * Stops a touch drag that starts in a modal overlay from scrolling the page
 * behind it. A box in the overlay that can still scroll keeps the drag.
 *
 * Safari gives the drag to the page when nothing under the finger can scroll.
 * It can also ignore `touch-action` for a short time after an overlay appears
 * or moves. The listeners are on the document, because Safari can be late to
 * see listeners on an element that moves.
 *
 * `roots` gives the overlay elements (scrim, panel). Returns a function that
 * removes the listeners.
 */
export function holdPageScroll(roots: () => (Element | null | undefined)[]): () => void {
  let root: Element | null = null
  let x = 0
  let y = 0
  const start = (e: TouchEvent) => {
    const target = e.target as Node
    root = e.touches.length === 1 ? (roots().find((r) => r?.contains(target)) ?? null) : null
    x = e.touches[0].clientX
    y = e.touches[0].clientY
  }
  const move = (e: TouchEvent) => {
    if (!root || !e.cancelable || e.touches.length !== 1) return
    const dx = e.touches[0].clientX - x
    const dy = e.touches[0].clientY - y
    const vertical = Math.abs(dy) >= Math.abs(dx)
    for (let n = e.target as Element | null; n; n = n.parentElement) {
      if (canScroll(n, vertical, vertical ? dy : dx)) return
      if (n === root) break
    }
    e.preventDefault()
  }
  // Safari makes touch listeners on the document passive unless told otherwise.
  document.addEventListener('touchstart', start, { passive: true })
  document.addEventListener('touchmove', move, { passive: false })
  return () => {
    document.removeEventListener('touchstart', start)
    document.removeEventListener('touchmove', move)
  }
}

/**
 * The colour a scrim lays over the page right now: its background colour with
 * its current opacity, so a fading scrim fades the glass's dimming too.
 * Pass the result as the `dim` option of a modal glass.
 */
export function scrimDim(el: HTMLElement | null | undefined): string | null {
  if (!el?.isConnected) return null
  const cs = getComputedStyle(el)
  const m = cs.backgroundColor.match(/[\d.]+/g)
  if (!m || m.length < 3) return null
  const a = (m.length > 3 ? Number(m[3]) : 1) * Number(cs.opacity)
  return a > 0.002 ? `rgba(${m[0]}, ${m[1]}, ${m[2]}, ${a.toFixed(3)})` : null
}

/**
 * Arrow keys in a menu: Up and Down go from row to row, and a row of choices
 * (`.lg-menu__choices`) counts as one row; Left and Right go along that row.
 * In a menu that scrolls (`.lg-menu__scroll`), the focused row scrolls into view.
 * Returns true when it moved the focus (then prevent the default).
 */
export function menuKeyNav(panel: HTMLElement, key: string): boolean {
  const down = key === 'ArrowDown' ? 1 : key === 'ArrowUp' ? -1 : 0
  const side = key === 'ArrowRight' ? 1 : key === 'ArrowLeft' ? -1 : 0
  if (!down && !side) return false
  const enabled = [...panel.querySelectorAll<HTMLElement>('.lg-menu__item, .lg-menu__choice')].filter((r) => !r.hasAttribute('disabled'))
  if (!enabled.length) return false
  const at = document.activeElement as HTMLElement
  const group = (r: HTMLElement) => r.closest('.lg-menu__choices') ?? r
  if (side) {
    const mates = enabled.filter((r) => group(r) === group(at) && group(at) !== at)
    const i = mates.indexOf(at)
    if (i >= 0) focusRow(mates[(i + side + mates.length) % mates.length])
    return true
  }
  const groups = [...new Set(enabled.map(group))]
  const g = groups[(groups.indexOf(group(at)) + down + groups.length) % groups.length]
  const pick = enabled.filter((r) => group(r) === g)
  const next = pick.find((r) => r.getAttribute('aria-checked') === 'true') ?? pick[0]
  if (next) focusRow(next)
  return true
}

/** Focuses a menu item, and scrolls its row into view in a menu that scrolls. */
function focusRow(el: HTMLElement) {
  el.focus({ preventScroll: true })
  const box = el.closest<HTMLElement>('.lg-menu__scroll')
  if (!box) return
  // A row of choices shows whole, with its label.
  const row = el.closest<HTMLElement>('.lg-menu__row') ?? el
  const b = box.getBoundingClientRect()
  const r = row.getBoundingClientRect()
  const pad = parseFloat(getComputedStyle(box).paddingTop) || 0
  if (r.top < b.top + pad) box.scrollTop -= b.top + pad - r.top
  else if (r.bottom > b.bottom - pad) box.scrollTop += r.bottom - b.bottom + pad
}

/**
 * True when a key press is for `root`, a modal layer such as an image viewer or a cover:
 * focus is nowhere, or in `root` and not in a dialog, menu or list box inside it.
 * A dialog or a menu opened over the layer keeps its own keys (Escape closes only it).
 */
export function keysFor(root: Element | null | undefined): boolean {
  const a = document.activeElement
  if (!a || a === document.body) return true
  if (!root?.contains(a)) return false
  return a.closest('[aria-modal="true"], [role="dialog"], [role="alertdialog"], [role="menu"], [role="listbox"]') === root
}

/**
 * Focuses an overlay when it opens. A focus that is already inside the overlay
 * stays. Otherwise the first `[autofocus]` or `[data-autofocus]` element in it
 * takes the focus, or else the overlay itself.
 */
export function focusOverlay(el: HTMLElement): void {
  const a = document.activeElement
  if (a && a !== el && el.contains(a)) return
  const want = el.querySelector<HTMLElement>('[autofocus], [data-autofocus]')
  ;(want ?? el).focus({ preventScroll: true })
}

const FOCUSABLE = 'button, a[href], input, select, textarea, [tabindex]'

/**
 * Gives the focus back to the control that opened a menu or a popover: `el`
 * when it takes the focus, else the first control in it.
 */
export function focusBack(el: HTMLElement | null | undefined): void {
  const t = el?.matches(FOCUSABLE) ? el : el?.querySelector<HTMLElement>(FOCUSABLE)
  t?.focus({ preventScroll: true })
}
