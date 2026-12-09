/** Expandable text: clamps a text to a number of lines, with an ellipsis and a "more" link. */
import { reduced } from './cover'

/** Where the ellipsis goes. `middle` keeps the end of a file name, such as "Report…final.pdf". */
export type EllipsisPosition = 'start' | 'middle' | 'end'

/**
 * The text with only `count` characters kept and `dots` in place of the
 * rest. `chars` is the text split into characters (`Array.from(text)`), so an
 * emoji is never cut in two.
 */
export function ellipsisText(chars: readonly string[], count: number, position: EllipsisPosition = 'end', dots = '…'): string {
  const n = Math.max(0, Math.min(count, chars.length))
  if (position === 'start') return dots + chars.slice(chars.length - n).join('').trimStart()
  if (position === 'middle') {
    const head = Math.ceil(n / 2)
    return chars.slice(0, head).join('').trimEnd() + dots + chars.slice(chars.length - (n - head)).join('').trimStart()
  }
  return chars.slice(0, n).join('').trimEnd() + dots
}

export interface ClampOptions {
  rows: number
  position?: EllipsisPosition
  dots?: string
}

/**
 * Finds the longest clamped text that fits in `rows` lines. `box` is a hidden
 * copy of the text box, with the same width and font. `text` is an element in
 * it that gets each try; `action` is the "more" link after it, or null.
 * Returns null when the full text fits without the link. After the call,
 * `box` holds the result, so its height is the clamped height.
 */
export function clampText(box: HTMLElement, text: HTMLElement, action: HTMLElement | null, content: string, options: ClampOptions): string | null {
  const rows = Math.max(1, Math.floor(options.rows))
  const height = () => box.getBoundingClientRect().height
  const show = (on: boolean) => action && (action.hidden = !on)
  // The height of `rows` lines, from a text of that many lines.
  show(false)
  text.textContent = Array(rows).fill('X').join('\n')
  const max = height() + 0.5
  text.textContent = content
  if (height() <= max) return null
  show(true)
  const chars = Array.from(content)
  const fits = (n: number) => {
    text.textContent = ellipsisText(chars, n, options.position, options.dots)
    return height() <= max
  }
  let lo = 0
  let hi = chars.length - 1
  while (lo < hi) {
    const mid = Math.ceil((lo + hi) / 2)
    if (fits(mid)) lo = mid
    else hi = mid - 1
  }
  const result = ellipsisText(chars, lo, options.position, options.dots)
  text.textContent = result
  return result
}

/**
 * Animates the height of `el` from `from` to `to` px, with the overflow
 * clipped. With reduced motion, it does not animate. Resolves at the end, or
 * when a newer call cancels it.
 */
export function animateHeight(el: HTMLElement, from: number, to: number): Promise<void> {
  el.getAnimations().forEach((a) => a.cancel())
  if (reduced() || Math.abs(from - to) < 1) return Promise.resolve()
  const a = el.animate([{ height: `${from}px`, overflow: 'clip' }, { height: `${to}px`, overflow: 'clip' }], {
    duration: 420,
    easing: 'cubic-bezier(0.32, 0.72, 0, 1)',
  })
  return a.finished.then(
    () => {},
    () => {},
  )
}

/**
 * Calls `onChange` when the width of `el` changes, and when web fonts finish
 * loading. Returns a function that stops it.
 */
export function watchTextBox(el: HTMLElement, onChange: () => void): () => void {
  let width = el.getBoundingClientRect().width
  const ro = new ResizeObserver(() => {
    const w = el.getBoundingClientRect().width
    if (Math.abs(w - width) < 0.5) return
    width = w
    onChange()
  })
  ro.observe(el)
  const fonts = document.fonts
  let live = true
  const loaded = () => live && onChange()
  fonts?.addEventListener('loadingdone', loaded)
  fonts?.ready.then(loaded)
  return () => {
    live = false
    ro.disconnect()
    fonts?.removeEventListener('loadingdone', loaded)
  }
}
