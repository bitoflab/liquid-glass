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
