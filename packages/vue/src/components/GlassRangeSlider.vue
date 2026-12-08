<script setup lang="ts">
import { computed, ref } from 'vue'
import { capture, sliderKey, snapValue } from '@bitoflab/liquid-glass-core'
import { useGlass } from '../composables/useGlass'

/**
 * A slider with two glass thumbs, for a range such as a price from–to. Each
 * thumb becomes a glass lens while it is held. A press on the track moves
 * the nearer thumb. The thumbs cannot pass each other; `gap` keeps a
 * smallest distance between them.
 */
const props = withDefaults(
  defineProps<{
    min?: number
    max?: number
    /** 0 means any value. */
    step?: number
    /** The smallest distance between the two values. */
    gap?: number
    disabled?: boolean
    /** The accessible name of the slider. */
    label?: string
    /** The accessible names of the two thumbs. */
    labels?: { lower?: string; upper?: string }
    /** Text for a value, for assistive technology, such as "$40". */
    format?: (value: number) => string
    tint?: string
  }>(),
  { min: 0, max: 1, step: 0, gap: 0, disabled: false },
)
/** The two values, lower first. Default: `min` and `max`. */
const model = defineModel<[number, number]>()

const root = ref<HTMLElement | null>(null)
const lowEl = ref<HTMLElement | null>(null)
const highEl = ref<HTMLElement | null>(null)
const lens = { material: 'clear', magnify: 1.15, refraction: 9, bezel: 9 } as const
useGlass(lowEl, lens)
useGlass(highEl, lens)

const range = computed(() => props.max - props.min || 1)
const frac = (v: number) => Math.min(1, Math.max(0, (v - props.min) / range.value))
const pair = computed(() => model.value ?? [props.min, props.max])
const low = computed(() => Math.min(pair.value[0], pair.value[1]))
const high = computed(() => Math.max(pair.value[0], pair.value[1]))
const active = ref<0 | 1 | null>(null)
const names = computed(() => ({ lower: props.labels?.lower ?? 'Minimum', upper: props.labels?.upper ?? 'Maximum' }))

/** Sets thumb `i` to `v`, kept on its side of the other thumb. */
function set(i: 0 | 1, v: number) {
  const s = snapValue(v, props.min, props.max, props.step)
  model.value = i === 0 ? [Math.min(s, high.value - props.gap), high.value] : [low.value, Math.max(s, low.value + props.gap)]
}
function valueAt(e: PointerEvent) {
  const r = root.value!.getBoundingClientRect()
  return props.min + ((e.clientX - r.left - 19) / (r.width - 38)) * range.value
}
function down(e: PointerEvent) {
  if (props.disabled || e.button !== 0) return
  // No mouse events after this: they would move the focus off the thumb.
  e.preventDefault()
  capture(e)
  const v = valueAt(e)
  // The nearer thumb; on a tie, the side of the press.
  const dl = Math.abs(v - low.value)
  const dh = Math.abs(v - high.value)
  active.value = dl < dh || (dl === dh && v < low.value) ? 0 : 1
  set(active.value, v)
  focusThumb(active.value)
}
function focusThumb(i: 0 | 1) {
  ;(i === 0 ? lowEl : highEl).value?.parentElement?.focus({ preventScroll: true })
}
function move(e: PointerEvent) {
  if (active.value === null) return
  const v = valueAt(e)
  // Thumbs that touch: a drag past the other thumb takes that thumb.
  if (high.value - low.value <= props.gap) {
    const next = active.value === 1 && v < low.value ? 0 : active.value === 0 && v > high.value ? 1 : active.value
    if (next !== active.value) {
      active.value = next
      focusThumb(next)
    }
  }
  set(active.value, v)
}
function key(i: 0 | 1, e: KeyboardEvent) {
  const v = sliderKey(e.key, i === 0 ? low.value : high.value, props.min, props.max, props.step)
  if (v === null) return
  e.preventDefault()
  set(i, v)
}
const text = (v: number) => (props.format ? props.format(v) : undefined)
</script>

<template>
  <div
    ref="root"
    class="lg-range"
    :class="{ 'is-disabled': disabled }"
    role="group"
    :aria-label="label"
    :style="{ '--lg-a': frac(low), '--lg-b': frac(high), '--lg-tint': tint }"
    @pointerdown="down"
    @pointermove="move"
    @pointerup="active = null"
    @pointercancel="active = null"
  >
    <span class="lg-range__track"><span class="lg-range__fill" /></span>
    <span
      class="lg-range__thumb lg-range__thumb--lower"
      :class="{ 'is-active': active === 0 }"
      role="slider"
      :tabindex="disabled ? -1 : 0"
      :aria-label="names.lower"
      :aria-valuemin="min"
      :aria-valuemax="high - gap"
      :aria-valuenow="low"
      :aria-valuetext="text(low)"
      :aria-disabled="disabled || undefined"
      @keydown="key(0, $event)"
    >
      <span ref="lowEl" class="lg-lens"><span class="lg-lens__cover" /></span>
    </span>
    <span
      class="lg-range__thumb lg-range__thumb--upper"
      :class="{ 'is-active': active === 1 }"
      role="slider"
      :tabindex="disabled ? -1 : 0"
      :aria-label="names.upper"
      :aria-valuemin="low + gap"
      :aria-valuemax="max"
      :aria-valuenow="high"
      :aria-valuetext="text(high)"
      :aria-disabled="disabled || undefined"
      @keydown="key(1, $event)"
    >
      <span ref="highEl" class="lg-lens"><span class="lg-lens__cover" /></span>
    </span>
  </div>
</template>
