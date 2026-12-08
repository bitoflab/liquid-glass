import { reduced, spring } from './cover'
import { wake } from './engine/engine'

/** The app icons on one folder page: 3 columns × 3 rows. */
export const FOLDER_PAGE = 9

/**
 * The open and close motion of a Home Screen folder. The glass panel grows out
 * of the folder icon (`tile`), and the title and the icons fade in. Closing
 * runs the motion back. `el` is the open folder: it holds `.lg-folder__panel`.
 * Resolves when the motion ends.
 */
export function folderMotion(el: HTMLElement, tile: Element | null | undefined, entering: boolean): Promise<void> {
  const panel = el.querySelector<HTMLElement>('.lg-folder__panel')
  const fade = [...el.querySelectorAll<HTMLElement>('.lg-folder__title, .lg-folder__grid, .lg-folder__dots')]
  const slow = !reduced()
  const ms = slow ? (entering ? 480 : 340) : 150
  const easing = entering ? spring() : 'cubic-bezier(0.4, 0, 0.6, 1)'
  // A closing folder lets presses through (see `.is-closing`).
  el.classList.toggle('is-closing', !entering)
  // A new motion replaces one that still runs, such as a close that turns into an open.
  for (const e of panel ? [panel, ...fade] : fade) for (const a of e.getAnimations()) a.cancel()
  const all: Animation[] = []
  if (panel && tile?.isConnected && slow) {
    const p = panel.getBoundingClientRect()
    const t = tile.getBoundingClientRect()
    if (p.width && p.height) {
      const from = `translate(${t.left - p.left}px, ${t.top - p.top}px) scale(${t.width / p.width}, ${t.height / p.height})`
      const frames = [{ transform: from }, { transform: 'none' }]
      if (!entering) frames.reverse()
      panel.style.transformOrigin = '0 0'
      all.push(panel.animate(frames, { duration: ms, easing, fill: entering ? 'none' : 'forwards' }))
    }
  } else if (panel) {
    const frames = [{ opacity: 0 }, { opacity: 1 }]
    if (!entering) frames.reverse()
    all.push(panel.animate(frames, { duration: ms, fill: entering ? 'none' : 'forwards' }))
  }
  // The content shows only once the panel is large.
  const frames = [{ opacity: 0 }, { opacity: 1 }]
  if (!entering) frames.reverse()
  for (const f of fade) all.push(f.animate(frames, { duration: ms * 0.7, delay: entering ? ms * 0.3 : 0, easing: 'ease', fill: 'both' }))
  // The glass follows the panel on each frame.
  wake(ms + 100)
  return Promise.all(all.map((a) => a.finished)).then(
    () => {
      for (const a of all) if (entering) a.cancel()
    },
    () => {},
  )
}

/**
 * Follows the pages of a folder grid that scrolls sideways, one page of
 * `FOLDER_PAGE` icons at a time. Each page fills row by row, 3 icons a row.
 * Calls `onPage` and `onCount` when they change. Returns a function that
 * stops it.
 */
export function trackFolder(grid: HTMLElement, on: { onPage: (page: number) => void; onCount: (count: number) => void }): () => void {
  let page = -1
  let count = -1
  const place = () => {
    ;[...grid.children].forEach((c, i) => {
      const s = (c as HTMLElement).style
      const at = i % FOLDER_PAGE
      s.gridColumn = String(Math.floor(i / FOLDER_PAGE) * 3 + (at % 3) + 1)
      s.gridRow = String(Math.floor(at / 3) + 1)
    })
    update()
  }
  const update = () => {
    const w = grid.clientWidth || 1
    const p = Math.round(grid.scrollLeft / w)
    const c = Math.max(1, Math.ceil(grid.children.length / FOLDER_PAGE))
    if (p !== page) on.onPage((page = p))
    if (c !== count) on.onCount((count = c))
  }
  const mo = new MutationObserver(place)
  mo.observe(grid, { childList: true })
  grid.addEventListener('scroll', update, { passive: true })
  place()
  return () => {
    mo.disconnect()
    grid.removeEventListener('scroll', update)
  }
}

/** Scrolls a folder grid to `page`. */
export function scrollFolderTo(grid: HTMLElement, page: number, smooth = true): void {
  grid.scrollTo({ left: page * grid.clientWidth, behavior: smooth && !reduced() ? 'smooth' : 'auto' })
}

/**
 * The hide timer of a HUD. `poke()` shows the HUD and starts the timer again.
 * `hold(true)` keeps it on screen, such as during a drag; `hold(false)` starts
 * the timer again. `stop()` clears the timer.
 */
export function hudTimer(hide: () => void, ms: () => number) {
  let timer = 0
  let held = false
  const start = () => {
    clearTimeout(timer)
    if (!held) timer = window.setTimeout(hide, ms())
  }
  return {
    poke: start,
    hold(on: boolean) {
      held = on
      if (on) clearTimeout(timer)
      else start()
    },
    stop: () => clearTimeout(timer),
  }
}
