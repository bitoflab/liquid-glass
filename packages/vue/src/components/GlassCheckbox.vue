<script setup lang="ts">
import { ref, useSlots } from 'vue'
import { useGlass } from '../composables/useGlass'
import { usePress } from '../composables/usePress'
import { IconCheck, IconMinus } from '../icons'
import type { FormRule } from '@bitoflab/liquid-glass-core'
import { useFormField } from '../composables/form'

const props = withDefaults(
  defineProps<{
    /** Shows a dash: some, not all, of a set is checked. A click checks it. */
    indeterminate?: boolean
    /** Fill when checked. Any CSS colour. */
    tint?: string
    /** Accessible name. The default slot is the visible label. */
    label?: string
    disabled?: boolean
    /** The key of the value in a GlassForm. */
    name?: string
    /** The rules that a GlassForm checks. */
    rules?: FormRule[]
  }>(),
  { indeterminate: false, tint: '#0a84ff', disabled: false },
)
const model = defineModel<boolean>({ default: false })
const slots = useSlots()

const box = ref<HTMLElement | null>(null)
const el = ref<HTMLElement | null>(null)
const field = useFormField({
  name: () => props.name,
  rules: () => props.rules,
  value: () => model.value,
  el: () => el.value,
  focus: () => el.value?.focus({ preventScroll: true }),
})
// Clear glass when off; glass filled with the tint when on.
useGlass(box, () => (model.value || props.indeterminate ? { material: 'tinted', tint: props.tint } : { material: 'regular' }))
const { pressed, on } = usePress()

function toggle() {
  if (!props.disabled) model.value = props.indeterminate ? true : !model.value
}
</script>

<template>
  <button
    ref="el"
    type="button"
    role="checkbox"
    class="lg-checkbox"
    :class="{ 'is-on': model && !indeterminate, 'is-mixed': indeterminate, 'is-pressed': pressed && !disabled }"
    :style="{ '--lg-tint': tint }"
    :aria-checked="indeterminate ? 'mixed' : model"
    :aria-label="label"
    :name="name"
    v-bind="field.aria.value"
    :disabled="disabled"
    v-on="on"
    @blur="field.blur"
    @click="toggle"
  >
    <span ref="box" class="lg-glass lg-checkbox__box">
      <IconMinus v-if="indeterminate" class="lg-checkbox__mark" />
      <IconCheck v-else class="lg-checkbox__mark lg-checkbox__check" />
    </span>
    <span v-if="slots.default" class="lg-checkbox__label"><slot /></span>
  </button>
</template>
