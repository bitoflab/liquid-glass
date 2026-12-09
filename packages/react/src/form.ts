import { createContext, useContext, useEffect, useId, useRef, useState } from 'react'
import type { FormController, FormFieldHandle, FormRule } from '@bitoflab/liquid-glass-core'

/** Set by GlassForm: the fields in it join the form. */
export interface FormContextValue {
  form: FormController
  /** False: the fields do not show the messages of failed rules. */
  showError: boolean
}
export const FormContext = createContext<FormContextValue | null>(null)

/** Set by GlassFormField: the control in the row takes its name, rules and label, and the row shows the message. */
export interface FormRowContextValue {
  name?: string
  rules?: FormRule[]
  labelId: string
  messageId: string
  hasLabel: boolean
  hasError: boolean
  /** True while the row shows a message (an error or a help text). */
  hasMessage: boolean
  /** The control gives its error and help text to the row. */
  report(state: { error: string; help: string }): void
  /** The control gives the function that focuses it, for a click on the label. */
  focusWith(fn: (() => void) | null): void
}
export const FormRowContext = createContext<FormRowContextValue | null>(null)

export interface FormFieldOptions {
  name?: string
  rules?: FormRule[]
  value: unknown
  /** The `error` prop: it shows in place of the message of the form. */
  error?: string
  help?: string
  el: () => HTMLElement | null | undefined
  focus: () => void
}

export interface FormField {
  /** The message to show: the `error` prop, or the message of a failed rule. */
  error: string
  help: string
  /** True inside a GlassFormField: the row shows the message, not the control. */
  inRow: boolean
  /** The id of the message element of the control (outside a row). */
  messageId: string
  /** `aria-invalid`, `aria-describedby` and `aria-labelledby` for the focusable element. */
  aria: { 'aria-invalid'?: 'true'; 'aria-describedby'?: string; 'aria-labelledby'?: string }
  /** Call on blur: checks the field when the form checks on blur. */
  blur(): void
}

/**
 * Makes a control a form field. In a GlassForm with a `name` (its own or the
 * row's), it joins the form, which checks its rules. A change of the value
 * hides the message and checks the field again when the form checks on change.
 * Wrap the children of the control in `<FormRowContext value={null}>` when they can be fields.
 */
export function useFormField(o: FormFieldOptions): FormField {
  const ctx = useContext(FormContext)
  const row = useContext(FormRowContext)
  const [own, setOwn] = useState('')
  const id = useId()
  const name = o.name ?? row?.name
  const latest = useRef(o)
  latest.current = o
  const rules = useRef<FormRule[] | undefined>(undefined)
  rules.current = o.rules ?? row?.rules
  const handle = useRef<FormFieldHandle | null>(null)
  const form = ctx?.form

  useEffect(() => {
    setOwn('')
    if (!form || !name) return
    const h = form.register({
      name,
      rules: () => rules.current,
      value: () => latest.current.value,
      el: () => latest.current.el() ?? null,
      focus: () => latest.current.focus(),
      show: setOwn,
    })
    handle.current = h
    return () => {
      h.remove()
      if (handle.current === h) handle.current = null
    }
  }, [form, name])

  // A change of the value, after the first render.
  const first = useRef(true)
  useEffect(() => {
    if (first.current) {
      first.current = false
      return
    }
    void handle.current?.check('change')
  }, [o.value])

  const error = o.error || (ctx && !ctx.showError ? '' : own)
  const help = o.help ?? ''
  const report = row?.report
  useEffect(() => {
    report?.({ error, help })
  }, [report, error, help])
  useEffect(() => {
    if (!report) return
    return () => report({ error: '', help: '' })
  }, [report])
  const focusWith = row?.focusWith
  useEffect(() => {
    if (!focusWith) return
    focusWith(() => latest.current.focus())
    return () => focusWith(null)
  }, [focusWith])

  const messageId = `${id}-message`
  const described = row ? row.hasMessage : !!(error || help)
  const aria: FormField['aria'] = {}
  if (error || row?.hasError) aria['aria-invalid'] = 'true'
  if (described) aria['aria-describedby'] = row ? row.messageId : messageId
  if (row?.hasLabel) aria['aria-labelledby'] = row.labelId
  return { error, help, inRow: !!row, messageId, aria, blur: () => void handle.current?.check('blur') }
}
