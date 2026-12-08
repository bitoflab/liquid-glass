/**
 * Paging helpers for a horizontal scroll box whose children are pages or
 * cards that snap into place.
 */

const smooth = () => !matchMedia('(prefers-reduced-motion: reduce)').matches

/** The start edge where a child snaps, from the track's scroll padding. */
function snapLeft(track: HTMLElement) {
  return parseFloat(getComputedStyle(track).scrollPaddingLeft) || 0
}

/**
 * The index of the child that is in the snap position now. The track must be
 * positioned, so the offsets of its children start at its edge.
 */
export function pageAt(track: HTMLElement): number {
  const kids = track.children
  if (!kids.length) return 0
  // At the end the last child can stop short of the snap position.
  if (track.scrollLeft + track.clientWidth >= track.scrollWidth - 2) return kids.length - 1
  const x = track.scrollLeft + snapLeft(track)
  let best = 0
  let dist = Infinity
  for (let i = 0; i < kids.length; i++) {
    const d = Math.abs((kids[i] as HTMLElement).offsetLeft - x)
    if (d < dist) {
      dist = d
      best = i
    }
  }
  return best
}

/** The page that a smooth scroll goes to. Until it gets there, `trackPages` reports nothing. */
const heading = new WeakMap<HTMLElement, number>()

/** Scrolls the track so child `i` is in the snap position. */
export function scrollToPage(track: HTMLElement, i: number, animate = true) {
  const kid = track.children[i] as HTMLElement | undefined
  if (!kid) return
  const glide = animate && smooth()
  if (glide) heading.set(track, i)
  else heading.delete(track)
  track.scrollTo({ left: kid.offsetLeft - snapLeft(track), behavior: glide ? 'smooth' : 'auto' })
}

/**
 * Calls `onPage` with the child in the snap position while the track scrolls
 * (once a frame), and `onCount` when the number of children changes. Returns a
 * function that stops it.
 */
export function trackPages(track: HTMLElement, onPage: (i: number) => void, onCount: (n: number) => void): () => void {
  let frame = 0
  let quiet = 0
  // A smooth scroll to a page passes the pages between: report only its end.
  const report = () => {
    const i = pageAt(track)
    const to = heading.get(track)
    if (to !== undefined && i !== to) return
    heading.delete(track)
    onPage(i)
  }
  const scroll = () => {
    frame ||= requestAnimationFrame(() => {
      frame = 0
      report()
    })
    // If the scroll stops short of the page (it was cut off), report where it stopped.
    clearTimeout(quiet)
    quiet = window.setTimeout(() => {
      heading.delete(track)
      report()
    }, 300)
  }
  // A touch, the wheel or a key take over from a smooth scroll.
  const takeOver = () => heading.delete(track)
  track.addEventListener('scroll', scroll, { passive: true })
  track.addEventListener('pointerdown', takeOver, { passive: true })
  track.addEventListener('wheel', takeOver, { passive: true })
  const mo = new MutationObserver(() => onCount(track.children.length))
  mo.observe(track, { childList: true })
  onCount(track.children.length)
  return () => {
    cancelAnimationFrame(frame)
    clearTimeout(quiet)
    track.removeEventListener('scroll', scroll)
    track.removeEventListener('pointerdown', takeOver)
    track.removeEventListener('wheel', takeOver)
    mo.disconnect()
  }
}
