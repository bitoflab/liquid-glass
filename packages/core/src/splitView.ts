// The split view of iPadOS 26: the texts and the order of the columns.

/** A column of a split view. */
export type SplitColumn = 'sidebar' | 'content' | 'detail'

/** The texts of the split view. Replace them to translate the view. */
export interface SplitViewLabels {
  show: string
  back: string
}

export const SPLIT_VIEW_LABELS: SplitViewLabels = {
  show: 'Show Sidebar',
  back: 'Back',
}

/**
 * The column after `column` in the stack of a narrow split view, or the
 * column before it (`step` -1). Without a content column, the sidebar and
 * the detail are next to each other. Returns `column` at the ends.
 */
export function splitStep(column: SplitColumn, step: 1 | -1, content: boolean): SplitColumn {
  const order: SplitColumn[] = content ? ['sidebar', 'content', 'detail'] : ['sidebar', 'detail']
  const i = order.indexOf(column)
  if (i < 0) return order[0]
  return order[Math.min(order.length - 1, Math.max(0, i + step))]
}
