import { wake } from './engine/engine'

export interface LoupeGesture {
  /** How long a press must be held before the loupe shows, in ms. */
  delay: () => number
  /** The loupe shows at the pointer, in client coordinates. */
  start: (x: number, y: number) => void
  move: (x: number, y: number) => void
  end: () => void
}

const SLOP = 8

/**
 * Press and hold on `target`, then move: the loupe follows the pointer until
 * the press ends. A move before the delay cancels the hold, so a touch can
 * still scroll. While the loupe shows, the page does not scroll and the text
 * does not select. Returns a function that removes the listeners.
 */
export function loupeGesture(target: HTMLElement, on: LoupeGesture): () => void {
  let id = -1
  let x0 = 0
  let y0 = 0
  let timer = 0
  let active = false

  const stopScroll = (e: TouchEvent) => {
    if (active) e.preventDefault()
  }
  const stopMenu = (e: Event) => {
    if (active) e.preventDefault()
  }
  function finish() {
    clearTimeout(timer)
    removeEventListener('pointermove', move)
    removeEventListener('pointerup', up)
    removeEventListener('pointercancel', up)
    document.documentElement.classList.remove('lg-louping')
    id = -1
    if (active) {
      active = false
      on.end()
    }
  }
  function down(e: PointerEvent) {
    if (e.button !== 0 || id !== -1) return
    id = e.pointerId
    x0 = e.clientX
    y0 = e.clientY
    addEventListener('pointermove', move)
    addEventListener('pointerup', up)
    addEventListener('pointercancel', up)
    timer = window.setTimeout(() => {
      active = true
      document.documentElement.classList.add('lg-louping')
      getSelection()?.removeAllRanges()
      on.start(x0, y0)
      wake(300)
    }, on.delay())
  }
  function move(e: PointerEvent) {
    if (e.pointerId !== id) return
    if (!active) {
      if (Math.hypot(e.clientX - x0, e.clientY - y0) > SLOP) finish()
      else {
        x0 = e.clientX
        y0 = e.clientY
      }
      return
    }
    on.move(e.clientX, e.clientY)
    wake(200)
  }
  function up(e: PointerEvent) {
    if (e.pointerId === id) finish()
  }
  target.addEventListener('pointerdown', down)
  target.addEventListener('touchmove', stopScroll, { passive: false })
  target.addEventListener('contextmenu', stopMenu)
  return () => {
    finish()
    target.removeEventListener('pointerdown', down)
    target.removeEventListener('touchmove', stopScroll)
    target.removeEventListener('contextmenu', stopMenu)
  }
}

export interface LoupePlace {
  /** The loupe's top-left corner, in client coordinates. */
  left: number
  top: number
  /** The lens offset: from the loupe's top-left to the place it shows. */
  lens: { x: number; y: number }
}

/**
 * Where a loupe of `width` × `height` goes for a pointer at (x, y): centred
 * above it, with `gap` px between the pointer and the loupe, inside `bounds`.
 * The lens offset makes the loupe show the place under the pointer.
 */
export function loupePlace(x: number, y: number, width: number, height: number, gap: number, bounds: DOMRect): LoupePlace {
  const left = Math.min(Math.max(x - width / 2, bounds.left + 4), bounds.right - width - 4)
  const top = Math.max(y - gap - height, bounds.top + 4)
  return { left, top, lens: { x: x - (left + width / 2), y: y - (top + height / 2) } }
}
