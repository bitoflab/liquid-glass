/**
 * The open and close motion of a full-screen cover. With a source element the
 * cover zooms out of it, as the iOS zoom transition does: the content scales
 * from the source's width and a clip trims it to the source's shape. Without a
 * source the cover slides up from the bottom edge.
 */

export const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches

export function spring() {
  const v = getComputedStyle(document.documentElement).getPropertyValue('--lg-spring-soft').trim()
  return v && CSS.supports('transition-timing-function', v) ? v : 'cubic-bezier(0.2, 0.9, 0.25, 1)'
}

/** Starts the motion. `entering` opens, else it closes. Await `.finished`. */
export function coverMotion(el: HTMLElement, source: Element | null | undefined, entering: boolean): Animation {
  const box = el.getBoundingClientRect()
  let start: Keyframe
  const end: Keyframe = { transform: 'none', clipPath: 'inset(0px 0px 0px 0px round 0px)', opacity: 1 }
  if (reduced()) start = { transform: 'none', clipPath: end.clipPath, opacity: 0 }
  else if (source?.isConnected && box.width && box.height) {
    const s = source.getBoundingClientRect()
    const k = s.width / box.width
    const r = parseFloat(getComputedStyle(source).borderTopLeftRadius) || 0
    const cut = Math.max(0, box.height - s.height / k)
    start = {
      transform: `translate(${s.left - box.left}px, ${s.top - box.top}px) scale(${k})`,
      clipPath: `inset(0px 0px ${cut}px 0px round ${r / k}px)`,
      opacity: 1,
    }
  } else start = { transform: `translateY(${box.height}px)`, clipPath: end.clipPath, opacity: 1 }
  const frames = entering ? [start, end] : [end, start]
  return el.animate(
    frames.map((f) => ({ ...f, transformOrigin: '0 0' })),
    entering ? { duration: reduced() ? 150 : 520, easing: spring() } : { duration: reduced() ? 150 : 340, easing: 'cubic-bezier(0.4, 0, 0.8, 0.6)', fill: 'forwards' },
  )
}

export interface DragToDismiss {
  /** False stops new drags (the cover is not dismissible). */
  enabled: () => boolean
  /** The drag distance down, in px, while the drag goes on. */
  move: (dy: number) => void
  /** The drag ended at `dy` px. Close the cover when it is far enough. */
  end: (dy: number) => void
}

const SLOP = 8
const CONTROL = 'input,textarea,select,[contenteditable]:not([contenteditable="false"]),[role="slider"]'

/**
 * Drag down to dismiss, from anywhere on `el`, while `scroller` is at its top.
 * Nothing covers the content: a press on a button stays a click, and the wheel
 * scrolls. A drag starts only after the pointer moves down by a few px.
 * Touch uses touch events, so the browser does not take the gesture as a
 * scroll. Returns a function that removes the listeners.
 */
export function dragToDismiss(el: HTMLElement, scroller: HTMLElement | null, on: DragToDismiss): () => void {
  let kind: 'pointer' | 'touch' | null = null
  let active = false
  let pid = -1
  let x0 = 0
  let y0 = 0
  let dy = 0
  const atTop = () => !scroller || scroller.scrollTop <= 0
  const can = (t: EventTarget | null) => on.enabled() && atTop() && !(t instanceof Element && t.closest(CONTROL))

  /** Decides on the first moves: a drag down, or something else (then it lets go). */
  const step = (x: number, y: number) => {
    dy = Math.max(0, y - y0)
    if (active) return true
    const dx = Math.abs(x - x0)
    if (y - y0 > SLOP && y - y0 > dx && atTop()) return (active = true)
    if (dx > SLOP || y0 - y > SLOP) kind = null
    return false
  }
  const finish = () => {
    const was = active
    kind = null
    active = false
    if (!was) return
    on.end(dy)
    // The press that ended a drag is not a click.
    const stop = (e: Event) => {
      e.stopPropagation()
      e.preventDefault()
    }
    el.addEventListener('click', stop, { capture: true, once: true })
    setTimeout(() => el.removeEventListener('click', stop, { capture: true }), 0)
  }

  // Mouse and pen.
  const down = (e: PointerEvent) => {
    if (e.pointerType === 'touch' || e.button !== 0 || kind || !can(e.target)) return
    kind = 'pointer'
    pid = e.pointerId
    x0 = e.clientX
    y0 = e.clientY
  }
  const move = (e: PointerEvent) => {
    if (kind !== 'pointer' || e.pointerId !== pid) return
    const was = active
    if (!step(e.clientX, e.clientY)) return
    if (!was) {
      el.setPointerCapture(pid)
      getSelection()?.removeAllRanges()
    }
    e.preventDefault()
    on.move(dy)
  }
  const up = (e: PointerEvent) => {
    if (kind === 'pointer' && e.pointerId === pid) finish()
  }

  // Touch.
  const tstart = (e: TouchEvent) => {
    if (e.touches.length !== 1 || kind || !can(e.target)) return
    kind = 'touch'
    x0 = e.touches[0].clientX
    y0 = e.touches[0].clientY
  }
  const tmove = (e: TouchEvent) => {
    if (kind !== 'touch') return
    if (e.touches.length !== 1) return finish()
    if (!step(e.touches[0].clientX, e.touches[0].clientY)) return
    if (e.cancelable) e.preventDefault()
    on.move(dy)
  }
  const tend = () => {
    if (kind === 'touch') finish()
  }

  el.addEventListener('pointerdown', down)
  el.addEventListener('pointermove', move)
  el.addEventListener('pointerup', up)
  el.addEventListener('pointercancel', up)
  el.addEventListener('touchstart', tstart, { passive: true })
  el.addEventListener('touchmove', tmove, { passive: false })
  el.addEventListener('touchend', tend)
  el.addEventListener('touchcancel', tend)
  return () => {
    el.removeEventListener('pointerdown', down)
    el.removeEventListener('pointermove', move)
    el.removeEventListener('pointerup', up)
    el.removeEventListener('pointercancel', up)
    el.removeEventListener('touchstart', tstart)
    el.removeEventListener('touchmove', tmove)
    el.removeEventListener('touchend', tend)
    el.removeEventListener('touchcancel', tend)
  }
}
