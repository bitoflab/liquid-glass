import { useRef, useState, type HTMLAttributes, type ReactNode, type Ref } from 'react'
import { trackLargeTitle } from '@bitoflab/liquid-glass-core'
import { useSurface } from '../context'
import { useIsoLayoutEffect, useMergeRefs } from '../hooks'
import { useScrollEdges } from '../scrollEdges'
import { cx } from '../util'

export interface GlassNavBarProps extends Omit<HTMLAttributes<HTMLElement>, 'title'> {
  title?: ReactNode
  large?: boolean
  edge?: boolean
  /** Collapses the large title when the content scrolls. */
  collapse?: boolean
  leading?: ReactNode
  trailing?: ReactNode
  ref?: Ref<HTMLElement>
}

const REST = { tracking: false, scrolled: false, collapsed: false }

/**
 * Top bar. Not glass itself (as on iOS 26 and 27): the buttons in it are.
 * Content that scrolls under it fades into a soft blur (the scroll edge effect).
 *
 * A `large` title collapses as on iOS: it moves up with the content and goes
 * under the button row, and then the small title fades in. This works when the
 * bar floats above the content that scrolls: in the `chrome` of a scrolling
 * GlassSurface, or fixed or sticky above the page.
 */
export function GlassNavBar({ title, large = false, edge = true, collapse = true, leading, trailing, ref, className, children, ...rest }: GlassNavBarProps) {
  const { scroller } = useSurface()
  const bar = useRef<HTMLElement | null>(null)
  const big = useRef<HTMLHeadingElement | null>(null)
  const refs = useMergeRefs(bar, ref)
  const [state, setState] = useState(REST)
  const active = large && collapse

  useIsoLayoutEffect(() => {
    if (!active || !bar.current || !big.current) return
    const stop = trackLargeTitle(bar.current, big.current, scroller ?? window, (s) => setState({ tracking: true, ...s }))
    if (!stop) return
    return () => {
      stop()
      setState(REST)
    }
  }, [active, scroller])

  // Without the collapsing title, the edge follows the scroll on its own.
  const edges = useScrollEdges(bar, edge && !active)
  const { tracking, scrolled, collapsed } = state
  return (
    <header
      {...rest}
      ref={refs}
      className={cx(
        'lg-navbar',
        large && 'lg-navbar--large',
        edge && 'lg-edge-top',
        edges.tracking && 'lg-edge-auto',
        edges.tracking && edges.top && 'is-under',
        tracking && 'is-tracking',
        scrolled && 'is-scrolled',
        collapsed && 'is-collapsed',
        className,
      )}
    >
      <div className="lg-navbar__row">
        <div className="lg-navbar__leading">{leading}</div>
        {(!large || tracking) && (
          <div className="lg-navbar__title" aria-hidden={large && !collapsed ? true : undefined}>
            {title}
          </div>
        )}
        <div className="lg-navbar__trailing">{trailing}</div>
      </div>
      {large && (
        <div className="lg-navbar__large">
          <h1 ref={big} className="lg-navbar__large-title">
            {title}
          </h1>
        </div>
      )}
      {children}
    </header>
  )
}
