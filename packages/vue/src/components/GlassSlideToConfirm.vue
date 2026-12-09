<script setup lang="ts">
import { computed, onBeforeUnmount, ref, useSlots } from 'vue'
import { capture } from '@bitoflab/liquid-glass-core'
import { useGlass } from '../composables/useGlass'
import { IconArrowRight } from '../icons'

const props = withDefaults(
  defineProps<{
    /** The text in the track. It is also the accessible name. */
    label?: string
    /** Knob colour. Any CSS colour. */
    tint?: string
    disabled?: boolean
    /**
     * A colour that covers the page under the slider, such as the scrim of a
     * dimmed screen. The glass then shows the dimmed page. A getter is read
     * on each frame, so a fading scrim fades the dimming too.
     */
    dim?: string | null | (() => string | null)
  }>(),
  { label: 'slide to confirm', tint: '#0a84ff', disabled: false },
)
const emit = defineEmits<{ confirm: [] }>()
const slots = useSlots()

// Knob size and gap to the track edge, in px. Keep in step with the CSS.
const KNOB = 56
const PAD = 4

const root = ref<HTMLElement | null>(null)
const knob = ref<HTMLElement | null>(null)
useGlass(root, () => ({ material: 'regular', dim: typeof props.dim === 'function' ? props.dim() : props.dim }))
// While held, the knob turns into a clear glass lens over the track. It sees the dim of the track.
useGlass(knob, { material: 'clear', magnify: 1.12, refraction: 10, bezel: 10 })

const x = ref(0)
const max = ref(1)
const active = ref(false)
const done = ref(false)
let startX = 0
let timer: ReturnType<typeof setTimeout> | undefined

const progress = computed(() => Math.min(1, x.value / max.value))

function measure() {
  max.value = Math.max(1, (root.value?.clientWidth ?? 0) - KNOB - PAD * 2)
}
function finish() {
  x.value = max.value
  done.value = true
  emit('confirm')
  // Hold at the end for a moment, then go back.
  timer = setTimeout(() => {
    done.value = false
    x.value = 0
  }, 700)
}
function down(e: PointerEvent) {
  if (props.disabled || done.value || e.button !== 0) return
  capture(e)
  measure()
  active.value = true
  startX = e.clientX - x.value
}
function move(e: PointerEvent) {
  if (active.value) x.value = Math.max(0, Math.min(max.value, e.clientX - startX))
}
function up() {
  if (!active.value) return
  active.value = false
  if (x.value >= max.value - 2) finish()
  else x.value = 0
}
function cancel() {
  active.value = false
  x.value = 0
}
// Keyboard (Space / Enter) arrives as a click with detail 0: confirm at once.
function click(e: MouseEvent) {
  if (e.detail !== 0 || props.disabled || done.value) return
  measure()
  finish()
}
onBeforeUnmount(() => clearTimeout(timer))
</script>

<template>
  <div
    ref="root"
    class="lg-glass lg-slide"
    :class="{ 'is-active': active, 'is-done': done, 'is-disabled': disabled }"
    :style="{ '--lg-tint': tint, '--lg-p': progress }"
  >
    <span class="lg-slide__label" aria-hidden="true">{{ label }}</span>
    <button
      ref="knob"
      type="button"
      class="lg-slide__knob lg-lens"
      :style="{ transform: `translateX(${x}px)` }"
      :aria-label="label"
      :disabled="disabled"
      @pointerdown="down"
      @pointermove="move"
      @pointerup="up"
      @pointercancel="cancel"
      @click="click"
    >
      <span class="lg-lens__cover" />
      <span class="lg-slide__icon"><slot name="icon"><IconArrowRight /></slot></span>
    </button>
  </div>
</template>
