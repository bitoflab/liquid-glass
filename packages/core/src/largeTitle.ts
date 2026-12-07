// The nav bar large title that collapses on scroll, as on iOS. The title moves
// up with the content and goes under the button row; then the small title
// fades in. The CSS reads `--lg-title-h` and `--lg-title-shift`.

export interface LargeTitleState {
  /** Content is under the bar: show the scroll edge effect. */
  scrolled: boolean
  /** The large title is gone: show the small title. */
  collapsed: boolean
}

/** True when `bar` stays in place while `source` scrolls. */
export function floats(bar: HTMLElement, source: HTMLElement | Window) {
  if (source instanceof HTMLElement && !source.contains(bar)) return true
  for (let n: HTMLElement | null = bar; n && n !== source && n !== document.body; n = n.parentElement) {
    const p = getComputedStyle(n).position
    if (p === 'fixed' || p === 'sticky') return true
  }
  return false
}

/**
 * Makes the large `title` in `bar` follow the scroll of `source`. Returns a
 * function that stops it, or null when the bar scrolls with the content
 * (then the title stays as it is).
 */
export function trackLargeTitle(
  bar: HTMLElement,
  title: HTMLElement,
  source: HTMLElement | Window,
  onChange: (state: LargeTitleState) => void,
): (() => void) | null {
  if (!floats(bar, source)) return null
  let raf = 0
  let height = 0
  const measure = () => {
    height = title.offsetHeight
    bar.style.setProperty('--lg-title-h', `${height}px`)
  }
  const update = () => {
    raf = 0
    const y = source instanceof Window ? window.scrollY : source.scrollTop
    bar.style.setProperty('--lg-title-shift', `${Math.min(Math.max(y, 0), height)}px`)
    onChange({ scrolled: y > 0, collapsed: height > 0 && y >= height - 2 })
  }
  const onScroll = () => {
    if (!raf) raf = requestAnimationFrame(update)
  }
  const resize = new ResizeObserver(() => {
    measure()
    update()
  })
  measure()
  resize.observe(title)
  source.addEventListener('scroll', onScroll, { passive: true })
  update()
  return () => {
    source.removeEventListener('scroll', onScroll)
    cancelAnimationFrame(raf)
    resize.disconnect()
    bar.style.removeProperty('--lg-title-shift')
    bar.style.removeProperty('--lg-title-h')
  }
}
