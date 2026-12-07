// Pull to refresh, as SwiftUI `refreshable`. A drag down at the top of the
// scroller moves the content down and shows an activity indicator. Past the
// threshold, the release starts the refresh. The content stays down until the
// refresh ends.
//
// It works on the DOM directly, so a drag does not render the component again.
// It writes data attributes and CSS variables only:
// - `data-pull="pull|ready|refreshing"` while the content is down.
// - `data-pull-drag` during a drag.
// - `--lg-pull`: how far the content moved, in px.
// - `--lg-pull-progress`: 0 to 1, how near the drag is to the threshold.

export interface PullOptions {
  /** Starts the refresh. Return a promise: the indicator spins until it settles. */
  onRefresh: () => unknown
  /** True stops new pulls. */
  disabled?: () => boolean
  /** The pull distance that starts a refresh, in px. Default 80. */
  threshold?: () => number | undefined
}

export interface PullController {
  /** Shows the indicator and runs `onRefresh`, as a pull does. */
  refresh(): Promise<void>
  destroy(): void
}

/** Where the content rests while the refresh runs, in px. */
const HOLD = 64
const SLOP = 6

/** The nearest ancestor of `el` that scrolls vertically, or `window`. */
function scrollParent(el: HTMLElement): HTMLElement | Window {
  for (let n = el.parentElement; n && n !== document.body; n = n.parentElement) {
    const y = getComputedStyle(n).overflowY
    if (y === 'auto' || y === 'scroll') return n
  }
  return window
}

/**
 * Adds pull to refresh to `root`. `scroller` gives the element that scrolls
 * the content, or null for the nearest scrolling ancestor (or the page).
 * Only touch input pulls: a mouse has no pull gesture.
 */
export function attachPull(root: HTMLElement, scroller: () => HTMLElement | Window | null, options: PullOptions): PullController {
  let tracking = false
  let decided = false
  let refreshing = false
  let startX = 0
  let startY = 0
  let pull = 0

  const threshold = () => options.threshold?.() ?? 80
  const atTop = () => {
    const s = scroller() ?? scrollParent(root)
    return (s === window ? window.scrollY : (s as HTMLElement).scrollTop) <= 0
  }
  const show = (px: number, mode: 'pull' | 'ready' | 'refreshing' | null) => {
    pull = px
    root.style.setProperty('--lg-pull', `${px}px`)
    root.style.setProperty('--lg-pull-progress', String(mode === 'refreshing' ? 1 : Math.min(1, px / threshold())))
    if (mode) root.dataset.pull = mode
    else delete root.dataset.pull
  }

  const start = (e: TouchEvent) => {
    tracking = false
    if (refreshing || options.disabled?.() || e.touches.length !== 1 || !atTop()) return
    tracking = true
    decided = false
    startX = e.touches[0].clientX
    startY = e.touches[0].clientY
  }
  const move = (e: TouchEvent) => {
    if (!tracking) return
    const dx = e.touches[0].clientX - startX
    const dy = e.touches[0].clientY - startY
    if (!decided) {
      if (Math.abs(dx) < SLOP && Math.abs(dy) < SLOP) return
      decided = true
      // Only a drag down at the top pulls. Other drags scroll as usual.
      if (dy <= 0 || Math.abs(dx) > Math.abs(dy) || !atTop()) {
        tracking = false
        return
      }
      root.dataset.pullDrag = ''
    }
    if (e.cancelable) e.preventDefault()
    // The pull resists more the further it goes.
    const d = Math.max(0, dy)
    const px = (d * 0.55) / (1 + d / 900)
    show(px, px >= threshold() ? 'ready' : 'pull')
  }
  const end = () => {
    if (!tracking) return
    tracking = false
    delete root.dataset.pullDrag
    if (pull >= threshold()) void refresh()
    else show(0, null)
  }

  async function refresh() {
    if (refreshing) return
    refreshing = true
    show(HOLD, 'refreshing')
    try {
      await options.onRefresh()
    } catch {
      /* the caller reports its own errors */
    } finally {
      refreshing = false
      if (root.isConnected) show(0, null)
    }
  }

  root.addEventListener('touchstart', start, { passive: true })
  // Not passive: the pull must stop the page from scrolling.
  root.addEventListener('touchmove', move, { passive: false })
  root.addEventListener('touchend', end)
  root.addEventListener('touchcancel', end)
  return {
    refresh,
    destroy() {
      root.removeEventListener('touchstart', start)
      root.removeEventListener('touchmove', move)
      root.removeEventListener('touchend', end)
      root.removeEventListener('touchcancel', end)
    },
  }
}
