import type { ElementType, ReactNode } from 'react'
import { ListEditContext } from '../context'
import { cx } from '../util'

export interface GlassListProps {
  /** Paints the grouped background (light grey, or black in dark mode). */
  background?: boolean
  /** Edit mode: delete controls and reorder handles show. */
  editing?: boolean
  as?: ElementType
  className?: string
  children?: ReactNode
}

/**
 * An iOS inset grouped list, as in Settings or a SwiftUI Form. Put
 * GlassListSection elements in it. The cards are solid, not glass: on iOS,
 * glass is for controls that float above the content, and a list is content.
 *
 * With `editing`, rows with `deletable` show a delete control and rows with
 * `movable` show a reorder handle (as SwiftUI edit mode).
 */
export function GlassList({ background = true, editing = false, as: Tag = 'div', className, children }: GlassListProps) {
  return (
    <Tag className={cx('lg-list', !background && 'lg-list--bare', editing && 'is-editing', className)}>
      <ListEditContext value={editing}>{children}</ListEditContext>
    </Tag>
  )
}
