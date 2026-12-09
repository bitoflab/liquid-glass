<script setup lang="ts">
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
import { computed, provide, ref, useId } from 'vue'
import type { FormRule } from '@bitoflab/liquid-glass-core'
import { FORM_ROW_KEY } from '../composables/form'

const props = withDefaults(
  defineProps<{
    /** The visible label. It is also the accessible name of the control. */
    label?: string
    /** The key of the value in the form. */
    name?: string
    rules?: FormRule[]
    /** A help text under the row. A message of a failed rule replaces it. */
    help?: string
    /** An error text from your own check. It shows in place of the message of the form. */
    error?: string
    /** `inline`: label and control in one line. `stacked`: the label over the control. */
    layout?: 'inline' | 'stacked'
  }>(),
  { layout: 'inline' },
)
const slots = defineSlots<{ default?: () => unknown; label?: () => unknown }>()

const id = useId()
const labelId = `${id}-label`
const messageId = `${id}-message`
const reported = ref({ error: '', help: '' })
const error = computed(() => props.error || reported.value.error)
const help = computed(() => props.help || reported.value.help)
let focus: (() => void) | null = null

provide(FORM_ROW_KEY, {
  name: () => props.name,
  rules: () => props.rules,
  labelId,
  messageId,
  hasLabel: () => !!(props.label || slots.label),
  hasError: () => !!error.value,
  hasMessage: () => !!(error.value || help.value),
  report: (state) => {
    if (state.error !== reported.value.error || state.help !== reported.value.help) reported.value = state
  },
  focusWith: (fn) => (focus = fn),
})
</script>

<template>
  <div class="lg-listrow lg-formfield" :class="{ 'is-stacked': layout === 'stacked', 'is-invalid': !!error, 'has-label': !!(label || $slots.label) }" role="listitem">
    <div class="lg-formfield__main">
      <span v-if="label || $slots.label" :id="labelId" class="lg-formfield__label" @click="focus?.()"><slot name="label">{{ label }}</slot></span>
      <div class="lg-formfield__control"><slot /></div>
    </div>
    <p v-if="error" :id="messageId" class="lg-formfield__message is-error" role="alert">{{ error }}</p>
    <p v-else-if="help" :id="messageId" class="lg-formfield__message">{{ help }}</p>
  </div>
</template>
