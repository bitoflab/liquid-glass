/** The options of `rovingKey`. */
export interface RovingOptions {
  /** The arrow keys that move: `x` (Left, Right), `y` (Up, Down) or `both`. Default: `x`. */
  axis?: 'x' | 'y' | 'both'
  /** Past the last item, go to the first item, and back. Default: true. */
  wrap?: boolean
  /** Right-to-left text: Arrow Left and Arrow Right change places. */
  rtl?: boolean
  /** Items that the keys skip, such as disabled items. */
  skip?: (index: number) => boolean
}

/**
 * The item that a key moves to in a row or a column of `count` items, from
 * the item at `index`: the arrow keys of `axis`, Home and End. Skipped items
 * do not take the focus. Returns -1 for other keys, and when no item can
 * take the focus.
 */
export function rovingKey(count: number, index: number, key: string, options: RovingOptions = {}): number {
  const { axis = 'x', wrap = true, rtl = false, skip = () => false } = options
  const x = axis !== 'y'
  const y = axis !== 'x'
  let step = 0
  if (x && key === (rtl ? 'ArrowLeft' : 'ArrowRight')) step = 1
  else if (x && key === (rtl ? 'ArrowRight' : 'ArrowLeft')) step = -1
  else if (y && key === 'ArrowDown') step = 1
  else if (y && key === 'ArrowUp') step = -1
  else if (key !== 'Home' && key !== 'End') return -1
  const open = (i: number) => i >= 0 && i < count && !skip(i)
  if (!step) {
    // Home goes to the first item that can take the focus, End to the last one.
    const d = key === 'Home' ? 1 : -1
    for (let i = d > 0 ? 0 : count - 1; i >= 0 && i < count; i += d) if (open(i)) return i
    return -1
  }
  let i = index < 0 ? (step > 0 ? -1 : count) : index
  for (let n = 0; n < count; n++) {
    i += step
    if (i < 0 || i >= count) {
      if (!wrap) return open(index) ? index : -1
      i = (i + count) % count
    }
    if (open(i)) return i
  }
  return -1
}
