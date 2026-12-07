import { useRef, useState, type CSSProperties, type ReactNode } from 'react'
import type { Placement } from '@bitoflab/liquid-glass-core'
import { useAnchored } from '../anchored'
import { useSurface } from '../context'
import { useControllable, useGlass, useMergeRefs } from '../hooks'
import { Layer, renderTrigger, type TriggerSlot } from '../layer'
import { usePresence } from '../transition'
import { cx } from '../util'

export interface GlassPopoverProps {
  /** The control that opens it. A function gets `{ open, toggle }`. */
  trigger?: TriggerSlot
  open?: boolean
  defaultOpen?: boolean
  onOpenChange?: (open: boolean) => void
  placement?: Placement
  label?: string
  arrow?: boolean
  className?: string
  children?: ReactNode
}

const ARROW = 11

/** A glass card that grows out of its trigger, with an arrow that points at it. */
export function GlassPopover({ trigger, open, defaultOpen = false, onOpenChange, placement = 'auto', label, arrow = true, className, children }: GlassPopoverProps) {
  const [isOpen, setOpen] = useControllable(open, defaultOpen, onOpenChange)
  const { overlay } = useSurface()
  const anchorEl = useRef<HTMLSpanElement | null>(null)
  const [panel, setPanel] = useState<HTMLDivElement | null>(null)
  const p = usePresence<HTMLDivElement>(isOpen, 'lg-grow')
  const { style, side, pointX } = useAnchored(isOpen, () => setOpen(false), anchorEl, panel, overlay, placement, arrow ? ARROW + 6 : 8)
  // The arrow points at the trigger: on top of the panel when it opens below.
  const glass = useGlass(() => ({
    material: 'thick',
    blur: 10,
    tail: arrow ? { side: side === 'bottom' ? 'top' : 'bottom', x: pointX, size: ARROW } : null,
  }))
  const refs = useMergeRefs<HTMLDivElement>(glass, p.ref, setPanel)
  const toggle = () => setOpen(!isOpen)

  return (
    <>
      <span ref={anchorEl} className="lg-anchor" onClick={toggle}>
        {renderTrigger(trigger, isOpen, toggle)}
      </span>
      <Layer className="lg-layer--passive">
        {p.mounted && (
          <div
            ref={refs}
            className={cx('lg-glass lg-popover', `is-${side}`, arrow && 'has-arrow', p.className, className)}
            style={{ ...style, '--lg-arrow-x': `${pointX}px` } as CSSProperties}
            role="dialog"
            aria-label={label}
          >
            {children}
          </div>
        )}
      </Layer>
    </>
  )
}
