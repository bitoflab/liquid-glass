/** Back to top: the labels, the scroll target, the scroll and the status bar tap. */
import { reduced } from './cover'

/** The texts of the back-to-top button. Replace them to translate the view. */
export interface BackTopLabels {
  /** The accessible name of the button. */
  label: string
}

export const BACK_TOP_LABELS: BackTopLabels = {
  label: 'Scroll to Top',
}

/**
 * The element that scrolls: `target` (an element or a CSS selector), else
 * `fallback`, else the window.
 */
export function scrollTarget(target: HTMLElement | string | null | undefined, fallback?: HTMLElement | null): HTMLElement | Window {
  if (typeof target === 'string') return document.querySelector<HTMLElement>(target) ?? fallback ?? window
  return target ?? fallback ?? window
}

/** The scroll position of `source`, in px from the top. */
export function scrollTopOf(source: HTMLElement | Window): number {
  return source instanceof Window ? window.scrollY : source.scrollTop
}

/**
 * Scrolls `source` to the top. It scrolls smoothly, unless `immediate` is
 * true or the user asks for reduced motion: then it jumps.
 */
export function scrollToTop(source: HTMLElement | Window, immediate = false): void {
  source.scrollTo({ top: 0, behavior: immediate || reduced() ? 'auto' : 'smooth' })
}

/**
 * Calls `onChange(true)` when `source` scrolls to `offset()` px or more, and
 * `onChange(false)` when it scrolls back above it. It calls `onChange` once at
 * the start. Returns a function that stops it.
 */
export function trackScrollPast(source: HTMLElement | Window, offset: () => number, onChange: (past: boolean) => void): () => void {
  let raf = 0
  let last: boolean | null = null
  const update = () => {
    raf = 0
    const past = scrollTopOf(source) >= offset()
    if (past === last) return
    last = past
    onChange(past)
  }
  const schedule = () => {
    if (!raf) raf = requestAnimationFrame(update)
  }
  source.addEventListener('scroll', schedule, { passive: true })
  update()
  return () => {
    source.removeEventListener('scroll', schedule)
    cancelAnimationFrame(raf)
  }
}

/** The box that a floating control sits in: the GlassSurface of `el`, else the viewport. */
function hostBox(el: HTMLElement) {
  const surface = el.closest<HTMLElement>('.lg-surface')
  if (surface) return { root: surface as ParentNode, bottom: surface.getBoundingClientRect().bottom }
  return { root: document as ParentNode, bottom: innerHeight }
}

/**
 * The space that a tab bar takes at the bottom of the GlassSurface of `el`
 * (or of the viewport): the distance from the bottom edge to the top of the
 * tab bar, in px. 0 when there is no visible tab bar near the bottom edge.
 * `tabBar` gets the tab bar element, or null.
 */
export function tabBarLift(el: HTMLElement): { lift: number; tabBar: HTMLElement | null } {
  const { root, bottom } = hostBox(el)
  for (const bar of root.querySelectorAll<HTMLElement>('.lg-tabbar')) {
    const r = bar.getBoundingClientRect()
    if (!r.height) continue
    // Only a bar at the bottom edge: not a bar in a sidebar or a sheet higher up.
    if (bottom - r.bottom > 120) continue
    return { lift: Math.max(0, Math.round(bottom - r.top)), tabBar: bar }
  }
  return { lift: 0, tabBar: null }
}

const CONTROLS = 'button, a[href], input, select, textarea, label, summary, [role=button], [role=link], [role=slider], [contenteditable=""], [contenteditable=true], [tabindex]:not([tabindex="-1"])'

/** The height of the status bar of `area`: its GlassStatusBar, else the top safe area (20 px at least). */
function statusBarHeight(area: HTMLElement): number {
  const top = area === document.documentElement ? 0 : area.getBoundingClientRect().top
  const bar = area.querySelector('.lg-statusbar')
  if (bar) return bar.getBoundingClientRect().bottom - top
  const probe = document.createElement('div')
  probe.style.cssText = 'position:fixed;visibility:hidden;height:env(safe-area-inset-top, 0px)'
  document.body.appendChild(probe)
  const safe = probe.getBoundingClientRect().height
  probe.remove()
  return Math.max(20, safe)
}

/**
 * Calls `onTap` on a tap at the top edge of `area`, as a tap on the status bar
 * of iOS. The top edge is the GlassStatusBar in `area`, else the top safe area
 * (20 px at least). A tap on a control there does not count. Returns a
 * function that stops it.
 */
export function attachStatusBarTap(area: HTMLElement, onTap: () => void): () => void {
  const click = (e: MouseEvent) => {
    if (e.button !== 0 || e.defaultPrevented) return
    if (e.target instanceof Element && e.target.closest(CONTROLS)) return
    const top = area === document.documentElement ? 0 : area.getBoundingClientRect().top
    if (e.clientY - top > statusBarHeight(area)) return
    onTap()
  }
  area.addEventListener('click', click)
  return () => area.removeEventListener('click', click)
}
