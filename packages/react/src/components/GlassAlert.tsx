import { useEffect, type ReactNode } from 'react'
import { holdPageScroll, scrimDim } from '@bitoflab/liquid-glass-core'
import { useControllable, useGlass, useMergeRefs } from '../hooks'
import { Layer } from '../layer'
import { usePresence } from '../transition'
import { cx } from '../util'
import { GlassButton } from './GlassButton'

export interface AlertAction {
  label: string
  value?: string
  role?: 'default' | 'cancel' | 'destructive'
}

export interface GlassAlertProps {
  title: string
  message?: ReactNode
  actions?: AlertAction[]
  open?: boolean
  defaultOpen?: boolean
  onOpenChange?: (open: boolean) => void
  /** Fires with the chosen action's value (or label). */
  onAction?: (value: string) => void
  /** The message, in place of `message`. */
  children?: ReactNode
}

const OK: AlertAction[] = [{ label: 'OK', role: 'cancel' }]

/** The iOS alert: a glass card in the centre, over a dimmed page. */
export function GlassAlert({ title, message, actions = OK, open, defaultOpen = false, onOpenChange, onAction, children }: GlassAlertProps) {
  const [isOpen, setOpen] = useControllable(open, defaultOpen, onOpenChange)
  const scrim = usePresence<HTMLDivElement>(isOpen, 'lg-fade')
  // Focus the first non-cancel action once the alert is on screen.
  const box = usePresence<HTMLDivElement>(isOpen, 'lg-pop', {
    onAfterEnter: () => {
      const el = box.ref.current
      ;(el?.querySelector<HTMLElement>('.lg-alert__action:not(.is-cancel)') ?? el?.querySelector<HTMLElement>('.lg-alert__action'))?.focus({ preventScroll: true })
    },
  })
  // The backdrop raster has no scrim: pass its colour, so the glass shows the dimmed page.
  const glass = useGlass(() => ({ material: 'thick', dim: scrimDim(scrim.ref.current) }))
  const boxRefs = useMergeRefs<HTMLDivElement>(glass, box.ref)

  function choose(a: AlertAction) {
    onAction?.(a.value ?? a.label)
    setOpen(false)
  }
  useEffect(() => {
    if (!isOpen) return
    const esc = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      const cancel = actions.find((a) => a.role === 'cancel')
      if (cancel) choose(cancel)
    }
    document.addEventListener('keydown', esc)
    return () => document.removeEventListener('keydown', esc)
  })
  // While open, a drag on the alert or the dimmed page does not scroll the page behind.
  useEffect(() => (isOpen ? holdPageScroll(() => [scrim.ref.current, box.ref.current]) : undefined), [isOpen])

  const text = children ?? message
  return (
    <Layer className="lg-layer--center">
      {scrim.mounted && <div ref={scrim.ref} className={cx('lg-scrim lg-scrim--alert', scrim.className)} />}
      {box.mounted && (
        <div ref={boxRefs} className={cx('lg-glass lg-alert', box.className)} role="alertdialog" aria-modal="true" aria-label={title}>
          <h2 className="lg-alert__title">{title}</h2>
          {text != null && text !== '' && <p className="lg-alert__message">{text}</p>}
          <div className={cx('lg-alert__actions', actions.length > 2 && 'is-stacked')}>
            {actions.map((a) => (
              <GlassButton
                key={a.label}
                className={cx('lg-alert__action', a.role === 'cancel' && 'is-cancel', a.role === 'destructive' && 'is-destructive')}
                onClick={() => choose(a)}
              >
                {a.label}
              </GlassButton>
            ))}
          </div>
        </div>
      )}
    </Layer>
  )
}
