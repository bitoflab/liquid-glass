import { useImperativeHandle, useMemo, useRef, type FormEvent, type HTMLAttributes, type KeyboardEvent, type Ref } from 'react'
import { FORM_LABELS, createForm, focusField, type FormError, type FormFieldStatus, type FormLabels, type FormTrigger } from '@bitoflab/liquid-glass-core'
import { FormContext } from '../form'
import { chain } from '../hooks'
import { cx } from '../util'

export interface GlassFormHandle {
  /** Checks the fields with these names, or all fields. Resolves when they pass; rejects with the errors. */
  validate(names?: string | string[]): Promise<void>
  /** Checks all fields, then calls `onSubmit` or `onFailed`. */
  submit(): Promise<void>
  /** Hides the messages of these fields, or of all fields. */
  resetValidation(names?: string | string[]): void
  /** Scrolls the field into view. */
  scrollToField(name: string, block?: ScrollLogicalPosition): void
  getValues(): Record<string, unknown>
  getValidationStatus(): Record<string, FormFieldStatus>
}

export interface GlassFormProps extends Omit<HTMLAttributes<HTMLFormElement>, 'onSubmit'> {
  /** The events that check a field. A rule with its own `trigger` uses that. A submit checks all rules. */
  validateTrigger?: FormTrigger | FormTrigger[]
  /** Stops at the first field that fails. */
  validateFirst?: boolean
  /** After a failed submit, scrolls to the first field that failed and focuses it. */
  scrollToError?: boolean
  /** Shows the messages of failed rules under the fields. */
  showError?: boolean
  /** Enter in a text field submits the form. */
  submitOnEnter?: boolean
  /** Turns off all controls in the form. */
  disabled?: boolean
  /** Paints the grouped background (light grey, or black in dark mode). */
  background?: boolean
  labels?: Partial<FormLabels>
  /** All fields passed. */
  onSubmit?: (values: Record<string, unknown>) => void
  /** A field failed. `errors` are in the order of the page. */
  onFailed?: (info: { values: Record<string, unknown>; errors: FormError[] }) => void
  ref?: Ref<GlassFormHandle>
}

/**
 * A form as an iOS inset grouped list (a SwiftUI Form). Put GlassListSection
 * elements with GlassFormField rows in it. Each field with a `name` joins the
 * form, and the form checks its `rules`.
 *
 * A submit checks all fields. When all pass, `onSubmit` gets the values.
 * Otherwise `onFailed` gets the errors, and the page scrolls to the first
 * field that failed and focuses it.
 */
export function GlassForm({
  validateTrigger = 'blur',
  validateFirst = false,
  scrollToError = true,
  showError = true,
  submitOnEnter = true,
  disabled = false,
  background = true,
  labels,
  onSubmit,
  onFailed,
  className,
  children,
  ref,
  ...rest
}: GlassFormProps) {
  const latest = useRef({ validateTrigger, validateFirst, labels })
  latest.current = { validateTrigger, validateFirst, labels }
  const form = useMemo(
    () =>
      createForm({
        triggers: () => {
          const t = latest.current.validateTrigger
          return Array.isArray(t) ? t : [t]
        },
        validateFirst: () => latest.current.validateFirst,
        labels: () => ({ ...FORM_LABELS, ...latest.current.labels }),
      }),
    [],
  )
  const ctx = useMemo(() => ({ form, showError }), [form, showError])

  async function submit() {
    if (disabled) return
    const errors = await form.validate()
    const values = form.values()
    if (!errors.length) return onSubmit?.(values)
    onFailed?.({ values, errors })
    if (scrollToError) focusField(form.field(errors[0].name))
  }
  useImperativeHandle(ref, () => ({
    async validate(names) {
      const errors = await form.validate(names)
      if (errors.length) throw errors
    },
    submit,
    resetValidation: (names) => form.reset(names),
    scrollToField: (name, block) => form.scrollTo(name, block),
    getValues: () => form.values(),
    getValidationStatus: () => form.status(),
  }))

  // Enter in a one-line field submits, or does nothing with `submitOnEnter` off.
  function key(e: KeyboardEvent<HTMLFormElement>) {
    if (e.key !== 'Enter' || e.nativeEvent.isComposing || !(e.target instanceof HTMLInputElement)) return
    e.preventDefault()
    if (submitOnEnter) void submit()
  }

  return (
    <form
      {...rest}
      className={cx('lg-list lg-form', !background && 'lg-list--bare', disabled && 'is-disabled', className)}
      noValidate
      onSubmit={(e: FormEvent<HTMLFormElement>) => {
        e.preventDefault()
        void submit()
      }}
      onKeyDown={chain(rest.onKeyDown, key)}
    >
      <fieldset className="lg-form__fieldset" disabled={disabled}>
        <FormContext value={ctx}>{children}</FormContext>
      </fieldset>
    </form>
  )
}
