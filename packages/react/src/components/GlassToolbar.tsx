import type { HTMLAttributes, Ref } from 'react'
import { cx } from '../util'

export interface GlassToolbarProps extends HTMLAttributes<HTMLDivElement> {
  placement?: 'top' | 'bottom'
  edge?: boolean
  label?: string
  ref?: Ref<HTMLDivElement>
}

/** A row of glass buttons and groups, at the top or bottom of a screen. */
export function GlassToolbar({ placement = 'bottom', edge = true, label, className, children, ...rest }: GlassToolbarProps) {
  return (
    <div {...rest} className={cx('lg-toolbar', `lg-toolbar--${placement}`, edge && `lg-edge-${placement}`, className)} role="toolbar" aria-label={label}>
      {children}
    </div>
  )
}
