<script setup lang="ts">
import { computed, ref, useSlots } from 'vue'
import type { FormRule } from '@bitoflab/liquid-glass-core'
import { useGlass } from '../composables/useGlass'
import { useFormField } from '../composables/form'
import { IconClear } from '../icons'

defineOptions({ inheritAttrs: false })
const props = withDefaults(
  defineProps<{
    placeholder?: string
    type?: 'text' | 'email' | 'password' | 'url' | 'tel' | 'number'
    /** Accessible name. Defaults to the placeholder. */
    label?: string
    name?: string
    autocomplete?: string
    /** Show a clear button while the field has text. */
    clearable?: boolean
    disabled?: boolean
    /** An error text under the field. The field gets a red ring and `aria-invalid`. */
    error?: string
    /** A help text under the field. An error replaces it. */
    help?: string
    /** The rules that a GlassForm checks. Give the field a `name` too. */
    rules?: FormRule[]
  }>(),
  { type: 'text', clearable: true, disabled: false },
)
const model = defineModel<string>({ default: '' })
const emit = defineEmits<{ submit: [value: string] }>()
const slots = useSlots()

const el = ref<HTMLElement | null>(null)
const input = ref<HTMLInputElement | null>(null)
const focused = ref(false)
const field = useFormField({
  name: () => props.name,
  rules: () => props.rules,
  value: () => model.value,
  error: () => props.error,
  help: () => props.help,
  el: () => el.value,
  focus: () => input.value?.focus({ preventScroll: true }),
})
// In a GlassFormField the field is plain text in the row, without its own glass.
const glassEl = computed(() => (field.inRow ? null : el.value))
useGlass(glassEl, { material: 'regular' })
const message = computed(() => (field.inRow ? '' : field.error.value || field.help.value))

function clear() {
  model.value = ''
  input.value?.focus()
}
// Enter submits. Skip Enter that ends an IME composition.
function key(e: KeyboardEvent) {
  if (e.key === 'Enter' && !e.isComposing) emit('submit', model.value)
}
function blur() {
  focused.value = false
  field.blur()
}
defineExpose({ focus: () => input.value?.focus() })
</script>

<template>
  <div
    ref="el"
    v-bind="$attrs"
    class="lg-field"
    :class="{
      'lg-glass': !field.inRow,
      'lg-field--plain': field.inRow,
      'is-focused': focused,
      'is-disabled': disabled,
      'is-invalid': !!field.error.value,
      'has-icon': !!slots.icon,
    }"
  >
    <span v-if="slots.icon" class="lg-field__icon"><slot name="icon" /></span>
    <input
      ref="input"
      v-model="model"
      class="lg-field__input"
      :type="type"
      :name="name"
      :autocomplete="autocomplete"
      :placeholder="placeholder"
      :aria-label="label ?? placeholder"
      v-bind="field.aria.value"
      :disabled="disabled"
      @focus="focused = true"
      @blur="blur"
      @keydown="key"
    />
    <button v-if="clearable && model && !disabled" type="button" class="lg-field__clear" aria-label="Clear" tabindex="-1" @click="clear"><IconClear /></button>
  </div>
  <p v-if="message" :id="field.messageId" class="lg-field__message" :class="{ 'is-error': !!field.error.value }" :role="field.error.value ? 'alert' : undefined">{{ message }}</p>
</template>
