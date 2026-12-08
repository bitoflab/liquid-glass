// Reorder the rows of a list section by drag, as SwiftUI `onMove` in edit
// mode. The Vue and React sections render the rows; this controller moves
// them on screen and reports the move. The app changes its data, and the
// framework puts the rows in the new order.
//
// It writes data attributes and the CSS variable `--lg-move-y` only:
// - `data-reorder-drag` on the row that the pointer holds.
// - `data-reordering` on the card while a drag or a commit runs.
// - `data-reorder-commit` on the card for the frame that the rows change order.
// - `--lg-move-y` on each row: how far it moved, in px.

import { wake } from './engine/engine'

export interface ReorderOptions {
  /**
   * A row moved. `from` is its index before the move, `to` its index after
   * the move. Indexes count the rows of the section.
   */
  onMove: (from: number, to: number) => void
}

export interface ReorderController {
  destroy(): void
}

const ROWS = ':scope > .lg-listrow'
const HANDLE = '.lg-listrow__handle'
/** The time for a dropped row to glide into its place, in ms. */
const GLIDE = 220

interface Drag {
  row: HTMLElement
  handle: HTMLElement
  list: HTMLElement[]
  rects: DOMRect[]
  from: number
  to: number
  startY: number
}

/**
 * Lets the rows of `card` move by drag on their `.lg-listrow__handle`.
 * Arrow Up and Arrow Down on a focused handle move its row by one place.
 */
export function attachReorder(card: HTMLElement, options: ReorderOptions): ReorderController {
  const rows = () => [...card.querySelectorAll<HTMLElement>(ROWS)]
  let drag: Drag | null = null
  // A move that waits for the framework to change the row order.
  let waiting: { handle: HTMLElement | null; refocus: boolean } | null = null
  let timer = 0
  let commitTimer = 0

  const offset = (row: HTMLElement, y: number) => {
    if (y) row.style.setProperty('--lg-move-y', `${y}px`)
    else row.style.removeProperty('--lg-move-y')
  }
  /** Removes every offset. With `jump`, the rows go to their place in one frame. */
  function reset(jump: boolean) {
    clearTimeout(timer)
    waiting = null
    if (jump) {
      card.setAttribute('data-reorder-commit', '')
      cancelAnimationFrame(commitTimer)
      commitTimer = requestAnimationFrame(() => requestAnimationFrame(() => card.removeAttribute('data-reorder-commit')))
    }
    for (const r of rows()) offset(r, 0)
    card.removeAttribute('data-reordering')
    wake(400)
  }

  function commit(from: number, to: number, handle: HTMLElement | null, refocus: boolean) {
    waiting = { handle, refocus }
    card.setAttribute('data-reordering', '')
    options.onMove(from, to)
    // The app may keep the order: then the rows glide back.
    clearTimeout(timer)
    timer = window.setTimeout(() => waiting && reset(false), 400)
  }

  // The framework moved the rows: the offsets are now wrong, so drop them at once.
  const observer = new MutationObserver(() => {
    if (!waiting) return
    const { handle, refocus } = waiting
    reset(true)
    if (refocus && handle?.isConnected && document.activeElement !== handle) handle.focus({ preventScroll: true })
  })
  observer.observe(card, { childList: true })

  function down(e: PointerEvent) {
    if (e.button !== 0 || drag) return
    const handle = (e.target as Element | null)?.closest<HTMLElement>(HANDLE)
    const row = handle?.closest<HTMLElement>('.lg-listrow')
    if (!handle || !row || row.parentElement !== card) return
    const list = rows()
    const from = list.indexOf(row)
    if (from < 0) return
    e.preventDefault()
    if (waiting) reset(true)
    handle.setPointerCapture(e.pointerId)
    drag = { row, handle, list, rects: list.map((r) => r.getBoundingClientRect()), from, to: from, startY: e.clientY }
    row.setAttribute('data-reorder-drag', '')
    card.setAttribute('data-reordering', '')
  }

  function move(e: PointerEvent) {
    if (!drag) return
    const { row, list, rects, from } = drag
    const own = rects[from]
    // The row stays inside the card.
    const min = rects[0].top - own.top
    const max = rects[rects.length - 1].bottom - own.bottom
    const dy = Math.min(max, Math.max(min, e.clientY - drag.startY))
    offset(row, dy)
    const center = own.top + own.height / 2 + dy
    let to = 0
    // A row counts as passed when the centre of the dragged row reaches its middle.
    list.forEach((_, i) => {
      const mid = rects[i].top + rects[i].height / 2
      if (i < from ? mid < center : i > from && mid <= center) to++
    })
    // At an end of the card the row takes the first or the last place, whatever the row heights.
    if (dy >= max && max > 0) to = list.length - 1
    else if (dy <= min && min < 0) to = 0
    // The rows between the old and the new place make room.
    list.forEach((r, i) => {
      if (i === from) return
      const shift = from < to && i > from && i <= to ? -own.height : from > to && i >= to && i < from ? own.height : 0
      offset(r, shift)
    })
    drag.to = to
    wake(300)
  }

  function up() {
    if (!drag) return
    const { row, handle, rects, from, to } = drag
    drag = null
    row.removeAttribute('data-reorder-drag')
    if (to === from) {
      reset(false)
      return
    }
    // Glide into the new place, then report the move.
    offset(row, to > from ? rects[to].bottom - rects[from].bottom : rects[to].top - rects[from].top)
    wake(GLIDE + 200)
    clearTimeout(timer)
    timer = window.setTimeout(() => commit(from, to, handle, false), GLIDE)
  }

  function key(e: KeyboardEvent) {
    if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return
    const handle = (e.target as Element | null)?.closest<HTMLElement>(HANDLE)
    const row = handle?.closest<HTMLElement>('.lg-listrow')
    if (!handle || !row || row.parentElement !== card || drag) return
    const list = rows()
    const from = list.indexOf(row)
    const to = from + (e.key === 'ArrowUp' ? -1 : 1)
    e.preventDefault()
    if (from < 0 || to < 0 || to >= list.length) return
    if (waiting) reset(true)
    commit(from, to, handle, true)
  }

  card.addEventListener('pointerdown', down)
  card.addEventListener('pointermove', move)
  card.addEventListener('pointerup', up)
  card.addEventListener('pointercancel', up)
  card.addEventListener('keydown', key)
  return {
    destroy() {
      observer.disconnect()
      clearTimeout(timer)
      cancelAnimationFrame(commitTimer)
      card.removeEventListener('pointerdown', down)
      card.removeEventListener('pointermove', move)
      card.removeEventListener('pointerup', up)
      card.removeEventListener('pointercancel', up)
      card.removeEventListener('keydown', key)
      drag?.row.removeAttribute('data-reorder-drag')
      drag = null
      card.removeAttribute('data-reorder-commit')
      for (const r of rows()) offset(r, 0)
      card.removeAttribute('data-reordering')
    },
  }
}
