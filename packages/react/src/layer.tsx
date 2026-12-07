import type { ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { useSurface } from './context'
import { cx } from './util'

/**
 * The layer that holds an overlay: in the surface's overlay slot, or fixed
 * over the page outside a surface.
 */
export function Layer({ className, children }: { className?: string; children: ReactNode }) {
  const { overlay, inSurface } = useSurface()
  if (!overlay) return null
  return createPortal(<div className={cx('lg-layer', className, !inSurface && 'lg-layer--fixed')}>{children}</div>, overlay)
}

export type TriggerSlot = ReactNode | ((state: { open: boolean; toggle: () => void }) => ReactNode)

/** The control that opens a popover, menu or dialog. */
export function renderTrigger(trigger: TriggerSlot, open: boolean, toggle: () => void) {
  return typeof trigger === 'function' ? trigger({ open, toggle }) : trigger
}
