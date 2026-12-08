/** Home Screen widgets: the Smart Stack pages one widget at a time, from top to bottom. */
import { reduced } from './cover'
import { wake } from './engine/engine'

/** The page in view: the scroll position in whole track heights. */
export function stackPage(track: HTMLElement): number {
  const h = track.clientHeight
  if (!h) return 0
  return Math.max(0, Math.min(track.children.length - 1, Math.round(track.scrollTop / h)))
}

/** Scrolls the track to page `i`. */
export function scrollStackTo(track: HTMLElement, i: number, animate = true): void {
  track.scrollTo({ top: i * track.clientHeight, behavior: animate && !reduced() ? 'smooth' : 'auto' })
}

/**
 * Calls `onPage(i)` when the page in view changes, `onScroll()` on each scroll
 * (to show the page dots), and `onCount(n)` when the number of pages changes.
 * Returns a function that stops it.
 */
export function trackStack(track: HTMLElement, handlers: { onPage: (i: number) => void; onScroll?: () => void; onCount: (n: number) => void }): () => void {
  let page = stackPage(track)
  const scroll = () => {
    handlers.onScroll?.()
    wake(200)
    const i = stackPage(track)
    if (i !== page) handlers.onPage((page = i))
  }
  const count = () => handlers.onCount(track.children.length)
  const mo = new MutationObserver(count)
  mo.observe(track, { childList: true })
  track.addEventListener('scroll', scroll, { passive: true })
  count()
  return () => {
    mo.disconnect()
    track.removeEventListener('scroll', scroll)
  }
}
