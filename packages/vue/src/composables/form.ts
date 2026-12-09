import { computed, inject, onBeforeUnmount, provide, ref, useId, watch, watchEffect, type ComputedRef, type InjectionKey, type Ref } from 'vue'
import type { FormController, FormFieldHandle, FormRule } from '@bitoflab/liquid-glass-core'

/** Set by GlassForm: the fields in it join the form. */
export interface FormContext {
  form: FormController
  /** False: the fields do not show the messages of failed rules. */
  showError: Ref<boolean>
}
export const FORM_KEY: InjectionKey<FormContext> = Symbol('glass-form')

/** Set by GlassFormField: the control in the row takes its name, rules and label, and the row shows the message. */
export interface FormRowContext {
  name: () => string | undefined
  rules: () => FormRule[] | undefined
  labelId: string
  messageId: string
  hasLabel: () => boolean
  /** True while the row shows an error. */
  hasError: () => boolean
  /** True while the row shows a message (an error or a help text). */
  hasMessage: () => boolean
  /** The control gives its error and help text to the row. */
  report(state: { error: string; help: string }): void
  /** The control gives the function that focuses it, for a click on the label. */
  focusWith(fn: (() => void) | null): void
}
export const FORM_ROW_KEY: InjectionKey<FormRowContext | null> = Symbol('glass-form-row')

export interface FormFieldOptions {
  name: () => string | undefined
  rules: () => FormRule[] | undefined
  value: () => unknown
  /** The `error` prop: it shows in place of the message of the form. */
  error?: () => string | undefined
  help?: () => string | undefined
  el: () => HTMLElement | null | undefined
  focus: () => void
}

export interface FormField {
  /** The message to show: the `error` prop, or the message of a failed rule. */
  error: ComputedRef<string>
  help: ComputedRef<string>
  /** True inside a GlassFormField: the row shows the message, not the control. */
  inRow: boolean
  /** The id of the message element of the control (outside a row). */
  messageId: string
  /** `aria-invalid`, `aria-describedby` and `aria-labelledby` for the focusable element. */
  aria: ComputedRef<Record<string, string>>
  /** Call on blur: checks the field when the form checks on blur. */
  blur(): void
}

/**
 * Makes a control a form field. In a GlassForm with a `name` (its own or the
 * row's), it joins the form, which checks its rules. A change of the value
 * hides the message and checks the field again when the form checks on change.
 */
export function useFormField(o: FormFieldOptions): FormField {
  const ctx = inject(FORM_KEY, null)
  const row = inject(FORM_ROW_KEY, null)
  // Controls inside this control (a menu, a button) are not fields of the row.
  provide(FORM_ROW_KEY, null)
  const own = ref('')
  const id = useId()
  const name = () => o.name() ?? row?.name()
  const rules = () => o.rules() ?? row?.rules()
  const error = computed(() => o.error?.() || (ctx && !ctx.showError.value ? '' : own.value))
  const help = computed(() => o.help?.() ?? '')
  const messageId = `${id}-message`

  let handle: FormFieldHandle | null = null
  watch(
    () => [name(), !!ctx] as const,
    ([n]) => {
      handle?.remove()
      handle = null
      own.value = ''
      if (!ctx || !n) return
      handle = ctx.form.register({
        name: n,
        rules,
        value: o.value,
        el: () => o.el() ?? null,
        focus: o.focus,
        show: (m) => (own.value = m),
      })
    },
    { immediate: true },
  )
  watch(o.value, () => void handle?.check('change'), { deep: true })
  onBeforeUnmount(() => {
    handle?.remove()
    handle = null
  })

  if (row) {
    watchEffect(() => row.report({ error: error.value, help: help.value }))
    row.focusWith(o.focus)
    onBeforeUnmount(() => {
      row.report({ error: '', help: '' })
      row.focusWith(null)
    })
  }

  const aria = computed(() => {
    // Only the attributes that are set: an undefined value would remove the control's own attribute.
    const out: Record<string, string> = {}
    if (error.value || row?.hasError()) out['aria-invalid'] = 'true'
    if (row ? row.hasMessage() : error.value || help.value) out['aria-describedby'] = row ? row.messageId : messageId
    if (row?.hasLabel()) out['aria-labelledby'] = row.labelId
    return out
  })
  return { error, help, inRow: !!row, messageId, aria, blur: () => void handle?.check('blur') }
}
