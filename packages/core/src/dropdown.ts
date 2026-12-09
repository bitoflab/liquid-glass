/** Dropdown menu: the options and the area of the open panel. */

/** One option of a dropdown item. */
export interface DropdownOption<I = unknown> {
  /** The text of the row, and of the title while the option is chosen. */
  text: string
  value: string | number
  /** An icon before the text: a component. */
  icon?: I
  disabled?: boolean
}

/** Where the panel of a dropdown menu goes, in px from the container edges. */
export interface DropdownArea {
  /** The top edge of the area for the panel and the scrim. */
  top: number
  /** The bottom edge, from the bottom of the container. */
  bottom: number
  /** The left edge of the panel: the left edge of the bar. */
  left: number
  /** The width of the panel: the width of the bar. */
  width: number
}

/**
 * The area under the bar (`down`) or over it (`up`), in the container: the
 * overlay of a surface, or the viewport when `container` is null. The panel
 * and the scrim fill this area, so the bar itself is not dimmed.
 */
export function dropdownArea(bar: Element, container: Element | null, direction: 'down' | 'up' = 'down'): DropdownArea {
  const b = bar.getBoundingClientRect()
  const c = container ? container.getBoundingClientRect() : { top: 0, left: 0, height: innerHeight }
  const left = b.left - c.left
  if (direction === 'up') return { top: 0, bottom: Math.max(0, c.height - (b.top - c.top)), left, width: b.width }
  return { top: Math.max(0, b.bottom - c.top), bottom: 0, left, width: b.width }
}
