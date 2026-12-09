<script setup lang="ts">
/**
 * A form as an iOS inset grouped list (a SwiftUI Form). Put GlassListSection
 * elements with GlassFormField rows in it. Each field with a `name` joins the
 * form, and the form checks its `rules`.
 *
 * A submit checks all fields. When all pass, `submit` fires with the values.
 * Otherwise `failed` fires, and the page scrolls to the first field that
 * failed and focuses it.
 */
import { computed, provide } from 'vue'
import { FORM_LABELS, createForm, focusField, type FormError, type FormFieldStatus, type FormLabels, type FormTrigger } from '@bitoflab/liquid-glass-core'
import { FORM_KEY } from '../composables/form'

const props = withDefaults(
  defineProps<{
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
  }>(),
  { validateTrigger: 'blur', validateFirst: false, scrollToError: true, showError: true, submitOnEnter: true, disabled: false, background: true },
)
const emit = defineEmits<{
  /** All fields passed. */
  submit: [values: Record<string, unknown>]
  /** A field failed. `errors` are in the order of the page. */
  failed: [info: { values: Record<string, unknown>; errors: FormError[] }]
}>()

const text = computed<FormLabels>(() => ({ ...FORM_LABELS, ...props.labels }))
const form = createForm({
  triggers: () => (Array.isArray(props.validateTrigger) ? props.validateTrigger : [props.validateTrigger]),
  validateFirst: () => props.validateFirst,
  labels: () => text.value,
})
provide(FORM_KEY, { form, showError: computed(() => props.showError) })

async function submit() {
  if (props.disabled) return
  const errors = await form.validate()
  const values = form.values()
  if (!errors.length) return emit('submit', values)
  emit('failed', { values, errors })
  if (props.scrollToError) focusField(form.field(errors[0].name))
}
// Enter in a one-line field submits, or does nothing with `submit-on-enter` off.
function key(e: KeyboardEvent) {
  const t = e.target as HTMLElement
  if (e.key !== 'Enter' || e.isComposing || !(t instanceof HTMLInputElement)) return
  e.preventDefault()
  if (props.submitOnEnter) void submit()
}

/** Checks the fields with these names, or all fields. Resolves when they pass; rejects with the errors. */
async function validate(names?: string | string[]): Promise<void> {
  const errors = await form.validate(names)
  if (errors.length) throw errors
}
defineExpose({
  validate,
  submit,
  /** Hides the messages of these fields, or of all fields. */
  resetValidation: (names?: string | string[]) => form.reset(names),
  /** Scrolls the field into view. */
  scrollToField: (name: string, block?: ScrollLogicalPosition) => form.scrollTo(name, block),
  getValues: (): Record<string, unknown> => form.values(),
  getValidationStatus: (): Record<string, FormFieldStatus> => form.status(),
})
</script>

<template>
  <form class="lg-list lg-form" :class="{ 'lg-list--bare': !background, 'is-disabled': disabled }" novalidate @submit.prevent="submit" @keydown="key">
    <fieldset class="lg-form__fieldset" :disabled="disabled">
      <slot />
    </fieldset>
  </form>
</template>
