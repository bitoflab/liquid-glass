import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import type { Placement } from '@bitoflab/liquid-glass-core'
import { useAnchored } from '../anchored'
import { useSurface } from '../context'
import { useControllable, useGlass, useMergeRefs } from '../hooks'
import { Layer, renderTrigger, type TriggerSlot } from '../layer'
import { usePresence } from '../transition'
import { cx } from '../util'
import { GlassButton } from './GlassButton'

export interface DialogAction {
  label: string
  value?: string
  /** `cancel` actions do not show: a press outside or Escape picks them. */
  role?: 'default' | 'destructive' | 'cancel'
  disabled?: boolean
}

export interface GlassConfirmationDialogProps {
  title?: string
  message?: ReactNode
  actions: DialogAction[]
  placement?: Placement
  /** The control that opens it. A function gets `{ open, toggle }`. */
  trigger?: TriggerSlot
  open?: boolean
  defaultOpen?: boolean
  onOpenChange?: (open: boolean) => void
  /** Fires with the chosen action's value (or label). */
  onAction?: (value: string) => void
  /** Fires when the dialog closes without a choice. */
  onCancel?: () => void
  className?: string
  /** The message, in place of `message`. */
  children?: ReactNode
}

/**
 * The iOS confirmation dialog (an action sheet). It grows out of the control
 * that opened it, as a glass card with a stack of actions. The page is not
 * dimmed. A press outside the card, or Escape, cancels it.
 */
export function GlassConfirmationDialog({
  title,
  message,
  actions,
  placement = 'auto',
  trigger,
  open,
  defaultOpen = false,
  onOpenChange,
  onAction,
  onCancel,
  className,
  children,
}: GlassConfirmationDialogProps) {
  const [isOpen, setOpen] = useControllable(open, defaultOpen, onOpenChange)
  const { overlay } = useSurface()
  const anchorEl = useRef<HTMLSpanElement | null>(null)
  const [panel, setPanel] = useState<HTMLDivElement | null>(null)
  const p = usePresence<HTMLDivElement>(isOpen, 'lg-grow', {
    onAfterEnter: () => p.ref.current?.querySelector<HTMLElement>('.lg-dialog__action:not(:disabled)')?.focus({ preventScroll: true }),
  })
  const glass = useGlass({ material: 'thick' })
  const refs = useMergeRefs<HTMLDivElement>(glass, p.ref, setPanel)
  const { style } = useAnchored(isOpen, () => setOpen(false), anchorEl, panel, overlay, placement, 10)
  const titleId = useId()

  // A close without a choice picks the cancel action.
  const chosen = useRef(false)
  const prev = useRef(isOpen)
  useEffect(() => {
    if (prev.current === isOpen) return
    prev.current = isOpen
    if (isOpen) chosen.current = false
    else if (!chosen.current) {
      const cancel = actions.find((a) => a.role === 'cancel')
      if (cancel) onAction?.(cancel.value ?? cancel.label)
      onCancel?.()
    }
  }, [isOpen])

  function choose(a: DialogAction) {
    if (a.disabled) return
    chosen.current = true
    onAction?.(a.value ?? a.label)
    setOpen(false)
    // Give focus back to the control that opened it.
    anchorEl.current?.querySelector<HTMLElement>('button,a[href],[tabindex]')?.focus()
  }
  function key(e: KeyboardEvent) {
    const d = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0
    const card = p.ref.current
    if (!d || !card) return
    e.preventDefault()
    const all = [...card.querySelectorAll<HTMLElement>('.lg-dialog__action:not(:disabled)')]
    const i = all.indexOf(document.activeElement as HTMLElement)
    all[(i + d + all.length) % all.length]?.focus()
  }
  const toggle = () => setOpen(!isOpen)
  const text = children ?? message
  const hasText = text != null && text !== false && text !== ''

  return (
    <>
      <span ref={anchorEl} className="lg-anchor" onClick={toggle}>
        {renderTrigger(trigger, isOpen, toggle)}
      </span>
      <Layer className="lg-layer--passive">
        {p.mounted && (
          <div
            ref={refs}
            className={cx('lg-glass lg-dialog', p.className, className)}
            style={style}
            role="dialog"
            aria-modal="true"
            aria-labelledby={title ? titleId : undefined}
            aria-label={title ? undefined : 'Choose an action'}
            onKeyDown={key}
          >
            {(title || hasText) && (
              <div className="lg-dialog__head">
                {title && (
                  <h2 id={titleId} className="lg-dialog__title">
                    {title}
                  </h2>
                )}
                {hasText && <p className="lg-dialog__message">{text}</p>}
              </div>
            )}
            {actions
              .filter((a) => a.role !== 'cancel')
              .map((a) => (
                <GlassButton key={a.label} className={cx('lg-dialog__action', a.role === 'destructive' && 'is-destructive')} disabled={a.disabled} onClick={() => choose(a)}>
                  {a.label}
                </GlassButton>
              ))}
          </div>
        )}
      </Layer>
    </>
  )
}
