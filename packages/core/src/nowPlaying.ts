/** Now Playing: the labels and the scrolling text of long titles. */
import { reduced } from './cover'

/** The texts of the Now Playing card. Replace them to translate the card. */
export interface NowPlayingLabels {
  /** The accessible name of the card. */
  player: string
  play: string
  pause: string
  previous: string
  next: string
  airplay: string
  /** The accessible name of the scrubber. */
  position: string
  volume: string
  /** The accessible value of the scrubber, such as "1:02 of 3:45". */
  time: (time: string, duration: string) => string
}

export const NOW_PLAYING_LABELS: NowPlayingLabels = {
  player: 'Now Playing',
  play: 'Play',
  pause: 'Pause',
  previous: 'Previous',
  next: 'Next',
  airplay: 'AirPlay',
  position: 'Position',
  volume: 'Volume',
  time: (time, duration) => `${time} of ${duration}`,
}

/** The space between the text and its copy in a scrolling line, in px. */
export const MARQUEE_GAP = 32

/**
 * Watches a line of text that can be too long. `line` clips its first child.
 * When the child text is wider than the line, `change` gets the scroll
 * distance (the text width and the gap) and the time of one loop in seconds.
 * Else it gets 0. With reduced motion, it always gets 0. A change of the text
 * measures again. Returns a function that stops the watch.
 */
export function trackMarquee(line: HTMLElement, change: (distance: number, seconds: number) => void): () => void {
  let last = -1
  const measure = () => {
    const text = line.firstElementChild as HTMLElement | null
    // scrollWidth: the full text, also while the text is cut with an ellipsis.
    const width = text?.scrollWidth ?? 0
    const distance = text && !reduced() && width > line.clientWidth + 1 ? width + MARQUEE_GAP : 0
    if (distance === last) return
    last = distance
    // 30 px a second. The text stops for the first quarter of each loop.
    change(distance, distance ? distance / 30 / 0.75 : 0)
  }
  const ro = new ResizeObserver(measure)
  ro.observe(line)
  const mo = new MutationObserver(measure)
  mo.observe(line, { subtree: true, childList: true, characterData: true })
  measure()
  return () => {
    ro.disconnect()
    mo.disconnect()
  }
}
