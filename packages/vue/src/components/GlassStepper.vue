<script setup lang="ts">
import { onBeforeUnmount } from 'vue'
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
  }>(),
  { min: -Infinity, max: Infinity, step: 1, disabled: false },
)
const model = defineModel<number>({ default: 0 })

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
  <div class="lg-stepper" :class="{ 'is-disabled': disabled }" role="group" :aria-label="label">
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
