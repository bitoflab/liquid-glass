// Swipe actions on a list row, as SwiftUI `swipeActions`. The row content
// slides aside and shows buttons under it. The Vue and React rows render the
// buttons; this controller moves the content and reads the gesture.
//
// It works on the DOM directly, so a drag does not render the component again.
// It writes data attributes and CSS variables only, never `class` or `style`
// on the row, which the frameworks own:
// - `data-swipe="leading|trailing"` while the row is open or dragged.
// - `data-swipe-drag` during a drag, `data-swipe-full` past the full-swipe point.
// - `--lg-swipe-reveal`: 0 to 1, how much of the buttons shows.
// - `--lg-swipe-px`: how far the content moved, in px.

import { wake } from './engine/engine'

export type SwipeSide = 'leading' | 'trailing'

export interface SwipeOptions {
  /** A full swipe fires the outermost action. */
  fullSwipe: () => boolean
  /** Called on a full swipe, with the side. */
  onFull: (side: SwipeSide) => void
  /**
   * The class of the button panes, without the dot. The panes are
   * `<class>--leading` and `<class>--trailing`. Default: `lg-listrow__actions`.
   */
  actions?: string
}

export interface SwipeController {
  open(side: SwipeSide): void
  close(): void
  destroy(): void
}

/** Only one row is open at a time. */
let current: SwipeController | null = null

const SLOP = 8

/**
 * Makes `row` swipeable. `slide` is the part that moves. The buttons are in
 * `.lg-listrow__actions--leading` and `.lg-listrow__actions--trailing` (see
 * `options.actions`), direct children of `row`.
 */
export function attachSwipe(row: HTMLElement, slide: HTMLElement, options: SwipeOptions): SwipeController {
  const panes = options.actions ?? 'lg-listrow__actions'
  const pane = (side: SwipeSide) => row.querySelector<HTMLElement>(`:scope > .${panes}--${side}`)
  // In right-to-left text the leading side is on the right.
  const rtl = () => getComputedStyle(row).direction === 'rtl'
  /** The side that a positive offset (content moved right) shows. */
  const rightward = (): SwipeSide => (rtl() ? 'trailing' : 'leading')
  const sideOf = (offset: number): SwipeSide | null => (offset > 0 ? rightward() : offset < 0 ? (rtl() ? 'leading' : 'trailing') : null)
  const sign = (side: SwipeSide) => (side === rightward() ? 1 : -1)

  let offset = 0
  let widths = { leading: 0, trailing: 0 }
  let mode: 'idle' | 'pending' | 'drag' = 'idle'
  let startX = 0
  let startY = 0
  let startOffset = 0
  // The click after a drag, or after a press that closed the row, does nothing.
  let closingPress = false
  let swallowUntil = 0

  const measure = () => {
    widths = { leading: pane('leading')?.offsetWidth ?? 0, trailing: pane('trailing')?.offsetWidth ?? 0 }
  }
  const fullPoint = (side: SwipeSide) => Math.max(widths[side] + 48, row.offsetWidth * 0.6)

  function set(next: number, animate: boolean) {
    offset = next
    const side = sideOf(next)
    const width = side ? widths[side] : 0
    slide.style.transform = next ? `translateX(${next}px)` : ''
    row.style.setProperty('--lg-swipe-reveal', String(width ? Math.min(1, Math.abs(next) / width) : 0))
    row.style.setProperty('--lg-swipe-px', `${Math.abs(next)}px`)
    row.toggleAttribute('data-swipe-drag', !animate)
    if (side) row.dataset.swipe = side
    else delete row.dataset.swipe
    row.toggleAttribute('data-swipe-full', !!side && options.fullSwipe() && Math.abs(next) >= fullPoint(side))
    // Buttons out of sight take no focus and no clicks.
    for (const s of ['leading', 'trailing'] as const) {
      const p = pane(s)
      if (p) p.inert = side !== s || !next
    }
    wake(400)
  }

  function onOutside(e: PointerEvent) {
    if (row.contains(e.target as Node)) {
      // A press on the content closes the row; the click after it does nothing.
      if (!(e.target as Element).closest(`.${panes}`)) {
        closingPress = true
        api.close()
      }
      return
    }
    api.close()
  }
  const onScroll = (e: Event) => {
    if (e.target instanceof Node && row.contains(e.target)) return
    api.close()
  }
  function listen(on: boolean) {
    const m = on ? 'addEventListener' : 'removeEventListener'
    document[m]('pointerdown', onOutside as EventListener, true)
    window[m]('scroll', onScroll, true)
  }

  const api: SwipeController = {
    open(side) {
      measure()
      if (!widths[side]) return
      if (current && current !== api) current.close()
      current = api
      set(sign(side) * widths[side], true)
      listen(true)
    },
    close() {
      if (current === api) current = null
      listen(false)
      if (offset) set(0, true)
    },
    destroy() {
      api.close()
      row.removeEventListener('pointerdown', down)
      row.removeEventListener('pointermove', move)
      row.removeEventListener('pointerup', up)
      row.removeEventListener('pointercancel', cancel)
      row.removeEventListener('click', click, true)
      row.removeEventListener('keydown', key)
      delete row.dataset.swipe
      row.removeAttribute('data-swipe-full')
      row.removeAttribute('data-swipe-drag')
      row.style.removeProperty('--lg-swipe-reveal')
      row.style.removeProperty('--lg-swipe-px')
      slide.style.transform = ''
    },
  }

  function down(e: PointerEvent) {
    if (e.button !== 0 || (e.target as Element).closest(`.${panes}`)) return
    mode = 'pending'
    startX = e.clientX
    startY = e.clientY
    startOffset = offset
  }
  function move(e: PointerEvent) {
    if (mode === 'idle') return
    const dx = e.clientX - startX
    const dy = e.clientY - startY
    if (mode === 'pending') {
      if (Math.abs(dy) > SLOP && Math.abs(dy) > Math.abs(dx)) {
        mode = 'idle'
        return
      }
      if (Math.abs(dx) <= SLOP) return
      measure()
      // Start only towards a side that has buttons, or to close an open row.
      const side = sideOf(startOffset + dx)
      if (!startOffset && (!side || !widths[side])) {
        mode = 'idle'
        return
      }
      mode = 'drag'
      if (current && current !== api) current.close()
      try {
        row.setPointerCapture(e.pointerId)
      } catch {
        /* synthetic or released pointer */
      }
      startX = e.clientX
    }
    let next = startOffset + (e.clientX - startX)
    const side = sideOf(next)
    if (!side || !widths[side]) next = 0
    else {
      const limit = options.fullSwipe() ? row.offsetWidth : widths[side]
      const over = Math.abs(next) - limit
      // Past the limit the content follows with resistance.
      if (over > 0) next = sign(side) * (limit + over * 0.25)
    }
    set(next, false)
  }
  function up() {
    if (closingPress || mode === 'drag') swallowUntil = performance.now() + 400
    closingPress = false
    if (mode !== 'drag') {
      mode = 'idle'
      return
    }
    mode = 'idle'
    const side = sideOf(offset)
    if (!side) return api.close()
    if (options.fullSwipe() && Math.abs(offset) >= fullPoint(side)) {
      api.close()
      options.onFull(side)
      return
    }
    if (Math.abs(offset) > widths[side] * 0.4) api.open(side)
    else api.close()
  }
  function cancel() {
    closingPress = false
    if (mode === 'drag') {
      const side = sideOf(offset)
      if (side && Math.abs(offset) > widths[side] * 0.4) api.open(side)
      else api.close()
    }
    mode = 'idle'
  }
  // The click that ends a drag is not a tap on the row.
  function click(e: MouseEvent) {
    if (performance.now() > swallowUntil) return
    swallowUntil = 0
    e.preventDefault()
    e.stopPropagation()
  }
  // Arrow keys open the buttons on that side; Escape closes them.
  function key(e: KeyboardEvent) {
    if ((e.target as Element).closest(`.${panes}`)) {
      if (e.key === 'Escape') {
        api.close()
        slide.querySelector<HTMLElement>('a,button,[tabindex]')?.focus()
      }
      return
    }
    const toward: SwipeSide | null =
      e.key === 'ArrowLeft' ? (rtl() ? 'leading' : 'trailing') : e.key === 'ArrowRight' ? rightward() : null
    if (e.key === 'Escape' && offset) {
      api.close()
      return
    }
    if (!toward) return
    e.preventDefault()
    // The key towards the open side closes it.
    if (offset && sideOf(offset) !== toward) return api.close()
    api.open(toward)
    pane(toward)?.querySelector<HTMLElement>('button:not(:disabled)')?.focus()
  }

  row.addEventListener('pointerdown', down)
  row.addEventListener('pointermove', move)
  row.addEventListener('pointerup', up)
  row.addEventListener('pointercancel', cancel)
  row.addEventListener('click', click, true)
  row.addEventListener('keydown', key)
  set(0, true)
  return api
}
