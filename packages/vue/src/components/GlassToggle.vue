<script setup lang="ts">
import { computed, ref } from 'vue'
import { useGlass } from '../composables/useGlass'
import { capture, type FormRule } from '@bitoflab/liquid-glass-core'
import { useFormField } from '../composables/form'

const props = withDefaults(
  defineProps<{
    disabled?: boolean
    label?: string
    /** The key of the value in a GlassForm. */
    name?: string
    /** The rules that a GlassForm checks. */
    rules?: FormRule[]
  }>(),
  { disabled: false },
)
const model = defineModel<boolean>({ default: false })

const TRACK = 64
const THUMB = 38
const INSET = 2
const thumb = ref<HTMLElement | null>(null)
const el = ref<HTMLElement | null>(null)
const field = useFormField({
  name: () => props.name,
  rules: () => props.rules,
  value: () => model.value,
  el: () => el.value,
  focus: () => el.value?.focus({ preventScroll: true }),
})
// While held, the knob turns into a glass lens over the track.
useGlass(thumb, { material: 'clear', magnify: 1.15, refraction: 9, bezel: 9 })

const active = ref(false)
const dragX = ref<number | null>(null)
let startX = 0
let moved = false

const x = computed(() => dragX.value ?? (model.value ? TRACK - THUMB - INSET : INSET))

function down(e: PointerEvent) {
  if (props.disabled || e.button !== 0) return
  capture(e)
  active.value = true
  startX = e.clientX
  moved = false
}
function move(e: PointerEvent) {
  if (!active.value) return
  const dx = e.clientX - startX
  if (Math.abs(dx) > 3) moved = true
  if (moved) {
    const base = model.value ? TRACK - THUMB - INSET : INSET
    dragX.value = Math.max(INSET, Math.min(TRACK - THUMB - INSET, base + dx))
  }
}
function up() {
  if (!active.value) return
  if (moved && dragX.value !== null) model.value = dragX.value > (TRACK - THUMB) / 2
  else model.value = !model.value
  active.value = false
  dragX.value = null
}
function cancel() {
  active.value = false
  dragX.value = null
}
// Keyboard (Space / Enter) arrives as a click with detail 0.
function click(e: MouseEvent) {
  if (e.detail === 0 && !props.disabled) model.value = !model.value
}
</script>

<template>
  <button
    ref="el"
    type="button"
    role="switch"
    class="lg-toggle"
    :class="{ 'is-on': model, 'is-active': active, 'is-dragging': dragX !== null }"
    :aria-checked="model"
    :aria-label="label"
    :name="name"
    v-bind="field.aria.value"
    :disabled="disabled"
    @blur="field.blur"
    @pointerdown="down"
    @pointermove="move"
    @pointerup="up"
    @pointercancel="cancel"
    @click="click"
  >
    <span class="lg-toggle__track" />
    <span ref="thumb" class="lg-toggle__thumb lg-lens" :style="{ transform: `translateX(${x}px) scale(${active ? 1.45 : 1})` }">
      <span class="lg-lens__cover" />
    </span>
  </button>
</template>
