/** Star rating: the labels, the keys, the star under a pointer and the fill of each star. */

/** The texts of a rating. Replace them to translate the view. */
export interface RatingLabels {
  /** The accessible name of the row of stars. */
  label: string
  /** The accessible name of one star, or of a half value such as 3.5. */
  star: (value: number) => string
  /** The accessible text of a read-only rating, such as "4.3 of 5 stars". */
  value: (value: number, count: number) => string
}

export const RATING_LABELS: RatingLabels = {
  label: 'Rating',
  star: (n) => `${n} ${n === 1 ? 'Star' : 'Stars'}`,
  value: (v, count) => `${Math.round(v * 10) / 10} of ${count} stars`,
}

/** The options of `ratingKey` and `starAt`. */
export interface RatingOptions {
  /** Right-to-left text: the first star is on the right. */
  rtl?: boolean
  /** The number of stars. Default: 5. */
  count?: number
  /** Half stars: a key steps by 0.5, and the left half of a star gives a half value. */
  half?: boolean
}

/**
 * The rating after a key on the stars. The arrow keys step by 1, or by 0.5
 * with `half`. Home and End go to the lowest and the highest value. Other
 * keys return null. Pass `true` in place of the options for right-to-left text.
 */
export function ratingKey(rating: number, key: string, options: boolean | RatingOptions = false): number | null {
  const { rtl = false, count = 5, half = false } = typeof options === 'boolean' ? { rtl: options } : options
  const step = half ? 0.5 : 1
  const fwd = rtl ? 'ArrowLeft' : 'ArrowRight'
  const back = rtl ? 'ArrowRight' : 'ArrowLeft'
  // A value between steps, such as 4.3, goes to the next step in the direction of the key.
  if (key === fwd || key === 'ArrowUp') return Math.min(count, Math.max(step, Math.floor(rating / step) * step + step))
  if (key === back || key === 'ArrowDown') return Math.max(step, Math.ceil(rating / step) * step - step)
  if (key === 'Home') return step
  if (key === 'End') return count
  return null
}

/**
 * The rating under a pointer at client x: 1 to the number of stars, or 0.5
 * steps with `half`. Before the first star is the lowest value, after the
 * last star is the highest value. `stars` are the star elements, in order.
 */
export function starAt(stars: ArrayLike<Element>, x: number, options: RatingOptions = {}): number {
  const { rtl = false, half = false } = options
  let n = half ? 0.5 : 1
  for (let i = 0; i < stars.length; i++) {
    const r = stars[i].getBoundingClientRect()
    // The distance from the start edge of the star, in the reading direction.
    const d = rtl ? r.right - x : x - r.left
    if (d < 0) continue
    n = half && d < r.width / 2 ? i + 0.5 : i + 1
  }
  return n
}

/** How much of star `n` (1 based) a rating fills: 0 to 1. */
export function ratingFill(rating: number, n: number): number {
  return Math.min(1, Math.max(0, rating - (n - 1)))
}
