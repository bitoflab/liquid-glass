import type { ElementType, ReactNode } from 'react'
import { cx } from '../util'

export interface GlassListProps {
  /** Paints the grouped background (light grey, or black in dark mode). */
  background?: boolean
  as?: ElementType
  className?: string
  children?: ReactNode
}

/**
 * An iOS inset grouped list, as in Settings or a SwiftUI Form. Put
 * GlassListSection elements in it. The cards are solid, not glass: on iOS,
 * glass is for controls that float above the content, and a list is content.
 */
export function GlassList({ background = true, as: Tag = 'div', className, children }: GlassListProps) {
  return <Tag className={cx('lg-list', !background && 'lg-list--bare', className)}>{children}</Tag>
}
