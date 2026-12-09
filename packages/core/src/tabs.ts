/**
 * Tabs: the helpers of GlassTabs. A header of tab titles, and a track of
 * panels under it that a swipe can move.
 */
import { pageAt, scrollToPage, trackPages } from './carousel'
import { reduced } from './cover'
import { scrollParent } from './infiniteList'

/** The value of a tab in `v-model`: its `name`, or its index when it has no name. */
export function tabValue(name: string | number | null | undefined, index: number): string | number {
  return name ?? index
}

/**
 * Runs a before-change hook. Resolves true when the change can go on: the
 * hook returns true, or a promise of true. False, a rejected promise or an
 * error cancels the change. No hook: true.
 */
export async function allowTabChange<T>(hook: ((value: T) => unknown) | undefined, value: T): Promise<boolean> {
  if (!hook) return true
  try {
    return !!(await hook(value))
  } catch {
    return false
  }
}

/** Scrolls a row of tabs sideways so that `tab` is in the centre of the row. The row must be positioned. */
export function centerTab(row: HTMLElement, tab: HTMLElement | null | undefined, animate = true) {
  if (!tab || row.scrollWidth <= row.clientWidth) return
  const left = tab.offsetLeft - (row.clientWidth - tab.offsetWidth) / 2
  row.scrollTo({ left: Math.max(0, left), behavior: animate && !reduced() ? 'smooth' : 'auto' })
}

/**
 * Calls `onStuck` with true while a `position: sticky` header sits at its
 * `top` offset, and with false while it scrolls with the content. Returns a
 * function that stops it.
 */
export function trackStuck(header: HTMLElement, offset: number, onStuck: (stuck: boolean) => void): () => void {
  const s = scrollParent(header)
  const io = new IntersectionObserver(
    ([e]) => {
      const top = e.rootBounds?.top ?? 0
      onStuck(e.intersectionRatio < 1 && e.boundingClientRect.top <= top + 1)
    },
    { root: s === window ? null : (s as HTMLElement), rootMargin: `${-(offset + 1)}px 0px 0px 0px`, threshold: [1] },
  )
  io.observe(header)
  return () => io.disconnect()
}

export interface TabTrackOptions {
  /** The index of the active panel. */
  active: () => number
  /**
   * A swipe stopped on panel `index`. Resolve true to make it active. On
   * false the track moves back to the active panel.
   */
  onSwipe: (index: number) => boolean | Promise<boolean>
}

export interface TabTrack {
  /** Moves the track to panel `index`. */
  go(index: number, animate: boolean): void
  destroy(): void
}

/**
 * The track of tab panels: a horizontal scroll box that snaps to each panel.
 * It reports a swipe when the scroll stops on another panel, and keeps the
 * active panel in place when the track changes size.
 */
export function attachTabTrack(track: HTMLElement, options: TabTrackOptions): TabTrack {
  let settle = 0
  let busy = false
  const stop = trackPages(
    track,
    () => {
      clearTimeout(settle)
      settle = window.setTimeout(async () => {
        const i = pageAt(track)
        if (busy || i === options.active()) return
        busy = true
        const ok = await options.onSwipe(i)
        busy = false
        if (!ok) scrollToPage(track, options.active())
      }, 120)
    },
    () => {},
  )
  // Only a new width moves the track: the height changes with each panel.
  let width = -1
  const ro = new ResizeObserver(() => {
    if (track.clientWidth === width) return
    width = track.clientWidth
    scrollToPage(track, options.active(), false)
  })
  ro.observe(track)
  return {
    go: (i, animate) => i !== pageAt(track) && scrollToPage(track, i, animate),
    destroy() {
      clearTimeout(settle)
      stop()
      ro.disconnect()
    },
  }
}
