import { snapValue } from './control'

/**
 * The new value of a key on a slider thumb, or null for other keys.
 * Arrows move one `step` (5 % of the range when `step` is 0), Page Up / Down
 * five steps, Home and End go to `min` and `max`.
 */
export function sliderKey(key: string, value: number, min: number, max: number, step: number): number | null {
  const s = step || (max - min) / 20
  const map: Record<string, number> = { ArrowRight: s, ArrowUp: s, ArrowLeft: -s, ArrowDown: -s, PageUp: s * 5, PageDown: -s * 5 }
  if (key === 'Home') return min
  if (key === 'End') return max
  if (key in map) return snapValue(value + map[key], min, max, step)
  return null
}
