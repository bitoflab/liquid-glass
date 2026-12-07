export type Placement = 'top' | 'bottom' | 'auto'

export interface AnchorResult {
  left: number
  top: number
  side: 'top' | 'bottom'
  /** Transform origin for the grow-in animation, in panel px. */
  originX: number
  originY: number
}

/**
 * Places a panel next to a trigger, inside a container. Coordinates are
 * relative to the container (or the viewport when it is `document.body`).
 * The trigger can also be a rectangle in viewport coordinates, such as a
 * text selection.
 */
export function anchor(trigger: Element | DOMRectReadOnly, container: Element, panel: { width: number; height: number }, placement: Placement, gap = 8, margin = 10): AnchorResult {
  const t = 'getBoundingClientRect' in trigger ? trigger.getBoundingClientRect() : trigger
  const isBody = container === document.body
  const c = isBody ? { left: 0, top: 0, width: innerWidth, height: innerHeight } : container.getBoundingClientRect()
  const tx = t.left - c.left
  const ty = t.top - c.top
  const below = c.height - (ty + t.height)
  const side: 'top' | 'bottom' = placement === 'auto' ? (below >= panel.height + gap + margin || below > ty ? 'bottom' : 'top') : placement
  let left = tx + t.width / 2 - panel.width / 2
  left = Math.max(margin, Math.min(left, c.width - panel.width - margin))
  const top = side === 'bottom' ? ty + t.height + gap : ty - gap - panel.height
  return {
    left,
    top: Math.max(margin, Math.min(top, c.height - panel.height - margin)),
    side,
    originX: tx + t.width / 2 - left,
    originY: side === 'bottom' ? -gap : panel.height + gap,
  }
}
