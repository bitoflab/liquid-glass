/**
 * Helpers for a bar that sits on top of the on-screen keyboard
 * (`ToolbarItemGroup(placement: .keyboard)` in SwiftUI, `inputAccessoryView` in UIKit).
 */

const TEXT_TYPES = new Set(['text', 'search', 'email', 'url', 'tel', 'password', 'number', ''])

/** True for an element that opens the on-screen keyboard: a text input, a textarea or editable content. */
export function isTextEntry(el: Element | null): el is HTMLElement {
  if (!(el instanceof HTMLElement)) return false
  if (el instanceof HTMLTextAreaElement) return !el.readOnly && !el.disabled
  if (el instanceof HTMLInputElement) return TEXT_TYPES.has(el.type) && !el.readOnly && !el.disabled
  return el.isContentEditable
}

/** The fields a keyboard bar serves: a CSS selector, an element (a field or a container), or all text fields. */
export type FieldTarget = string | HTMLElement | null | undefined

function serves(target: FieldTarget, el: Element | null): el is HTMLElement {
  if (!isTextEntry(el)) return false
  if (!target) return true
  if (typeof target === 'string') return !!el.closest(target)
  return target.contains(el)
}

/**
 * Calls `change(field)` when focus goes into a field that `target` selects, and `change(null)`
 * when focus leaves it. Focus that goes into `keep()` (the bar itself) does not count as leaving.
 * Returns a function that stops the watch.
 */
export function watchFieldFocus(
  target: () => FieldTarget,
  keep: () => Element | null,
  change: (field: HTMLElement | null) => void,
): () => void {
  let field: HTMLElement | null = null
  let timer = 0
  const check = () => {
    const el = document.activeElement
    if (el && keep()?.contains(el)) return
    const next = serves(target(), el) ? el : null
    if (next === field) return
    field = next
    change(field)
  }
  // During focusout, the next element does not have focus yet: check after the move.
  const later = () => {
    clearTimeout(timer)
    timer = window.setTimeout(check)
  }
  document.addEventListener('focusin', later)
  document.addEventListener('focusout', later)
  check()
  return () => {
    clearTimeout(timer)
    document.removeEventListener('focusin', later)
    document.removeEventListener('focusout', later)
  }
}

/**
 * Calls `change(inset)` with the height, in CSS px, of the bottom part of `layer` that is
 * out of view: under the on-screen keyboard, or below the visible part of the page.
 * It is 0 when the bottom edge of `layer` is in view. Returns a function that stops the watch.
 */
export function watchKeyboard(layer: HTMLElement, change: (inset: number) => void): () => void {
  const vv = window.visualViewport
  let frame = 0
  let last = -1
  const measure = () => {
    frame = 0
    const bottom = vv ? vv.offsetTop + vv.height : window.innerHeight
    const inset = Math.max(0, Math.round(layer.getBoundingClientRect().bottom - bottom))
    if (inset === last) return
    last = inset
    change(inset)
  }
  const queue = () => {
    if (!frame) frame = requestAnimationFrame(measure)
  }
  vv?.addEventListener('resize', queue)
  vv?.addEventListener('scroll', queue)
  window.addEventListener('resize', queue)
  // Capture: a scroll in any scroller (a surface's own scroller too) can move the layer.
  window.addEventListener('scroll', queue, { capture: true, passive: true })
  measure()
  return () => {
    cancelAnimationFrame(frame)
    vv?.removeEventListener('resize', queue)
    vv?.removeEventListener('scroll', queue)
    window.removeEventListener('resize', queue)
    window.removeEventListener('scroll', queue, { capture: true })
  }
}
