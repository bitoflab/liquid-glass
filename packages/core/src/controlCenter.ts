/**
 * Control Center: the labels, the Connectivity toggles, the vertical pages,
 * and the drags that open and close it.
 */
import { reduced } from './cover'

/** The texts of Control Center. Replace them to translate the view. */
export interface ControlCenterLabels {
  /** The accessible name of Control Center. */
  label: string
  /** The accessible name of the Connectivity module. */
  connectivity: string
  airplane: string
  cellular: string
  wifi: string
  bluetooth: string
  /** The state under a toggle in the expanded Connectivity module. */
  on: string
  off: string
  /** The accessible name of the page dots. */
  pages: string
}

export const CONTROL_CENTER_LABELS: ControlCenterLabels = {
  label: 'Control Center',
  connectivity: 'Connectivity',
  airplane: 'Airplane Mode',
  cellular: 'Cellular Data',
  wifi: 'Wi-Fi',
  bluetooth: 'Bluetooth',
  on: 'On',
  off: 'Off',
  pages: 'Control Center pages',
}

/** The four toggles of the Connectivity module. */
export interface Connectivity {
  airplane: boolean
  cellular: boolean
  wifi: boolean
  bluetooth: boolean
}
export type ConnectivityKey = keyof Connectivity

/** The state of a new Connectivity module: all on, except Airplane Mode. */
export const CONNECTIVITY: Connectivity = { airplane: false, cellular: true, wifi: true, bluetooth: true }

/** The toggles of the Connectivity module, in order: the `ICONS` key of the icon and the colour when on. */
export const CONNECTIVITY_TOGGLES: { key: ConnectivityKey; icon: 'airplane' | 'radio' | 'wifi' | 'bluetooth'; tint: string }[] = [
  { key: 'airplane', icon: 'airplane', tint: '#ff9f0a' },
  { key: 'cellular', icon: 'radio', tint: '#30d158' },
  { key: 'wifi', icon: 'wifi', tint: '#0a84ff' },
  { key: 'bluetooth', icon: 'bluetooth', tint: '#0a84ff' },
]

/**
 * The state after a press on one toggle. Airplane Mode turns Cellular Data
 * off, and Cellular Data turns Airplane Mode off.
 */
export function toggleConnectivity(state: Connectivity, key: ConnectivityKey): Connectivity {
  const next = { ...state, [key]: !state[key] }
  if (key === 'airplane' && next.airplane) next.cellular = false
  if (key === 'cellular' && next.cellular) next.airplane = false
  return next
}

/** The index of the page that fills a vertical paging box now. */
export function verticalPageAt(box: HTMLElement): number {
  return box.clientHeight ? Math.round(box.scrollTop / box.clientHeight) : 0
}

/** Scrolls a vertical paging box to page `i`. */
export function scrollToVerticalPage(box: HTMLElement, i: number, animate = true): void {
  box.scrollTo({ top: i * box.clientHeight, behavior: animate && !reduced() ? 'smooth' : 'auto' })
}

export interface VerticalDragOptions {
  /** `down` or `up`: the direction that the drag follows. */
  direction: 'down' | 'up'
  /** True when a press on `target` at `x`, `y` (client px) can start a drag. */
  can: (target: EventTarget | null, x: number, y: number) => boolean
  /** The drag distance in px along the direction, while the drag goes on. Never below 0. */
  move: (d: number) => void
  /** The drag ended at `d` px, with a speed of `v` px/ms along the direction. */
  end: (d: number, v: number) => void
}

const SLOP = 8

/**
 * A vertical drag in one direction that starts on `el` (an element or the
 * document). It starts only after the pointer moves a few px in that direction,
 * so a press on a button stays a click. Touch uses touch events, so the
 * browser does not take the gesture as a scroll. The press that ends a drag
 * is not a click. Returns a function that removes the listeners.
 */
export function verticalDrag(el: HTMLElement | Document, on: VerticalDragOptions): () => void {
  const sign = on.direction === 'down' ? 1 : -1
  let kind: 'pointer' | 'touch' | null = null
  let active = false
  let pid = -1
  let x0 = 0
  let y0 = 0
  let d = 0
  // The last two samples, for the speed at release.
  let t1 = 0
  let d1 = 0
  let t2 = 0
  let d2 = 0

  const step = (x: number, y: number) => {
    const along = (y - y0) * sign
    d = Math.max(0, along)
    const now = performance.now()
    t2 = t1
    d2 = d1
    t1 = now
    d1 = d
    if (active) return true
    const dx = Math.abs(x - x0)
    if (along > SLOP && along > dx) return (active = true)
    if (dx > SLOP || -along > SLOP) kind = null
    return false
  }
  const stopClick = (e: Event) => {
    e.stopPropagation()
    e.preventDefault()
  }
  const finish = () => {
    const was = active
    kind = null
    active = false
    window.removeEventListener('pointermove', pmove)
    window.removeEventListener('pointerup', pup)
    window.removeEventListener('pointercancel', pup)
    if (!was) return
    const v = t1 > t2 && t2 ? (d1 - d2) / (t1 - t2) : 0
    on.end(d, v)
    // The press that ended a drag is not a click.
    window.addEventListener('click', stopClick, { capture: true, once: true })
    setTimeout(() => window.removeEventListener('click', stopClick, { capture: true }), 0)
  }
  const begin = (x: number, y: number) => {
    x0 = x
    y0 = y
    d = 0
    t1 = t2 = 0
  }

  // Mouse and pen. The moves come to the window, so the drag goes on outside `el`.
  const pdown = (e: Event) => {
    const p = e as PointerEvent
    if (p.pointerType === 'touch' || p.button !== 0 || kind || !on.can(p.target, p.clientX, p.clientY)) return
    kind = 'pointer'
    pid = p.pointerId
    begin(p.clientX, p.clientY)
    window.addEventListener('pointermove', pmove)
    window.addEventListener('pointerup', pup)
    window.addEventListener('pointercancel', pup)
  }
  const pmove = (e: PointerEvent) => {
    if (kind !== 'pointer' || e.pointerId !== pid) return
    const was = active
    if (!step(e.clientX, e.clientY)) {
      if (!kind) finish()
      return
    }
    if (!was) getSelection()?.removeAllRanges()
    e.preventDefault()
    on.move(d)
  }
  const pup = (e: PointerEvent) => {
    if (kind === 'pointer' && e.pointerId === pid) finish()
  }

  // Touch.
  const tstart = (e: Event) => {
    const t = e as TouchEvent
    if (t.touches.length !== 1 || kind || !on.can(t.target, t.touches[0].clientX, t.touches[0].clientY)) return
    kind = 'touch'
    begin(t.touches[0].clientX, t.touches[0].clientY)
  }
  const tmove = (e: Event) => {
    const t = e as TouchEvent
    if (kind !== 'touch') return
    if (t.touches.length !== 1) return finish()
    if (!step(t.touches[0].clientX, t.touches[0].clientY)) return
    if (t.cancelable) t.preventDefault()
    on.move(d)
  }
  const tend = () => {
    if (kind === 'touch') finish()
  }

  el.addEventListener('pointerdown', pdown)
  el.addEventListener('touchstart', tstart, { passive: true })
  el.addEventListener('touchmove', tmove, { passive: false })
  el.addEventListener('touchend', tend)
  el.addEventListener('touchcancel', tend)
  return () => {
    // No `end` call: the owner is going away.
    active = false
    finish()
    el.removeEventListener('pointerdown', pdown)
    el.removeEventListener('touchstart', tstart)
    el.removeEventListener('touchmove', tmove)
    el.removeEventListener('touchend', tend)
    el.removeEventListener('touchcancel', tend)
  }
}

/**
 * The open or close decision at the end of a drag: far enough, or fast
 * enough in the drag direction.
 */
export function dragPasses(d: number, v: number, length: number): boolean {
  return v > 0.5 || (v > -0.2 && d > length * 0.3)
}
