// A tab strip, as the Safari tab bar: the texts, the tab that a close
// selects, and the reorder of the tabs by drag.
//
// The reorder writes data attributes and the CSS variable `--lg-move-x` only:
// - `data-tab-drag` on the tab that the pointer holds.
// - `data-reordering` on the tab list while a drag or a commit runs.
// - `data-reorder-commit` on the tab list for the frame that the tabs change order.
// - `--lg-move-x` on each tab: how far it moved, in px.

import { wake } from './engine/engine'

/** The texts of the tab strip. Replace them to translate the strip. */
export interface TabStripLabels {
  /** The + button. */
  add: string
  /** The close button of a tab. */
  close: (title: string) => string
  /** The text of a tab without a title. */
  untitled: string
}

export const TABSTRIP_LABELS: TabStripLabels = {
  add: 'New Tab',
  close: (title) => `Close ${title}`,
  untitled: 'Untitled',
}

/**
 * The tab to select when the tab `closed` closes: the selected tab stays
 * when another tab closes. When the selected tab closes, the next tab
 * takes its place, or the previous tab at the end. Null when no tab is left.
 */
export function tabAfterClose<T>(ids: readonly T[], closed: T, selected: T | null | undefined): T | null {
  const rest = ids.filter((id) => id !== closed)
  if (selected !== closed && selected != null && rest.includes(selected)) return selected
  if (!rest.length) return null
  const i = ids.indexOf(closed)
  return rest[Math.min(Math.max(i, 0), rest.length - 1)]
}

/** A copy of `list` with the item at `from` moved to `to`. */
export function moveItem<T>(list: readonly T[], from: number, to: number): T[] {
  const out = [...list]
  const [item] = out.splice(from, 1)
  out.splice(to, 0, item)
  return out
}

export interface TabReorderOptions {
  /** A tab moved. `from` is its index before the move, `to` its index after the move. */
  onMove: (from: number, to: number) => void
  /** The selector of a tab, a child of the list. Default: `.lg-tabstrip__tab`. */
  tab?: string
  /** A press on an element that matches this selector does not start a drag. */
  ignore?: string
}

export interface TabReorderController {
  destroy(): void
}

/** The time for a dropped tab to glide into its place, in ms. */
const GLIDE = 200
/** A mouse must move this far, in px, before a drag starts. */
const SLOP = 5
/** A touch must hold this long, in ms, before a drag starts; a quick move scrolls. */
const HOLD = 350

interface Drag {
  tab: HTMLElement
  list: HTMLElement[]
  rects: DOMRect[]
  from: number
  to: number
  startX: number
  pointerId: number
  /** True when the drag moved the tab: the click after it does not select. */
  moved: boolean
}

/**
 * Lets the tabs of `list` move by drag, in a row. A mouse drags at once; a
 * touch first holds still for a short time, so that a quick swipe scrolls
 * the row.
 */
export function attachTabReorder(list: HTMLElement, options: TabReorderOptions): TabReorderController {
  const selector = options.tab ?? '.lg-tabstrip__tab'
  const tabs = () => [...list.children].filter((c): c is HTMLElement => c instanceof HTMLElement && c.matches(selector))
  let press: { tab: HTMLElement; x: number; y: number; pointerId: number; touch: boolean; held: boolean } | null = null
  let drag: Drag | null = null
  let holdTimer = 0
  let timer = 0
  let commitFrame = 0
  let waiting = false
  let swallow = false

  const offset = (tab: HTMLElement, x: number) => {
    if (x) tab.style.setProperty('--lg-move-x', `${x}px`)
    else tab.style.removeProperty('--lg-move-x')
  }
  function reset(jump: boolean) {
    clearTimeout(timer)
    waiting = false
    if (jump) {
      list.setAttribute('data-reorder-commit', '')
      cancelAnimationFrame(commitFrame)
      commitFrame = requestAnimationFrame(() => requestAnimationFrame(() => list.removeAttribute('data-reorder-commit')))
    }
    for (const t of tabs()) offset(t, 0)
    list.removeAttribute('data-reordering')
    wake(400)
  }
  // The framework moved the tabs: the offsets are now wrong, so drop them at once.
  const observer = new MutationObserver(() => waiting && reset(true))
  observer.observe(list, { childList: true })

  function start() {
    if (!press) return
    const items = tabs()
    const from = items.indexOf(press.tab)
    if (from < 0) return
    if (waiting) reset(true)
    try {
      press.tab.setPointerCapture(press.pointerId)
    } catch {
      /* the pointer is gone */
    }
    drag = { tab: press.tab, list: items, rects: items.map((t) => t.getBoundingClientRect()), from, to: from, startX: press.x, pointerId: press.pointerId, moved: false }
    press.tab.setAttribute('data-tab-drag', '')
    list.setAttribute('data-reordering', '')
    wake(300)
  }

  function down(e: PointerEvent) {
    if (e.button !== 0 || !e.isPrimary || drag) return
    const target = e.target as Element | null
    if (options.ignore && target?.closest(options.ignore)) return
    const tab = target?.closest<HTMLElement>(selector)
    if (!tab || tab.parentElement !== list) return
    const touch = e.pointerType === 'touch'
    press = { tab, x: e.clientX, y: e.clientY, pointerId: e.pointerId, touch, held: false }
    if (touch) {
      clearTimeout(holdTimer)
      holdTimer = window.setTimeout(() => {
        if (!press) return
        press.held = true
        start()
      }, HOLD)
    }
  }

  function move(e: PointerEvent) {
    if (press && !drag && e.pointerId === press.pointerId) {
      const dx = e.clientX - press.x
      const dy = e.clientY - press.y
      if (press.touch) {
        // A move before the hold ends is a scroll.
        if (Math.hypot(dx, dy) > 8) cancel()
        return
      }
      if (Math.abs(dx) < SLOP) return
      start()
    }
    if (!drag || e.pointerId !== drag.pointerId) return
    const { tab, list: items, rects, from } = drag
    const own = rects[from]
    const min = rects[0].left - own.left
    const max = rects[rects.length - 1].right - own.right
    const dx = Math.min(max, Math.max(min, e.clientX - drag.startX))
    if (Math.abs(dx) > 2) drag.moved = true
    offset(tab, dx)
    const center = own.left + own.width / 2 + dx
    let to = 0
    items.forEach((_, i) => {
      const mid = rects[i].left + rects[i].width / 2
      if (i < from ? mid < center : i > from && mid <= center) to++
    })
    // The tabs between the old and the new place make room, and keep the gap between tabs.
    items.forEach((t, i) => {
      if (i === from) return
      const shift = from < to && i > from && i <= to ? -(own.width + gap(i, -1)) : from > to && i >= to && i < from ? own.width + gap(i, 1) : 0
      offset(t, shift)
    })
    drag.to = to
    wake(300)
  }
  // The space between the tab at `i` and its neighbour on side `d`, in px.
  function gap(i: number, d: 1 | -1) {
    if (!drag) return 0
    const r = drag.rects
    const n = r[i + d]
    if (!n) return 0
    return d > 0 ? n.left - r[i].right : r[i].left - n.right
  }

  function cancel() {
    clearTimeout(holdTimer)
    press = null
  }

  function up(e: PointerEvent) {
    clearTimeout(holdTimer)
    press = null
    if (!drag || e.pointerId !== drag.pointerId) return
    const { tab, rects, from, to, moved } = drag
    drag = null
    tab.removeAttribute('data-tab-drag')
    // The click that ends a drag does not select the tab.
    swallow = moved
    setTimeout(() => (swallow = false), 0)
    if (to === from) {
      reset(false)
      return
    }
    // Glide into the new place, then report the move.
    offset(tab, to > from ? rects[to].right - rects[from].right : rects[to].left - rects[from].left)
    wake(GLIDE + 200)
    clearTimeout(timer)
    timer = window.setTimeout(() => {
      waiting = true
      list.setAttribute('data-reordering', '')
      options.onMove(from, to)
      // The app may keep the order: then the tabs glide back.
      timer = window.setTimeout(() => waiting && reset(false), 400)
    }, GLIDE)
  }

  function click(e: MouseEvent) {
    if (!swallow) return
    swallow = false
    e.preventDefault()
    e.stopPropagation()
  }
  // While a touch drags a tab, the row must not scroll.
  function touchmove(e: TouchEvent) {
    if (drag && e.cancelable) e.preventDefault()
  }
  // A long touch opens the context menu of the page: not while a drag can start.
  function contextmenu(e: Event) {
    if (press?.touch || drag) e.preventDefault()
  }

  list.addEventListener('pointerdown', down)
  list.addEventListener('pointermove', move)
  list.addEventListener('pointerup', up)
  list.addEventListener('pointercancel', up)
  list.addEventListener('click', click, true)
  list.addEventListener('touchmove', touchmove, { passive: false })
  list.addEventListener('contextmenu', contextmenu)
  return {
    destroy() {
      observer.disconnect()
      clearTimeout(timer)
      clearTimeout(holdTimer)
      cancelAnimationFrame(commitFrame)
      list.removeEventListener('pointerdown', down)
      list.removeEventListener('pointermove', move)
      list.removeEventListener('pointerup', up)
      list.removeEventListener('pointercancel', up)
      list.removeEventListener('click', click, true)
      list.removeEventListener('touchmove', touchmove)
      list.removeEventListener('contextmenu', contextmenu)
      drag?.tab.removeAttribute('data-tab-drag')
      drag = null
      press = null
      list.removeAttribute('data-reorder-commit')
      for (const t of tabs()) offset(t, 0)
      list.removeAttribute('data-reordering')
    },
  }
}
