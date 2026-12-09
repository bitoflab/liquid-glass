import { useCallback, useId, useMemo, useRef, useState, type ReactNode } from 'react'
import type { FormRule } from '@bitoflab/liquid-glass-core'
import { FormRowContext } from '../form'
import { cx } from '../util'

export interface GlassFormFieldProps {
  /** The visible label. It is also the accessible name of the control. */
  label?: ReactNode
  /** The key of the value in the form. */
  name?: string
  rules?: FormRule[]
  /** A help text under the row. A message of a failed rule replaces it. */
  help?: string
  /** An error text from your own check. It shows in place of the message of the form. */
  error?: string
  /** `inline`: label and control in one line. `stacked`: the label over the control. */
  layout?: 'inline' | 'stacked'
  className?: string
  /** One control. */
  children?: ReactNode
}

/**
 * One row of a GlassForm, as an iOS form row: the label at the leading edge
 * and the control at the trailing edge, or the label over the control
 * (`layout="stacked"`). The message of a failed rule, or the help text,
 * shows under the row.
 *
 * Put one control in it: GlassTextField, GlassToggle, GlassCheckbox,
 * GlassStepper, GlassSelect, GlassDatePicker, a compact GlassRadioGroup or
 * GlassCodeField. The control takes the `name` and the `rules` of the row.
 */
export function GlassFormField({ label, name, rules, help, error, layout = 'inline', className, children }: GlassFormFieldProps) {
  const id = useId()
  const labelId = `${id}-label`
  const messageId = `${id}-message`
  const [reported, setReported] = useState({ error: '', help: '' })
  const focus = useRef<(() => void) | null>(null)
  const report = useCallback((s: { error: string; help: string }) => setReported((r) => (r.error === s.error && r.help === s.help ? r : s)), [])
  const focusWith = useCallback((fn: (() => void) | null) => void (focus.current = fn), [])
  const shownError = error || reported.error
  const shownHelp = help || reported.help
  const hasLabel = label != null && label !== false && label !== ''
  const ctx = useMemo(
    () => ({ name, rules, labelId, messageId, hasLabel, hasError: !!shownError, hasMessage: !!(shownError || shownHelp), report, focusWith }),
    [name, rules, labelId, messageId, hasLabel, shownError, shownHelp, report, focusWith],
  )

  return (
    <div className={cx('lg-listrow lg-formfield', layout === 'stacked' && 'is-stacked', !!shownError && 'is-invalid', hasLabel && 'has-label', className)} role="listitem">
      <div className="lg-formfield__main">
        {hasLabel && (
          <span id={labelId} className="lg-formfield__label" onClick={() => focus.current?.()}>
            {label}
          </span>
        )}
        <div className="lg-formfield__control">
          <FormRowContext value={ctx}>{children}</FormRowContext>
        </div>
      </div>
      {shownError ? (
        <p id={messageId} className="lg-formfield__message is-error" role="alert">
          {shownError}
        </p>
      ) : shownHelp ? (
        <p id={messageId} className="lg-formfield__message">
          {shownHelp}
        </p>
      ) : null}
    </div>
  )
}
