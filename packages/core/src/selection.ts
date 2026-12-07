/**
 * Follows the text selection inside `content`. Calls `onChange` with the
 * selection's box (viewport coordinates) when a selection ends, and with null
 * when the selection goes away or leaves `content`.
 *
 * A mouse or touch selection ends at pointer up. A keyboard or handle
 * selection ends when it stops changing for a short time.
 * Returns a function that stops it.
 */
export function trackSelection(content: HTMLElement, onChange: (box: DOMRect | null) => void): () => void {
  let selecting = false
  let timer = 0
  let shown = false
  /** When the last pointer selection ended. */
  let upAt = -Infinity

  const read = () => {
    const sel = document.getSelection()
    if (!sel || sel.isCollapsed || sel.rangeCount === 0) return null
    const range = sel.getRangeAt(0)
    if (!content.contains(range.commonAncestorContainer)) return null
    if (!sel.toString().trim()) return null
    const box = range.getBoundingClientRect()
    return box.width || box.height ? box : null
  }
  const report = () => {
    clearTimeout(timer)
    const box = read()
    if (!box && !shown) return
    shown = !!box
    onChange(box)
  }

  const down = (e: PointerEvent) => {
    if (e.button === 0 && content.contains(e.target as Node)) selecting = true
  }
  const up = () => {
    if (!selecting) return
    selecting = false
    upAt = performance.now()
    // The selection settles after the pointer up event.
    timer = window.setTimeout(report, 10)
  }
  const change = () => {
    clearTimeout(timer)
    if (!read()) {
      if (shown) report()
      return
    }
    if (selecting) return
    // A change just after a pointer selection is the same selection settling.
    timer = window.setTimeout(report, performance.now() - upAt < 150 ? 10 : 300)
  }

  document.addEventListener('pointerdown', down, true)
  document.addEventListener('pointerup', up, true)
  document.addEventListener('pointercancel', up, true)
  document.addEventListener('selectionchange', change)
  return () => {
    clearTimeout(timer)
    document.removeEventListener('pointerdown', down, true)
    document.removeEventListener('pointerup', up, true)
    document.removeEventListener('pointercancel', up, true)
    document.removeEventListener('selectionchange', change)
  }
}

/**
 * The box around everything inside `el`, in viewport coordinates. It works
 * for an element with `display: contents`, which has no box of its own.
 */
export function contentBox(el: HTMLElement): DOMRect {
  const range = document.createRange()
  range.selectNodeContents(el)
  return range.getBoundingClientRect()
}
