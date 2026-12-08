// The fast-scroll thumb: a glass grip at the edge of long content.

export interface ScrollState {
  /** The scroll position, 0 (top) to 1 (bottom). */
  fraction: number
  /** The visible part of the content, 0 to 1. */
  view: number
  /** The content is taller than the view. */
  scrollable: boolean
}

function box(source: HTMLElement | Window) {
  if (source instanceof Window) {
    const d = document.scrollingElement ?? document.documentElement
    return { y: window.scrollY, view: window.innerHeight, total: d.scrollHeight }
  }
  return { y: source.scrollTop, view: source.clientHeight, total: source.scrollHeight }
}

/** The scroll state of `source`. */
export function scrollState(source: HTMLElement | Window): ScrollState {
  const m = box(source)
  const range = m.total - m.view
  return {
    fraction: range > 0 ? Math.min(1, Math.max(0, m.y / range)) : 0,
    view: m.total > 0 ? Math.min(1, m.view / m.total) : 1,
    scrollable: range > 1,
  }
}

/** Scrolls `source` to `fraction` (0 = top, 1 = bottom) at once. */
export function scrollToFraction(source: HTMLElement | Window, fraction: number): void {
  const m = box(source)
  const top = Math.min(1, Math.max(0, fraction)) * Math.max(0, m.total - m.view)
  source.scrollTo({ top, behavior: 'instant' })
}

/**
 * Calls `onScroll` with the scroll state of `source` once a frame while it
 * scrolls, and when the content changes size. `user` is true for a scroll
 * event, false for a size change. Returns a function that stops it.
 */
export function trackScroll(source: HTMLElement | Window, onScroll: (state: ScrollState, user: boolean) => void): () => void {
  let raf = 0
  let user = false
  const update = () => {
    raf = 0
    onScroll(scrollState(source), user)
    user = false
  }
  const onEvent = () => {
    user = true
    if (!raf) raf = requestAnimationFrame(update)
  }
  const onSize = () => {
    if (!raf) raf = requestAnimationFrame(update)
  }
  const resize = new ResizeObserver(onSize)
  const el = source instanceof Window ? document.documentElement : source
  resize.observe(el)
  for (const c of el.children) resize.observe(c)
  source.addEventListener('scroll', onEvent, { passive: true })
  update()
  return () => {
    source.removeEventListener('scroll', onEvent)
    cancelAnimationFrame(raf)
    resize.disconnect()
  }
}
