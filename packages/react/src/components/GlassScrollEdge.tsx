import { useRef, type ElementType, type HTMLAttributes, type Ref } from 'react'
import { useMergeRefs } from '../hooks'
import { useScrollEdges } from '../scrollEdges'
import { cx } from '../util'

export interface GlassScrollEdgeProps extends HTMLAttributes<HTMLElement> {
  /** The edge of the scroll area that the bar sits on. */
  edge?: 'top' | 'bottom'
  /** Shows the effect at all times. */
  always?: boolean
  as?: ElementType
  ref?: Ref<HTMLElement>
}

/**
 * The scroll edge effect for a bar of your own: content that scrolls under it
 * fades into a soft blur. The effect shows only while content is under the
 * edge. GlassNavBar and GlassToolbar have it built in.
 *
 * Put it where it stays in place while the content scrolls: in the `chrome`
 * of a scrolling GlassSurface, or fixed or sticky on the page.
 */
export function GlassScrollEdge({ edge = 'top', always = false, as: Tag = 'div', ref, className, children, ...rest }: GlassScrollEdgeProps) {
  const el = useRef<HTMLElement | null>(null)
  const refs = useMergeRefs(el, ref)
  const { tracking, top, bottom } = useScrollEdges(el, !always)
  const under = always || !tracking || (edge === 'top' ? top : bottom)
  return (
    <Tag {...rest} ref={refs} className={cx('lg-scroll-edge lg-edge-auto', `lg-edge-${edge}`, under && 'is-under', className)}>
      {children}
    </Tag>
  )
}
