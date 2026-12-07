import type { ElementType, HTMLAttributes, Ref } from 'react'
import type { GlassMaterial } from '@bitoflab/liquid-glass-core'
import { MergeContext } from '../context'
import { chain, useMergeRefs, useGlass, usePress } from '../hooks'
import { cx } from '../util'

export interface GlassPanelProps extends HTMLAttributes<HTMLElement> {
  material?: GlassMaterial
  tint?: string
  blur?: number
  refraction?: number
  magnify?: number
  /** Swells under the pointer and on press, as iOS glass does. */
  interactive?: boolean
  as?: ElementType
  ref?: Ref<HTMLElement>
}

/** A piece of glass. Put any content in it. */
export function GlassPanel({ material = 'regular', tint, blur, refraction, magnify, interactive = false, as: Tag = 'div', ref, className, children, ...rest }: GlassPanelProps) {
  const glass = useGlass({ material, tint, blur, refraction, magnify })
  const { pressed, handlers } = usePress()
  const refs = useMergeRefs(glass, ref)
  const on = interactive
    ? {
        onPointerDown: chain(rest.onPointerDown, handlers.onPointerDown),
        onPointerUp: chain(rest.onPointerUp, handlers.onPointerUp),
        onPointerCancel: chain(rest.onPointerCancel, handlers.onPointerCancel),
        onPointerLeave: chain(rest.onPointerLeave, handlers.onPointerLeave),
      }
    : {}
  return (
    <Tag
      {...rest}
      {...on}
      ref={refs}
      className={cx('lg-glass', `lg-m-${material}`, interactive && 'lg-interactive', interactive && pressed && 'is-pressed', className)}
    >
      <MergeContext value={false}>{children}</MergeContext>
    </Tag>
  )
}
