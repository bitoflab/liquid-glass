import { type HTMLAttributes, type ReactNode, type Ref } from 'react'
import { useGlass } from '../hooks'
import { cx } from '../util'

export interface GlassActionBarProps extends HTMLAttributes<HTMLDivElement> {
  /** Adds the bottom safe area under the bar, for the home indicator. */
  safeAreaInsetBottom?: boolean
  /** The accessible name of the bar. */
  label?: string
  /** The GlassActionBarIcon and GlassActionBarButton children. */
  children?: ReactNode
  ref?: Ref<HTMLDivElement>
}

/**
 * The bottom bar of a product page: a glass capsule with small icon actions
 * (GlassActionBarIcon) and one or more big buttons (GlassActionBarButton).
 * Buttons that come one after the other join as one split capsule.
 */
export function GlassActionBar({ safeAreaInsetBottom = true, label, className, children, ref, ...rest }: GlassActionBarProps) {
  const glass = useGlass({ material: 'regular' })
  return (
    <div {...rest} ref={ref} className={cx('lg-actionbar', safeAreaInsetBottom && 'is-safe-area', className)}>
      <div ref={glass} className="lg-actionbar__bar lg-glass" role="group" aria-label={label}>
        {children}
      </div>
    </div>
  )
}
