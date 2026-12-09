export type Placement = 'top' | 'bottom' | 'auto'

export interface AnchorResult {
  left: number
  top: number
  side: 'top' | 'bottom'
  /** Transform origin for the grow-in animation, in panel px. */
  originX: number
  originY: number
  /**
   * The room for the panel on its side, in px: from the trigger to the edge
   * of the container. With too little room, the panel can cover the trigger.
   * A panel that is taller scrolls its content.
   */
  maxHeight: number
}

/** The least height a fitted panel gets. With less room on its side, it covers the trigger. */
const MIN_FIT = 180

/**
 * Places a panel next to a trigger, inside a container. Coordinates are
 * relative to the container (or the viewport when it is `document.body`).
 * The trigger can also be a rectangle in viewport coordinates, such as a
 * text selection.
 *
 * With `fit`, the panel gets no more height than `maxHeight`, and the
 * result places a panel of that height. Then the panel must scroll its
 * content, as a long menu does.
 */
export function anchor(trigger: Element | DOMRectReadOnly, container: Element, panel: { width: number; height: number }, placement: Placement, gap = 8, margin = 10, fit = false): AnchorResult {
  const t = 'getBoundingClientRect' in trigger ? trigger.getBoundingClientRect() : trigger
  const isBody = container === document.body
  const c = isBody ? { left: 0, top: 0, width: innerWidth, height: innerHeight } : container.getBoundingClientRect()
  const tx = t.left - c.left
  const ty = t.top - c.top
  const below = c.height - (ty + t.height)
  const side: 'top' | 'bottom' = placement === 'auto' ? (below >= panel.height + gap + margin || below > ty ? 'bottom' : 'top') : placement
  const room = (side === 'bottom' ? below : ty) - gap - margin
  const maxHeight = Math.max(0, Math.round(Math.max(room, Math.min(MIN_FIT, c.height - 2 * margin))))
  const height = fit ? Math.min(panel.height, maxHeight) : panel.height
  let left = tx + t.width / 2 - panel.width / 2
  left = Math.max(margin, Math.min(left, c.width - panel.width - margin))
  const top = side === 'bottom' ? ty + t.height + gap : ty - gap - height
  return {
    left,
    top: Math.max(margin, Math.min(top, c.height - height - margin)),
    side,
    originX: tx + t.width / 2 - left,
    originY: side === 'bottom' ? -gap : height + gap,
    maxHeight,
  }
}

/** The CSS variable that holds the most height of a panel that fits its room. */
export const FIT_HEIGHT = '--lg-fit-height'

/**
 * The size that a panel wants. A panel with a `.lg-menu__scroll` child fits
 * its room (`fit` is true): the child scrolls, and its hidden part counts in
 * the height. Give the child `max-height: var(--lg-fit-height)`.
 */
export function panelSize(panel: HTMLElement): { width: number; height: number; fit: boolean } {
  const box = panel.querySelector<HTMLElement>(':scope > .lg-menu__scroll')
  return { width: panel.offsetWidth, height: panel.offsetHeight + (box ? box.scrollHeight - box.clientHeight : 0), fit: !!box }
}
