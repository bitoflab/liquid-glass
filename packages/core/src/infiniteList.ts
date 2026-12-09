/**
 * Load more: the helpers of GlassInfiniteList. A sentinel element sits at the
 * end of the list. When the scroll comes near the sentinel, the list loads
 * more items.
 */

/** The texts of the list footer. Replace them to translate the list. */
export interface InfiniteListLabels {
  /** Shows while a load runs. */
  loading: string
  /** Shows when no more items can load. An empty text shows nothing. */
  finished: string
  /** Shows after a load failed. A tap on it loads again. */
  error: string
}

export const INFINITE_LIST_LABELS: InfiniteListLabels = {
  loading: 'Loading…',
  finished: 'No more items',
  error: 'Could not load more. Tap to try again.',
}

/** The nearest ancestor of `el` that scrolls vertically, or `window`. */
export function scrollParent(el: Element): HTMLElement | Window {
  for (let n = el.parentElement; n && n !== document.body && n !== document.documentElement; n = n.parentElement) {
    const y = getComputedStyle(n).overflowY
    if (y === 'auto' || y === 'scroll' || y === 'overlay') return n
  }
  return window
}

/** The visible box of a scroller, in viewport coordinates. */
function viewBox(s: HTMLElement | Window) {
  if (s === window) return { top: 0, bottom: innerHeight, left: 0, right: innerWidth }
  const el = s as HTMLElement
  const r = el.getBoundingClientRect()
  const top = r.top + el.clientTop
  const left = r.left + el.clientLeft
  return { top, bottom: top + el.clientHeight, left, right: left + el.clientWidth }
}

export interface InfiniteOptions {
  /** The element that scrolls the list. Null or no function: the nearest scrolling ancestor, or the page. */
  scroller?: () => HTMLElement | Window | null
  /** How near the end the scroll must come before a load starts, in px. Default 300. */
  offset?: () => number
  /** `down`: the list grows at the bottom. `up`: it grows at the top, as a chat. Default `down`. */
  direction?: () => 'down' | 'up'
  /** True stops new loads: while a load runs, after the last item, after an error, or when disabled. */
  blocked: () => boolean
  /** Starts a load. */
  onLoad: () => void
  /** False: the first report of the observer, at once after the start, does not load. Default true. */
  immediate?: boolean
}

export interface InfiniteController {
  /** Starts a load when the sentinel is near the visible box of the scroller and no load is blocked. */
  check(): void
  /** Call after `offset`, `direction` or the scroller changed. */
  refresh(): void
  destroy(): void
}

/**
 * Watches `sentinel`, an empty element at the growing end of the list, with an
 * IntersectionObserver. When it comes within `offset` px of the visible box,
 * `onLoad` runs. A sentinel that is out of view to the side (for example in
 * a tab panel that does not show) does not load.
 */
export function attachInfinite(sentinel: HTMLElement, options: InfiniteOptions): InfiniteController {
  const scroller = () => options.scroller?.() ?? scrollParent(sentinel)
  const offset = () => Math.max(0, options.offset?.() ?? 300)
  const up = () => options.direction?.() === 'up'
  let io: IntersectionObserver | null = null
  let skip = options.immediate === false

  function check() {
    if (options.blocked() || !sentinel.isConnected || !sentinel.getClientRects().length) return
    const box = viewBox(scroller())
    if (box.bottom <= box.top) return
    const r = sentinel.getBoundingClientRect()
    // A sentinel beside the box, as in a hidden tab panel, does not count.
    if (r.right < box.left || r.left > box.right) return
    const gap = up() ? box.top - r.bottom : r.top - box.bottom
    if (gap <= offset()) options.onLoad()
  }

  function refresh() {
    io?.disconnect()
    const s = scroller()
    const px = `${offset()}px`
    io = new IntersectionObserver((entries) => {
      if (skip) return void (skip = false)
      if (entries.some((e) => e.isIntersecting)) check()
    }, {
      root: s === window ? null : (s as HTMLElement),
      rootMargin: up() ? `${px} 0px 0px 0px` : `0px 0px ${px} 0px`,
    })
    io.observe(sentinel)
  }
  refresh()

  return {
    check,
    refresh,
    destroy: () => io?.disconnect(),
  }
}
