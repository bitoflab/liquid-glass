// The app window of iPadOS 26: its frame, the tile frames, the drag, the keys and the z order.

import { capture } from './dom'
import { isTextEntry } from './keyboard'
import { WINDOW_TILES, type TileLayout } from './windowControls'

/** The place and the size of a window in its parent, in px. */
export interface WindowFrame {
  x: number
  y: number
  width: number
  height: number
}

/** A width and a height, in px. */
export interface WindowSize {
  width: number
  height: number
}

/** The event that a window sends to its parent when it comes to the front. `detail` is the window element. */
export const WINDOW_RAISE_EVENT = 'lg-window-raise'

const clamp = (v: number, lo: number, hi: number) => Math.min(Math.max(v, lo), Math.max(lo, hi))

/**
 * Keeps a frame inside `bounds`. The size is at least `min` and at most
 * `bounds`. Then the frame moves into `bounds`.
 */
export function clampFrame(frame: WindowFrame, bounds: WindowSize, min: WindowSize): WindowFrame {
  const width = Math.round(clamp(frame.width, Math.min(min.width, bounds.width), bounds.width))
  const height = Math.round(clamp(frame.height, Math.min(min.height, bounds.height), bounds.height))
  return {
    x: Math.round(clamp(frame.x, 0, bounds.width - width)),
    y: Math.round(clamp(frame.y, 0, bounds.height - height)),
    width,
    height,
  }
}

/** True when the two frames have the same place and size. */
export function sameFrame(a: WindowFrame, b: WindowFrame): boolean {
  return a.x === b.x && a.y === b.y && a.width === b.width && a.height === b.height
}

/**
 * The frame of a tile layout in `bounds`. `gap` px separate the window from
 * the edges of `bounds` and from the next tile (half of it on each side).
 */
export function tileFrame(layout: TileLayout, bounds: WindowSize, gap = 0): WindowFrame {
  const t = WINDOW_TILES.find((x) => x.layout === layout) ?? WINDOW_TILES[WINDOW_TILES.length - 1]
  const side = (from: number, size: number, total: number): [number, number] => {
    const a = (total * from) / 100
    const b = (total * (from + size)) / 100
    const lo = a + (from === 0 ? gap : gap / 2)
    const hi = b - (from + size >= 100 ? gap : gap / 2)
    return [Math.round(lo), Math.round(Math.max(0, hi - lo))]
  }
  const [x, width] = side(t.left, t.width, bounds.width)
  const [y, height] = side(t.top, t.height, bounds.height)
  return { x, y, width, height }
}

/** The frame moved by `dx`, `dy` px, inside `bounds`. */
export function moveFrame(start: WindowFrame, dx: number, dy: number, bounds: WindowSize): WindowFrame {
  return {
    ...start,
    x: Math.round(clamp(start.x + dx, 0, bounds.width - start.width)),
    y: Math.round(clamp(start.y + dy, 0, bounds.height - start.height)),
  }
}

/**
 * The frame after the resize handle moved by `dx`, `dy` px. The handle is at
 * the bottom-right corner, or at the bottom-left corner when `rtl` is true.
 * The opposite corner stays in place.
 */
export function resizeFrame(start: WindowFrame, dx: number, dy: number, bounds: WindowSize, min: WindowSize, rtl = false): WindowFrame {
  const height = Math.round(clamp(start.height + dy, min.height, bounds.height - start.y))
  if (rtl) {
    const right = start.x + start.width
    const width = Math.round(clamp(start.width - dx, min.width, right))
    return { x: right - width, y: start.y, width, height }
  }
  const width = Math.round(clamp(start.width + dx, min.width, bounds.width - start.x))
  return { ...start, width, height }
}

const ARROWS: Record<string, [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }

/**
 * The frame after a key. Alt+Arrow moves the window by `step` px.
 * Alt+Shift+Arrow moves the resize handle by `step` px. The keys do nothing
 * while the focus is in a text field, where Alt+Arrow moves the caret.
 * Returns null for other keys.
 */
export function windowKey(
  e: { key: string; altKey: boolean; shiftKey: boolean; ctrlKey: boolean; metaKey: boolean; target: EventTarget | null },
  frame: WindowFrame,
  bounds: WindowSize,
  min: WindowSize,
  rtl = false,
  step = 10,
): WindowFrame | null {
  const d = ARROWS[e.key]
  if (!d || !e.altKey || e.ctrlKey || e.metaKey || isTextEntry(e.target as Element | null)) return null
  return e.shiftKey ? resizeFrame(frame, d[0] * step, d[1] * step, bounds, min, rtl) : moveFrame(frame, d[0] * step, d[1] * step, bounds)
}

/** The `aria-keyshortcuts` value of a window. */
export const WINDOW_KEYS = ['Left', 'Right', 'Up', 'Down'].flatMap((k) => [`Alt+Arrow${k}`, `Alt+Shift+Arrow${k}`]).join(' ')

/** The options of `frameDrag`. */
export interface FrameDragOptions {
  frame: () => WindowFrame
  bounds: () => WindowSize
  min: () => WindowSize
  rtl?: () => boolean
  /** A new frame while the pointer moves. */
  onFrame: (frame: WindowFrame) => void
  /** The pointer moved far enough to start a drag. */
  onStart?: (mode: 'move' | 'resize') => void
  onEnd?: () => void
}

/** The parts of a pointer event that `frameDrag` reads. A React pointer event fits too. */
export interface FramePointer {
  clientX: number
  clientY: number
  button: number
  pointerId: number
  currentTarget: EventTarget | null
  preventDefault(): void
}

/** Pointer handlers that move or resize a window. */
export interface FrameDrag {
  down(e: FramePointer, mode: 'move' | 'resize'): void
  move(e: FramePointer): void
  up(): void
}

/**
 * A drag that moves a window (on its title bar) or resizes it (on its
 * resize handle). The element that gets the press keeps the pointer until
 * the release. The frame changes after a move of 3 px, so a click on the
 * bar stays a click. The frame stays inside `bounds`.
 */
export function frameDrag(o: FrameDragOptions): FrameDrag {
  let mode: 'move' | 'resize' | null = null
  let dragging = false
  let sx = 0
  let sy = 0
  let start: WindowFrame = { x: 0, y: 0, width: 0, height: 0 }
  return {
    down(e, m) {
      if (e.button !== 0) return
      mode = m
      dragging = false
      sx = e.clientX
      sy = e.clientY
      start = { ...o.frame() }
      // At once: a small handle loses the pointer after the first fast move.
      capture(e)
    },
    move(e) {
      if (!mode) return
      const dx = e.clientX - sx
      const dy = e.clientY - sy
      if (!dragging) {
        if (Math.hypot(dx, dy) < 3) return
        dragging = true
        o.onStart?.(mode)
      }
      e.preventDefault()
      o.onFrame(mode === 'move' ? moveFrame(start, dx, dy, o.bounds()) : resizeFrame(start, dx, dy, o.bounds(), o.min(), o.rtl?.() ?? false))
    },
    up() {
      const was = dragging
      mode = null
      dragging = false
      if (was) o.onEnd?.()
    },
  }
}

/** True when a press on `target` must not start a window drag: on a control in the title bar. */
export function dragBlocked(target: EventTarget | null): boolean {
  return !!(target as Element | null)?.closest?.('button, a[href], input, select, textarea, [role="button"], [contenteditable="true"], [data-no-drag]')
}

/**
 * Brings `el` to the front of its sibling windows (`.lg-window`). Returns
 * the z-index for `el`: one more than the highest z-index of the other
 * windows. It also sets this z-index on `el` at once. Then it sends
 * `WINDOW_RAISE_EVENT` to the parent, so that the
 * other windows know that they are in the background.
 */
export function raiseWindow(el: HTMLElement, current = 0): number {
  const parent = el.parentElement
  let top = 0
  if (parent) {
    for (const s of parent.children) {
      if (s === el || !s.classList.contains('lg-window')) continue
      top = Math.max(top, Number(getComputedStyle(s).zIndex) || 0)
    }
  }
  const z = current > top ? current : top + 1
  // Set it now, so a window that rises in the same frame sees it.
  el.style.zIndex = String(z)
  parent?.dispatchEvent(new CustomEvent(WINDOW_RAISE_EVENT, { detail: el }))
  return z
}
