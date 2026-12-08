import { useId, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import type { Placement } from '@bitoflab/liquid-glass-core'
import { useAnchored } from '../anchored'
import { useSurface } from '../context'
import { useControllable, useGlass, useMergeRefs } from '../hooks'
import { IconXmark } from '../icons'
import { Layer } from '../layer'
import { usePresence } from '../transition'
import { cx } from '../util'

export interface TipAction {
  label: string
  value?: string
}

export interface GlassTipProps {
  title: ReactNode
  message?: ReactNode
  /** The icon at the leading edge. */
  icon?: ReactNode
  actions?: TipAction[]
  onAction?: (action: TipAction) => void
  /** The control the tip points at. With a trigger the tip is a popover. */
  trigger?: ReactNode
  open?: boolean
  defaultOpen?: boolean
  onOpenChange?: (open: boolean) => void
  /** Where a popover tip opens. */
  placement?: Placement
  /** A popover tip has an arrow. */
  arrow?: boolean
  /** Accessible name of the close button. */
  closeLabel?: string
  className?: string
  /** The message, in place of `message`. */
  children?: ReactNode
}

const ARROW = 11
const NO_ACTIONS: TipAction[] = []

/**
 * A tip, as TipKit shows one: an icon, a title, a message, a close button and
 * actions. Without a `trigger` it is an inline card in the layout. With a
 * `trigger` it is a glass popover with an arrow that points at the trigger.
 * It shows while `open` is true (the default). The close button, a press
 * outside a popover tip or Escape set `open` to false.
 */
export function GlassTip({
  title,
  message,
  icon,
  actions = NO_ACTIONS,
  onAction,
  trigger,
  open,
  defaultOpen = true,
  onOpenChange,
  placement = 'auto',
  arrow = true,
  closeLabel = 'Close tip',
  className,
  children,
}: GlassTipProps) {
  const [isOpen, setOpen] = useControllable(open, defaultOpen, onOpenChange)
  const popover = trigger != null && trigger !== false
  const { overlay } = useSurface()
  const anchorEl = useRef<HTMLSpanElement | null>(null)
  const [panel, setPanel] = useState<HTMLDivElement | null>(null)
  const p = usePresence<HTMLDivElement>(isOpen, popover ? 'lg-grow' : 'lg-fade')
  const close = () => setOpen(false)
  const { style, side, pointX } = useAnchored(popover && isOpen, close, anchorEl, panel, overlay, placement, arrow ? ARROW + 6 : 8)
  const glass = useGlass(() => ({
    material: 'thick',
    blur: 10,
    tail: arrow ? { side: side === 'bottom' ? 'top' : 'bottom', x: pointX, size: ARROW } : null,
  }), popover)
  const refs = useMergeRefs<HTMLDivElement>(glass, p.ref, setPanel)
  const titleId = useId()
  const body = children ?? message

  const content = (
    <>
      <div className="lg-tip__main">
        {icon != null && (
          <span className="lg-tip__icon" aria-hidden="true">
            {icon}
          </span>
        )}
        <div className="lg-tip__text">
          <p id={titleId} className="lg-tip__title">
            {title}
          </p>
          {body != null && body !== false && <div className="lg-tip__message">{body}</div>}
        </div>
        <button type="button" className="lg-tip__close" aria-label={closeLabel} onClick={close}>
          <IconXmark />
        </button>
      </div>
      {actions.length > 0 && (
        <div className="lg-tip__actions">
          {actions.map((a) => (
            <button key={a.label} type="button" className="lg-tip__action" onClick={() => onAction?.(a)}>
              {a.label}
            </button>
          ))}
        </div>
      )}
    </>
  )

  if (!popover)
    return p.mounted ? (
      <div ref={p.ref} className={cx('lg-tip lg-tip--inline', p.className, className)} role="note" aria-labelledby={titleId}>
        {content}
      </div>
    ) : null

  return (
    <>
      <span ref={anchorEl} className="lg-anchor">
        {trigger}
      </span>
      <Layer className="lg-layer--passive">
        {p.mounted && (
          <div
            ref={refs}
            className={cx('lg-glass lg-tip lg-tip--popover', `is-${side}`, arrow && 'has-arrow', p.className, className)}
            style={{ ...style, '--lg-arrow-x': `${pointX}px` } as CSSProperties}
            role="dialog"
            aria-labelledby={titleId}
          >
            {content}
          </div>
        )}
      </Layer>
    </>
  )
}
