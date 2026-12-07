import type { HTMLAttributes, Ref } from 'react'
import { ButtonGroupContext, MergeContext } from '../context'
import { useMergeRefs, useGlass } from '../hooks'
import { cx } from '../util'

export interface GlassButtonGroupProps extends HTMLAttributes<HTMLDivElement> {
  label?: string
  ref?: Ref<HTMLDivElement>
}

/** One glass capsule around several buttons, as in iOS toolbars. Put `GlassButton`s inside. */
export function GlassButtonGroup({ label, ref, className, children, ...rest }: GlassButtonGroupProps) {
  const glass = useGlass({ material: 'regular' })
  const refs = useMergeRefs<HTMLDivElement>(glass, ref)
  return (
    <div {...rest} ref={refs} className={cx('lg-glass lg-group', className)} role="group" aria-label={label}>
      <MergeContext value={false}>
        <ButtonGroupContext value={true}>{children}</ButtonGroupContext>
      </MergeContext>
    </div>
  )
}
