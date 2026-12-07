<script setup lang="ts">
import { ref, useSlots } from 'vue'
import { useGlass } from '../composables/useGlass'
import { IconClear } from '../icons'

withDefaults(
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
  }>(),
  { type: 'text', clearable: true, disabled: false },
)
const model = defineModel<string>({ default: '' })
const emit = defineEmits<{ submit: [value: string] }>()
const slots = useSlots()

const el = ref<HTMLElement | null>(null)
const input = ref<HTMLInputElement | null>(null)
useGlass(el, { material: 'regular' })
const focused = ref(false)

function clear() {
  model.value = ''
  input.value?.focus()
}
// Enter submits. Skip Enter that ends an IME composition.
function key(e: KeyboardEvent) {
  if (e.key === 'Enter' && !e.isComposing) emit('submit', model.value)
}
defineExpose({ focus: () => input.value?.focus() })
</script>

<template>
  <div ref="el" class="lg-glass lg-field" :class="{ 'is-focused': focused, 'is-disabled': disabled, 'has-icon': !!slots.icon }">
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
      :disabled="disabled"
      @focus="focused = true"
      @blur="focused = false"
      @keydown="key"
    />
    <button v-if="clearable && model && !disabled" type="button" class="lg-field__clear" aria-label="Clear" tabindex="-1" @click="clear"><IconClear /></button>
  </div>
</template>
