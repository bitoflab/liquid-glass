// The path bar of Files and Finder: the texts and the collapse of the middle crumbs.

/** The texts of the path bar. Replace them to translate the bar. */
export interface PathBarLabels {
  /** The accessible name of the bar. */
  path: string
  /** The accessible name of the … button. */
  more: (count: number) => string
  /** The accessible name of the menu button on the last crumb. */
  menu: (label: string) => string
}

export const PATH_BAR_LABELS: PathBarLabels = {
  path: 'Path',
  more: (count) => `${count} more ${count === 1 ? 'folder' : 'folders'}`,
  menu: (label) => `${label}, more actions`,
}

/**
 * The number of middle crumbs that go into the … button, so that the row
 * fits in `room` px. `widths` are the widths of the crumbs, first to last.
 * `more` is the width of the … button. The first and the last crumb always
 * show. The crumbs after the first one collapse first, so the nearest
 * folders stay.
 */
export function pathCollapse(widths: readonly number[], more: number, room: number): number {
  const n = widths.length
  if (n < 3) return 0
  let total = widths.reduce((a, b) => a + b, 0)
  if (total <= room + 0.5) return 0
  total += more
  for (let k = 1; k <= n - 2; k++) {
    total -= widths[k]
    if (total <= room + 0.5) return k
  }
  return n - 2
}

/**
 * The natural widths of the items of a row, also of the items that are
 * hidden or squeezed. The row gets the class `is-measuring` while it
 * measures: give its items their natural size in that state.
 */
export function measureRow(row: HTMLElement): number[] {
  row.classList.add('is-measuring')
  const widths = [...row.children].map((c) => c.getBoundingClientRect().width)
  row.classList.remove('is-measuring')
  return widths
}
