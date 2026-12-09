/** Tag: the labels and the types. */

/** The colour types of a tag. Each type has a system colour. */
export type TagType = 'default' | 'primary' | 'success' | 'warning' | 'danger'

/** The texts of a tag. Replace them to translate the view. */
export interface TagLabels {
  /** The accessible name of the close button. The tag text follows it. */
  close: string
}

export const TAG_LABELS: TagLabels = {
  close: 'Remove',
}
