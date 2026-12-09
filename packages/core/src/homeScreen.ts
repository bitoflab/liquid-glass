/**
 * Home Screen: pages of app icons and folders in a 4 × 6 grid, the moves of
 * edit mode, and the gestures (long press, icon drag, page drag and wheel).
 */
import { reduced } from './cover'
import { pageAt, scrollToPage } from './carousel'
import { wake } from './engine/engine'

/** An app on the Home Screen. Other keys stay on the item, for your own use. */
export interface HomeApp {
  id: string | number
  label: string
  /** The picture of the icon. */
  src?: string
  /** A count, or a short text, in a red badge. */
  badge?: number | string
  appearance?: 'default' | 'clear'
  [key: string]: unknown
}

/** A folder on the Home Screen: an item with `apps`. */
export interface HomeFolder {
  id: string | number
  label: string
  badge?: number | string
  apps: HomeApp[]
  [key: string]: unknown
}

export type HomeItem = HomeApp | HomeFolder

/** The place of an item: the page, and the index on the page. Both from 0. */
export interface HomeSpot {
  page: number
  index: number
}

export const HOME_COLUMNS = 4
export const HOME_ROWS = 6
/** The most items on one page: 4 columns × 6 rows. */
export const HOME_PAGE = HOME_COLUMNS * HOME_ROWS

/** The texts of the Home Screen. Replace them to translate the view. */
export interface HomeScreenLabels {
  /** The accessible name of the Home Screen. */
  region: string
  /** The accessible name of a page. */
  page: (page: number, count: number) => string
  /** The accessible name of the page dots. */
  pages: string
  done: string
  /** The accessible name of the minus badge. */
  remove: (label: string) => string
  /** Said when edit mode starts. */
  editing: string
  /** Said after a move with the keyboard. */
  moved: (label: string, page: number, row: number, column: number) => string
  /** Said after a removal. */
  removed: (label: string) => string
}

export const HOME_SCREEN_LABELS: HomeScreenLabels = {
  region: 'Home Screen',
  page: (page, count) => `Page ${page} of ${count}`,
  pages: 'Home Screen pages',
  done: 'Done',
  remove: (label) => `Remove ${label}`,
  editing: 'Editing the Home Screen. The arrow keys move an app. Delete removes it. Escape ends editing.',
  moved: (label, page, row, column) => `${label}: page ${page}, row ${row}, column ${column}`,
  removed: (label) => `${label} removed`,
}

export function isHomeFolder(item: HomeItem): item is HomeFolder {
  return Array.isArray((item as HomeFolder).apps)
}

/** The place of the item with `id`, or null. */
export function homeFind(pages: HomeItem[][], id: HomeItem['id']): HomeSpot | null {
  for (let p = 0; p < pages.length; p++) {
    const i = pages[p].findIndex((x) => x.id === id)
    if (i >= 0) return { page: p, index: i }
  }
  return null
}

const prune = (pages: HomeItem[][]) => {
  const out = pages.filter((p) => p.length)
  return out.length ? out : [[]]
}

/**
 * The pages after a move of the item at `from` to `to`. The other items make
 * room. A full page gives its last item to the next page. With `tidy`, empty
 * pages go away; keep them during a drag, so that the pages stay in place.
 */
export function homeMove(pages: HomeItem[][], from: HomeSpot, to: HomeSpot, tidy = true): HomeItem[][] {
  const out = pages.map((p) => [...p])
  const item = out[from.page]?.[from.index]
  if (!item) return pages
  out[from.page].splice(from.index, 1)
  while (out.length <= to.page) out.push([])
  const page = out[to.page]
  page.splice(Math.max(0, Math.min(to.index, page.length)), 0, item)
  for (let p = to.page; p < out.length; p++) {
    if (out[p].length <= HOME_PAGE) break
    if (p + 1 >= out.length) out.push([])
    out[p + 1].unshift(out[p].pop()!)
  }
  return tidy ? prune(out) : out
}

/** The pages without the item at `at`. Empty pages go away. */
export function homeRemove(pages: HomeItem[][], at: HomeSpot): HomeItem[][] {
  const out = pages.map((p) => [...p])
  out[at.page]?.splice(at.index, 1)
  return prune(out)
}

/** The row and the column of an index on a page, from 1, for a screen reader. */
export function homeCell(index: number): { row: number; column: number } {
  return { row: Math.floor(index / HOME_COLUMNS) + 1, column: (index % HOME_COLUMNS) + 1 }
}

/**
 * Where an arrow key moves the item at `at` in edit mode, or null when it
 * cannot move. Left and Right step through the items and go on to the page
 * before or after. Up and Down step one row.
 */
export function homeKeyTarget(pages: HomeItem[][], at: HomeSpot, key: string): HomeSpot | null {
  const len = pages[at.page]?.length ?? 0
  if (key === 'ArrowLeft') {
    if (at.index > 0) return { page: at.page, index: at.index - 1 }
    if (at.page === 0) return null
    return { page: at.page - 1, index: Math.min(pages[at.page - 1].length, HOME_PAGE - 1) }
  }
  if (key === 'ArrowRight') {
    if (at.index < len - 1) return { page: at.page, index: at.index + 1 }
    // The only item of the last page has nowhere to go.
    if (at.page === pages.length - 1 && len === 1) return null
    return { page: at.page + 1, index: 0 }
  }
  if (key === 'ArrowUp') return at.index >= HOME_COLUMNS ? { page: at.page, index: at.index - HOME_COLUMNS } : null
  if (key === 'ArrowDown') {
    const last = len - 1
    if (Math.floor(at.index / HOME_COLUMNS) >= Math.floor(last / HOME_COLUMNS)) return null
    return { page: at.page, index: Math.min(last, at.index + HOME_COLUMNS) }
  }
  return null
}

export interface HomeGestureOptions {
  /** The box that scrolls the pages sideways. Each child is one page. */
  track: () => HTMLElement | null
  /** True in edit mode. */
  editing: () => boolean
  /** A long press, or the context menu key, on an icon or on a page. Start edit mode. */
  onEdit: () => void
  /** A drag of the icon at `at` starts. */
  onDragStart: (at: HomeSpot) => void
  /** The place under the dragged icon changed. */
  onDragOver: (to: HomeSpot) => void
  /** The dragged icon was let go. */
  onDrop: () => void
  /** A press on an empty part of a page in edit mode. End edit mode. */
  onEndEdit: () => void
}

export interface HomeGestures {
  destroy(): void
}

const CELL = '.lg-home__cell'
const HOLD = 500
const EDGE = 28

function spotOf(cell: Element): HomeSpot {
  const el = cell as HTMLElement
  return { page: Number(el.dataset.homePage), index: Number(el.dataset.homeIndex) }
}

/** A copy of the icon for the drag, without its glass canvas: the CSS glass look shows. */
function ghostOf(cell: HTMLElement): HTMLElement {
  const ghost = document.createElement('div')
  ghost.className = 'lg-home__ghost'
  ghost.setAttribute('aria-hidden', 'true')
  const icon = (cell.querySelector('.lg-appicon') ?? cell).cloneNode(true) as HTMLElement
  for (const c of icon.querySelectorAll('canvas')) c.remove()
  for (const el of [icon, ...icon.querySelectorAll<HTMLElement>('*')]) {
    for (const a of [...el.attributes]) if (a.name.startsWith('data-glass')) el.removeAttribute(a.name)
    el.removeAttribute('id')
  }
  icon.classList.remove('is-pressed')
  ghost.append(icon)
  return ghost
}

/**
 * The gestures of a Home Screen in `root`:
 * - A long press (0.5 s) on an icon or a page, or the context menu key, calls `onEdit`.
 * - In edit mode, a drag on an icon moves a copy of it with the pointer and
 *   reports the place under it. Near the left or right edge the pages turn.
 * - A drag with the mouse scrolls the pages, and they snap to a page.
 * - A vertical wheel turns one page at a time.
 * The click after a long press or a drag does not reach the icon.
 */
export function attachHomeGestures(root: HTMLElement, o: HomeGestureOptions): HomeGestures {
  let id = -1
  let sx = 0
  let sy = 0
  let cell: HTMLElement | null = null
  let held = false
  let holdTimer = 0
  let mode: 'none' | 'icon' | 'pages' = 'none'
  let suppress = false
  let scrollStart = 0
  let lastX = 0
  let lastT = 0
  let speed = 0
  let ghost: HTMLElement | null = null
  let offX = 0
  let offY = 0
  let target: HomeSpot | null = null
  let edgeTimer = 0
  let edgeSide = 0
  let lastWheel = 0

  const inTrack = (t: EventTarget | null) => {
    const track = o.track()
    return !!track && t instanceof Node && track.contains(t)
  }
  const clearHold = () => {
    clearTimeout(holdTimer)
    holdTimer = 0
  }
  const clearEdge = () => {
    clearTimeout(edgeTimer)
    edgeTimer = 0
    edgeSide = 0
  }

  function down(e: PointerEvent) {
    if (e.button !== 0 || id !== -1) return
    // Each press starts fresh: a drag that ended off its icon gets no click to eat.
    suppress = false
    if (!inTrack(e.target)) return
    const t = e.target as Element
    if (t.closest('.lg-home__remove')) return
    id = e.pointerId
    sx = lastX = e.clientX
    sy = e.clientY
    lastT = e.timeStamp
    speed = 0
    cell = t.closest<HTMLElement>(CELL)
    held = false
    mode = 'none'
    scrollStart = o.track()!.scrollLeft
    if (!o.editing())
      holdTimer = window.setTimeout(() => {
        holdTimer = 0
        held = true
        suppress = true
        o.onEdit()
      }, HOLD)
  }

  function startIconDrag(e: PointerEvent) {
    if (!cell) return
    mode = 'icon'
    clearHold()
    suppress = true
    const r = cell.getBoundingClientRect()
    const box = root.getBoundingClientRect()
    offX = sx - r.left
    offY = sy - r.top
    ghost = ghostOf(cell)
    ghost.style.width = `${r.width}px`
    root.append(ghost)
    placeGhost(e.clientX, e.clientY, box)
    target = spotOf(cell)
    try {
      root.setPointerCapture(e.pointerId)
    } catch {
      /* already released */
    }
    o.onDragStart(target)
  }

  function placeGhost(x: number, y: number, box = root.getBoundingClientRect()) {
    if (ghost) ghost.style.transform = `translate(${x - box.left - offX}px, ${y - box.top - offY}px)`
  }

  /** The place under the pointer on the page in view. */
  function spotAt(x: number, y: number): HomeSpot | null {
    const track = o.track()
    if (!track) return null
    const page = pageAt(track)
    const grid = (track.children[page] as HTMLElement | undefined)?.querySelector<HTMLElement>('.lg-home__grid')
    if (!grid) return null
    const r = grid.getBoundingClientRect()
    const col = Math.max(0, Math.min(HOME_COLUMNS - 1, Math.floor(((x - r.left) / r.width) * HOME_COLUMNS)))
    const row = Math.max(0, Math.min(HOME_ROWS - 1, Math.floor(((y - r.top) / r.height) * HOME_ROWS)))
    return { page, index: row * HOME_COLUMNS + col }
  }

  function edge(x: number) {
    const track = o.track()
    if (!track) return
    const r = track.getBoundingClientRect()
    const side = x < r.left + EDGE ? -1 : x > r.right - EDGE ? 1 : 0
    if (side === edgeSide) return
    clearEdge()
    edgeSide = side
    if (!side) return
    const turn = () => {
      const p = pageAt(track) + side
      if (p >= 0 && p < track.children.length) scrollToPage(track, p)
      // Hold the pointer at the edge to turn more pages.
      edgeTimer = window.setTimeout(turn, 900)
    }
    edgeTimer = window.setTimeout(turn, 450)
  }

  function move(e: PointerEvent) {
    if (e.pointerId !== id) return
    const dx = e.clientX - sx
    const dy = e.clientY - sy
    const far = Math.hypot(dx, dy)
    if (mode === 'icon') {
      placeGhost(e.clientX, e.clientY)
      edge(e.clientX)
      const to = spotAt(e.clientX, e.clientY)
      if (to && (!target || to.page !== target.page || to.index !== target.index)) {
        target = to
        o.onDragOver(to)
      }
      wake(200)
      return
    }
    if (mode === 'pages') {
      const track = o.track()!
      track.scrollLeft = scrollStart - dx
      const dt = e.timeStamp - lastT
      if (dt > 0) speed = (e.clientX - lastX) / dt
      lastX = e.clientX
      lastT = e.timeStamp
      return
    }
    if (far < 6) return
    if (cell && (o.editing() || held)) return startIconDrag(e)
    clearHold()
    // A mouse drags the pages. A touch scrolls them natively.
    if (e.pointerType === 'mouse' && Math.abs(dx) > Math.abs(dy)) {
      mode = 'pages'
      suppress = true
      const track = o.track()!
      track.style.scrollSnapType = 'none'
      try {
        root.setPointerCapture(e.pointerId)
      } catch {
        /* already released */
      }
    }
  }

  function up(e: PointerEvent) {
    if (e.pointerId !== id) return
    id = -1
    clearHold()
    clearEdge()
    if (mode === 'icon') {
      ghost?.remove()
      ghost = null
      target = null
      o.onDrop()
    } else if (mode === 'pages') {
      const track = o.track()!
      const w = track.clientWidth || 1
      // A quick flick turns the page, else the nearest page wins.
      const at = track.scrollLeft / w
      const p = Math.abs(speed) > 0.3 ? (speed < 0 ? Math.ceil(at) : Math.floor(at)) : Math.round(at)
      track.style.scrollSnapType = ''
      track.scrollLeft = scrollStart - (e.clientX - sx)
      scrollToPage(track, Math.max(0, Math.min(track.children.length - 1, p)), !reduced())
    }
    mode = 'none'
    cell = null
    // The click of this press comes before the timer.
    setTimeout(() => (suppress = false))
  }

  function click(e: MouseEvent) {
    if (suppress) {
      suppress = false
      e.preventDefault()
      e.stopPropagation()
      return
    }
    // A press on an empty part of a page ends edit mode.
    const t = e.target as Element
    if (o.editing() && inTrack(t) && !t.closest(CELL)) o.onEndEdit()
  }

  // The touch drag of an icon must not scroll the pages.
  function touchmove(e: TouchEvent) {
    if ((mode === 'icon' || held) && e.cancelable) e.preventDefault()
  }

  // The context menu key, Shift+F10 or a right click start edit mode.
  function contextmenu(e: MouseEvent) {
    if (!inTrack(e.target)) return
    e.preventDefault()
    if (!o.editing()) o.onEdit()
  }

  function wheel(e: WheelEvent) {
    if (!inTrack(e.target) || e.ctrlKey || Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return
    const track = o.track()!
    e.preventDefault()
    // One page for each wheel gesture: wait for a pause between gestures.
    const quiet = e.timeStamp - lastWheel > 250
    lastWheel = e.timeStamp
    if (!quiet || Math.abs(e.deltaY) < 4) return
    const p = pageAt(track) + Math.sign(e.deltaY)
    if (p >= 0 && p < track.children.length) scrollToPage(track, p)
  }

  root.addEventListener('pointerdown', down)
  root.addEventListener('pointermove', move)
  root.addEventListener('pointerup', up)
  root.addEventListener('pointercancel', up)
  root.addEventListener('click', click, true)
  root.addEventListener('touchmove', touchmove, { passive: false })
  root.addEventListener('contextmenu', contextmenu)
  root.addEventListener('wheel', wheel, { passive: false })
  return {
    destroy() {
      clearHold()
      clearEdge()
      ghost?.remove()
      root.removeEventListener('pointerdown', down)
      root.removeEventListener('pointermove', move)
      root.removeEventListener('pointerup', up)
      root.removeEventListener('pointercancel', up)
      root.removeEventListener('click', click, true)
      root.removeEventListener('touchmove', touchmove)
      root.removeEventListener('contextmenu', contextmenu)
      root.removeEventListener('wheel', wheel)
    },
  }
}
