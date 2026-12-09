<script setup lang="ts">
import { onBeforeUnmount, ref } from 'vue'
import type { FormRule } from '@bitoflab/liquid-glass-core'
import { useFormField } from '../composables/form'
import { IconMinus, IconPlus } from '../icons'

/** A − / + pair, as the iOS Stepper. Holding a button repeats. */
const props = withDefaults(
  defineProps<{
    min?: number
    max?: number
    step?: number
    disabled?: boolean
    /** Accessible name of the group, such as "Copies". */
    label?: string
    /** The key of the value in a GlassForm. */
    name?: string
    /** The rules that a GlassForm checks. */
    rules?: FormRule[]
  }>(),
  { min: -Infinity, max: Infinity, step: 1, disabled: false },
)
const model = defineModel<number>({ default: 0 })
const el = ref<HTMLElement | null>(null)
const field = useFormField({
  name: () => props.name,
  rules: () => props.rules,
  value: () => model.value,
  el: () => el.value,
  focus: () => el.value?.querySelector<HTMLElement>('button:not(:disabled)')?.focus({ preventScroll: true }),
})
// The group loses the focus when it leaves both buttons.
function focusout(e: FocusEvent) {
  if (!el.value?.contains(e.relatedTarget as Node | null)) field.blur()
}

function change(d: number) {
  const v = Math.round((model.value + d * props.step) * 1e6) / 1e6
  model.value = Math.min(props.max, Math.max(props.min, v))
}

let delay = 0
let repeat = 0
function stop() {
  clearTimeout(delay)
  clearInterval(repeat)
}
function start(e: PointerEvent, d: number) {
  if (e.button !== 0) return
  stop()
  change(d)
  delay = window.setTimeout(() => (repeat = window.setInterval(() => change(d), 90)), 420)
}
// A pointer press already stepped on pointerdown. Keyboard, screen readers
// and scripts send only a click, with detail 0.
function click(e: MouseEvent, d: number) {
  if (e.detail === 0) change(d)
}
onBeforeUnmount(stop)
</script>

<template>
  <div ref="el" class="lg-stepper" :class="{ 'is-disabled': disabled }" role="group" :aria-label="label" v-bind="field.aria.value" @focusout="focusout">
    <button
      type="button"
      class="lg-stepper__button"
      aria-label="Decrease"
      :disabled="disabled || model <= min"
      @pointerdown="start($event, -1)"
      @pointerup="stop"
      @pointerleave="stop"
      @pointercancel="stop"
      @click="click($event, -1)"
    >
      <IconMinus />
    </button>
    <span class="lg-stepper__divider" aria-hidden="true" />
    <button
      type="button"
      class="lg-stepper__button"
      aria-label="Increase"
      :disabled="disabled || model >= max"
      @pointerdown="start($event, 1)"
      @pointerup="stop"
      @pointerleave="stop"
      @pointercancel="stop"
      @click="click($event, 1)"
    >
      <IconPlus />
    </button>
  </div>
</template>
