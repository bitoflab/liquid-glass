// Scroll tracking for bars that float above scrolling content: the scroll edge
// effect and the tab bar that minimizes on scroll.

import { floats } from './largeTitle'

export interface ScrollEdges {
  /** Content is hidden above the top edge. */
  top: boolean
  /** Content is hidden below the bottom edge. */
  bottom: boolean
}

function metrics(source: HTMLElement | Window) {
  if (source instanceof Window) {
    const d = document.scrollingElement ?? document.documentElement
    return { y: window.scrollY, view: window.innerHeight, total: d.scrollHeight }
  }
  return { y: source.scrollTop, view: source.clientHeight, total: source.scrollHeight }
}

/**
 * Calls `onChange` when content goes under or comes out from under the top or
 * bottom edge of `source`. Returns a function that stops it, or null when
 * `bar` scrolls with the content (then no content is ever under it).
 */
export function trackScrollEdges(bar: HTMLElement, source: HTMLElement | Window, onChange: (edges: ScrollEdges) => void): (() => void) | null {
  if (!floats(bar, source)) return null
  let raf = 0
  let last = ''
  const update = () => {
    raf = 0
    const m = metrics(source)
    const edges = { top: m.y > 0.5, bottom: m.y + m.view < m.total - 1 }
    const key = `${edges.top}|${edges.bottom}`
    if (key === last) return
    last = key
    onChange(edges)
  }
  const schedule = () => {
    if (!raf) raf = requestAnimationFrame(update)
  }
  // The content can grow or shrink without a scroll.
  const resize = new ResizeObserver(schedule)
  const box = source instanceof Window ? document.documentElement : source
  resize.observe(box)
  if (box.firstElementChild) resize.observe(box.firstElementChild)
  source.addEventListener('scroll', schedule, { passive: true })
  if (source instanceof Window) addEventListener('resize', schedule)
  update()
  return () => {
    source.removeEventListener('scroll', schedule)
    if (source instanceof Window) removeEventListener('resize', schedule)
    cancelAnimationFrame(raf)
    resize.disconnect()
  }
}

/**
 * Calls `onChange(true)` when `source` scrolls down by more than `threshold`
 * px, and `onChange(false)` when it scrolls back up by that much or reaches the
 * top. Returns a function that stops it, or null when `bar` scrolls with the
 * content. `current` reads the state as the caller has it, so a change made
 * elsewhere (a tap that expands the bar) starts a new count from there.
 */
export function trackScrollDown(
  bar: HTMLElement,
  source: HTMLElement | Window,
  onChange: (down: boolean) => void,
  current?: () => boolean,
  threshold = 24,
): (() => void) | null {
  if (!floats(bar, source)) return null
  let raf = 0
  let anchor = metrics(source).y
  let down = false
  const update = () => {
    raf = 0
    const { y, view, total } = metrics(source)
    // Rubber-band scrolling past the ends does not count.
    const clamped = Math.max(0, Math.min(y, Math.max(0, total - view)))
    const outside = current?.()
    if (outside !== undefined && outside !== down) {
      down = outside
      anchor = clamped
    }
    let next = down
    if (clamped <= 4) next = false
    else if (clamped - anchor > threshold) next = true
    else if (anchor - clamped > threshold) next = false
    // The anchor follows the scroll in the current direction.
    if (next ? clamped > anchor : clamped < anchor) anchor = clamped
    if (next !== down) {
      down = next
      anchor = clamped
      onChange(down)
    }
  }
  const schedule = () => {
    if (!raf) raf = requestAnimationFrame(update)
  }
  source.addEventListener('scroll', schedule, { passive: true })
  return () => {
    source.removeEventListener('scroll', schedule)
    cancelAnimationFrame(raf)
  }
}
