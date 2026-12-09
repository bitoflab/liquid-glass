/** Grid and bottom bars: icons by name, arrow keys in a grid, and the bar button colours. */
import { ICONS, type IconData } from './icons'
import { photoGridKey } from './photoPicker'

/** The name of a built-in icon: a key of `ICONS`, such as `heart`. */
export type IconName = keyof typeof ICONS

/** The built-in icon with this name, or null for other values. */
export function namedIcon(icon: unknown): IconData | null {
  return typeof icon === 'string' && Object.prototype.hasOwnProperty.call(ICONS, icon) ? ICONS[icon as IconName] : null
}

/**
 * The item that a key moves to in a grid of `count` items with `columns`
 * columns: the arrow keys, Home and End. Right-to-left text swaps Arrow Left
 * and Arrow Right. Returns -1 for other keys.
 */
export function gridKey(key: string, index: number, count: number, columns: number, rtl = false): number {
  const k = rtl && key === 'ArrowLeft' ? 'ArrowRight' : rtl && key === 'ArrowRight' ? 'ArrowLeft' : key
  return photoGridKey(k, index, count, columns)
}

/** The colour types of a bar button. */
export type BarButtonType = 'default' | 'primary' | 'success' | 'warning' | 'danger'

/** The tint of each button type, for the glass. `default` has no tint: it is clear glass. */
export const BAR_BUTTON_TINTS: Record<BarButtonType, string | undefined> = {
  default: undefined,
  primary: '#0a84ff',
  success: '#34c759',
  warning: '#ff9500',
  danger: '#ff3b30',
}
