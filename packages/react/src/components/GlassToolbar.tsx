import { useRef, type HTMLAttributes, type Ref } from 'react'
import { useMergeRefs } from '../hooks'
import { useScrollEdges } from '../scrollEdges'
import { cx } from '../util'

export interface GlassToolbarProps extends HTMLAttributes<HTMLDivElement> {
  placement?: 'top' | 'bottom'
  edge?: boolean
  label?: string
  ref?: Ref<HTMLDivElement>
}

/**
 * A row of glass buttons and groups, at the top or bottom of a screen.
 * Content that scrolls under it fades into a soft blur (the scroll edge effect).
 */
export function GlassToolbar({ placement = 'bottom', edge = true, label, ref, className, children, ...rest }: GlassToolbarProps) {
  const el = useRef<HTMLDivElement | null>(null)
  const refs = useMergeRefs(el, ref)
  const { tracking, top, bottom } = useScrollEdges(el, edge)
  const under = !tracking || (placement === 'top' ? top : bottom)
  return (
    <div
      {...rest}
      ref={refs}
      className={cx('lg-toolbar', `lg-toolbar--${placement}`, edge && `lg-edge-${placement} lg-edge-auto`, edge && under && 'is-under', className)}
      role="toolbar"
      aria-label={label}
    >
      {children}
    </div>
  )
}
