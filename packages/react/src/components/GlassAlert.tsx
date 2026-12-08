import { useEffect, useRef, useState, type ReactNode } from 'react'
import { holdPageScroll, scrimDim } from '@bitoflab/liquid-glass-core'
import { useControllable, useGlass, useMergeRefs } from '../hooks'
import { useSurface } from '../context'
import { Layer } from '../layer'
import { usePresence } from '../transition'
import { cx } from '../util'
import { GlassButton } from './GlassButton'

export interface AlertAction {
  label: string
  value?: string
  role?: 'default' | 'cancel' | 'destructive'
}

/** A text field in an alert, as in a Rename or Sign In alert. */
export interface AlertField {
  placeholder?: string
  /** The text when the alert opens. */
  value?: string
  type?: 'text' | 'password' | 'email' | 'number' | 'tel' | 'url'
  /** The accessible name. Defaults to the placeholder. */
  label?: string
  autoComplete?: string
}

export interface GlassAlertProps {
  title: string
  message?: ReactNode
  actions?: AlertAction[]
  /** Text fields under the message. Their texts come with `onAction`. */
  fields?: AlertField[]
  open?: boolean
  defaultOpen?: boolean
  onOpenChange?: (open: boolean) => void
  /** Fires with the chosen action's value (or label), and the texts of the fields in order. */
  onAction?: (value: string, values: string[]) => void
  /** The message, in place of `message`. */
  children?: ReactNode
}

const OK: AlertAction[] = [{ label: 'OK', role: 'cancel' }]
const NO_FIELDS: AlertField[] = []

/** The iOS alert: a glass card in the centre, over a dimmed page. */
export function GlassAlert({ title, message, actions = OK, fields = NO_FIELDS, open, defaultOpen = false, onOpenChange, onAction, children }: GlassAlertProps) {
  const [isOpen, setOpen] = useControllable(open, defaultOpen, onOpenChange)
  // The field texts start again from `fields` each time the alert opens.
  const [values, setValues] = useState<string[]>(() => fields.map((f) => f.value ?? ''))
  const [wasOpen, setWasOpen] = useState(isOpen)
  if (isOpen !== wasOpen) {
    setWasOpen(isOpen)
    if (isOpen) setValues(fields.map((f) => f.value ?? ''))
  }
  const scrim = usePresence<HTMLDivElement>(isOpen, 'lg-fade')
  // Focus the first field, or the first non-cancel action, once the alert is on screen.
  function focusFirst() {
    const el = box.ref.current
    const field = el?.querySelector<HTMLInputElement>('.lg-alert__field')
    if (field) {
      field.focus({ preventScroll: true })
      // The caret goes to the end. Email and number fields have no selection API: setSelectionRange throws there.
      if (/^(text|search|url|tel|password)$/.test(field.type)) field.setSelectionRange(field.value.length, field.value.length)
      return
    }
    ;(el?.querySelector<HTMLElement>('.lg-alert__action:not(.is-cancel)') ?? el?.querySelector<HTMLElement>('.lg-alert__action'))?.focus({ preventScroll: true })
  }
  const box = usePresence<HTMLDivElement>(isOpen, 'lg-pop', { onAfterEnter: focusFirst })
  // An alert that mounts open has no enter transition. Focus it once its box is in the
  // overlay layer, which can arrive one render later than the alert.
  const { overlay } = useSurface()
  const pendingFocus = useRef(isOpen)
  useEffect(() => {
    if (!pendingFocus.current) return
    if (!isOpen) pendingFocus.current = false
    else if (box.ref.current) {
      pendingFocus.current = false
      focusFirst()
    }
  }, [isOpen, overlay])
  // The backdrop raster has no scrim: pass its colour, so the glass shows the dimmed page.
  const glass = useGlass(() => ({ material: 'thick', dim: scrimDim(scrim.ref.current) }))
  const boxRefs = useMergeRefs<HTMLDivElement>(glass, box.ref)

  function choose(a: AlertAction) {
    onAction?.(a.value ?? a.label, [...values])
    setOpen(false)
  }
  /** Enter in a field: the main action (the first that is not Cancel). */
  function submit() {
    const a = actions.find((x) => x.role !== 'cancel') ?? actions[0]
    if (a) choose(a)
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
          {fields.length > 0 && (
            <div className="lg-alert__fields">
              {fields.map((f, i) => (
                <input
                  key={i}
                  className="lg-alert__field"
                  type={f.type ?? 'text'}
                  placeholder={f.placeholder}
                  aria-label={f.label ?? f.placeholder}
                  autoComplete={f.autoComplete ?? 'off'}
                  value={values[i] ?? ''}
                  onChange={(e) => setValues((v) => v.map((x, k) => (k === i ? e.target.value : x)))}
                  onKeyDown={(e) => {
                    if (e.key !== 'Enter') return
                    e.preventDefault()
                    submit()
                  }}
                />
              ))}
            </div>
          )}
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
