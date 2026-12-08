/**
 * The chip a key moves to in a row of `chips`, from the chip at `index`:
 * Arrow Left / Right (mirrored in right-to-left text), Home and End.
 * Returns -1 for other keys.
 */
export function filterKey(chips: readonly HTMLElement[], index: number, key: string, rtl = false): number {
  const n = chips.length
  if (!n) return -1
  const from = index < 0 ? 0 : index
  if (key === 'Home') return 0
  if (key === 'End') return n - 1
  if (key === (rtl ? 'ArrowLeft' : 'ArrowRight')) return Math.min(n - 1, from + 1)
  if (key === (rtl ? 'ArrowRight' : 'ArrowLeft')) return Math.max(0, from - 1)
  return -1
}
