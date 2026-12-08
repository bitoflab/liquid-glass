/**
 * Helpers for search suggestions (`.searchSuggestions` in SwiftUI): the list of
 * completions under a search field, with the ARIA combobox pattern on the field.
 */
import type { FieldTarget } from './keyboard'

/** The text field that `target` selects: the field itself, or the first field in a container. */
export function resolveInput(target: FieldTarget): HTMLInputElement | HTMLTextAreaElement | null {
  const el = typeof target === 'string' ? document.querySelector(target) : target
  if (!el) return null
  if (el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) return el
  return el.querySelector('input, textarea')
}

/** The element to place a suggestion popover under: the glass field around the input, or the input. */
export function suggestionAnchor(input: HTMLElement): HTMLElement {
  return input.closest<HTMLElement>('.lg-search, .lg-textfield') ?? input
}

export interface ComboboxHandlers {
  /** The number of options. */
  count(): number
  /** The index of the active option, or -1. */
  active(): number
  setActive(index: number): void
  choose(index: number): void
  /** Escape: hide the list until the next input. Returns false when nothing changed (then the input gets the key). */
  dismiss(): boolean
}

/**
 * Makes `input` the combobox of the list with id `listId`: Arrow Down and Arrow Up move the
 * active option, Enter chooses it, Escape dismisses the list (a second Escape reaches the
 * input, which can clear it). Focus stays in the input.
 * Returns a function that removes the keys and the ARIA attributes.
 */
export function bindCombobox(input: HTMLElement, listId: string, h: ComboboxHandlers): () => void {
  input.setAttribute('role', 'combobox')
  input.setAttribute('aria-autocomplete', 'list')
  input.setAttribute('aria-controls', listId)
  const key = (e: KeyboardEvent) => {
    if (e.isComposing) return
    const n = h.count()
    const a = h.active()
    if (e.key === 'ArrowDown' && n) {
      e.preventDefault()
      h.setActive(a < 0 || a >= n - 1 ? 0 : a + 1)
    } else if (e.key === 'ArrowUp' && n) {
      e.preventDefault()
      h.setActive(a <= 0 ? n - 1 : a - 1)
    } else if (e.key === 'Enter' && a >= 0 && a < n) {
      e.preventDefault()
      h.choose(a)
    } else if (e.key === 'Escape' && n && h.dismiss()) {
      // This Escape only hid the list: a search input would also clear its text.
      e.preventDefault()
    }
  }
  input.addEventListener('keydown', key)
  return () => {
    input.removeEventListener('keydown', key)
    for (const a of ['role', 'aria-autocomplete', 'aria-controls', 'aria-expanded', 'aria-activedescendant']) input.removeAttribute(a)
  }
}

/** Updates the state ARIA attributes of a combobox input. */
export function syncCombobox(input: HTMLElement, expanded: boolean, activeId: string | null) {
  input.setAttribute('aria-expanded', String(expanded))
  if (activeId && expanded) input.setAttribute('aria-activedescendant', activeId)
  else input.removeAttribute('aria-activedescendant')
}
