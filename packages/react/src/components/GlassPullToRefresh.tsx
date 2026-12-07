import { useEffect, useImperativeHandle, useRef, useState, type HTMLAttributes, type Ref } from 'react'
import { attachPull, type PullController } from '@bitoflab/liquid-glass-core'
import { useSurface } from '../context'
import { cx } from '../util'

export interface GlassPullToRefreshHandle {
  /** Shows the indicator and runs `onRefresh`, as a pull does. */
  refresh: () => Promise<void>
}

export interface GlassPullToRefreshProps extends HTMLAttributes<HTMLDivElement> {
  /** Starts the refresh. Return a promise: the indicator spins until it settles. */
  onRefresh?: () => unknown
  disabled?: boolean
  /** The pull distance that starts a refresh, in px. */
  threshold?: number
  /** Read out while the refresh runs. */
  label?: string
  ref?: Ref<GlassPullToRefreshHandle>
}

const SPOKES = 8

/**
 * Pull to refresh, as SwiftUI `refreshable`. Drag the content down at the top:
 * the activity indicator draws its spokes, and past the threshold the release
 * starts the refresh.
 *
 * It uses the surface's scroller, or the nearest scrolling box, or the page.
 * Only touch input pulls. Call `refresh()` on the ref to start it from code.
 */
export function GlassPullToRefresh({ onRefresh, disabled = false, threshold = 80, label = 'Refreshing', ref, className, children, ...rest }: GlassPullToRefreshProps) {
  const { scroller } = useSurface()
  const root = useRef<HTMLDivElement | null>(null)
  const controller = useRef<PullController | null>(null)
  const [refreshing, setRefreshing] = useState(false)
  const latest = useRef({ onRefresh, disabled, threshold, scroller })
  latest.current = { onRefresh, disabled, threshold, scroller }

  useEffect(() => {
    const c = attachPull(root.current!, () => latest.current.scroller, {
      onRefresh: async () => {
        setRefreshing(true)
        try {
          await latest.current.onRefresh?.()
        } finally {
          setRefreshing(false)
        }
      },
      disabled: () => latest.current.disabled,
      threshold: () => latest.current.threshold,
    })
    controller.current = c
    return () => {
      c.destroy()
      controller.current = null
    }
  }, [])
  useImperativeHandle(ref, () => ({ refresh: () => controller.current?.refresh() ?? Promise.resolve() }), [])

  return (
    <div {...rest} ref={root} className={cx('lg-refresh', className)} aria-busy={refreshing}>
      <div className="lg-refresh__indicator" aria-hidden="true">
        <span className="lg-spinner lg-refresh__spinner">
          <svg viewBox="0 0 24 24">
            {Array.from({ length: SPOKES }, (_, i) => (
              <line
                key={i}
                x1="12"
                y1="2.6"
                x2="12"
                y2="7.4"
                transform={`rotate(${i * (360 / SPOKES)} 12 12)`}
                style={{ ['--i' as string]: i, animationDelay: `${(i - SPOKES) / SPOKES}s` }}
              />
            ))}
          </svg>
        </span>
      </div>
      <div className="lg-refresh__content">{children}</div>
      <span className="lg-refresh__status" role="status">
        {refreshing ? label : ''}
      </span>
    </div>
  )
}
