<script setup lang="ts">
import { computed, onBeforeUnmount, ref } from 'vue'
import { DIAL_SPACING, bump, dialCrossed, dialDrag, dialValueKey, dialText, snapValue } from '@bitoflab/liquid-glass-core'
import { useGlass } from '../composables/useGlass'

/**
 * The adjust dial of Photos: a ruler of ticks that moves under a fixed centre
 * mark, on glass. A drag or a flick moves the value, and the value snaps to
 * the steps. A long tick comes each `major` steps. The mark bumps when the
 * value reaches zero or a labelled tick.
 */
const props = withDefaults(
  defineProps<{
    min?: number
    max?: number
    /** The value between two ticks. */
    step?: number
    /** A long tick each `major` steps, from `min`. */
    major?: number
    /** Text for a value: the value over the ruler, and the text for assistive technology. */
    format?: (value: number) => string
    /** The text over the value, and the accessible name. */
    label?: string
    /** Text under the long ticks. `true` uses `format`. */
    marks?: boolean | ((value: number) => string)
    /** The colour of the centre mark. Any CSS colour. */
    tint?: string
    disabled?: boolean
  }>(),
  { min: -100, max: 100, step: 1, major: 10, marks: false, disabled: false },
)
const model = defineModel<number>({ default: 0 })

const root = ref<HTMLElement | null>(null)
const valueEl = ref<HTMLElement | null>(null)
const markerEl = ref<HTMLElement | null>(null)
useGlass(root, { material: 'regular' })

const step = computed(() => (props.step > 0 ? props.step : (props.max - props.min) / 100 || 1))
const value = computed(() => snapValue(model.value, props.min, props.max, step.value))
const text = (v: number) => (props.format ? props.format(v) : dialText(v, step.value))
/** The px from `min` to `v` on the ruler. */
const at = (v: number) => ((v - props.min) / step.value) * DIAL_SPACING
/** The value where the bright ticks start: zero, or `min` when zero is out of the range. */
const origin = computed(() => (props.min <= 0 && props.max >= 0 ? 0 : props.min))

/** The value under the mark while a drag or a flick moves it. */
const pos = ref<number | null>(null)
const shown = computed(() => pos.value ?? value.value)
const marks = computed(() => {
  if (!props.marks) return []
  const write = typeof props.marks === 'function' ? props.marks : text
  const size = step.value * Math.max(1, props.major)
  const out: { v: number; text: string }[] = []
  for (let k = 0; props.min + k * size <= props.max + 1e-9 && k < 500; k++) {
    const v = +(props.min + k * size).toFixed(10)
    out.push({ v, text: write(v) })
  }
  return out
})
const rulerStyle = computed(() => {
  const lo = Math.min(origin.value, shown.value)
  const hi = Math.max(origin.value, shown.value)
  return {
    width: `${at(props.max) + 1}px`,
    transform: `translateX(${-at(shown.value)}px)`,
    '--lg-dial-gap': `${DIAL_SPACING}px`,
    '--lg-dial-major': `${DIAL_SPACING * Math.max(1, props.major)}px`,
    '--lg-dial-a': `${at(lo)}px`,
    '--lg-dial-b': `${at(hi)}px`,
  }
})

function set(v: number) {
  const next = snapValue(v, props.min, props.max, step.value)
  if (next === value.value) return
  if (dialCrossed(value.value, next, props.min, step.value, props.major, !!props.marks)) {
    bump(valueEl.value)
    bump(markerEl.value, 1.4)
  }
  model.value = next
}

let from = 0
const drag = dialDrag({
  momentum: true,
  move(dx) {
    const p = Math.min(props.max, Math.max(props.min, from - (dx / DIAL_SPACING) * step.value))
    pos.value = p
    set(p)
    // The flick stops at an end of the ruler.
    if (p === props.min || p === props.max) drag.stop()
  },
  end() {
    pos.value = null
  },
})
function down(e: PointerEvent) {
  if (props.disabled) return
  if (!drag.active()) from = value.value
  drag.down(e)
}
function key(e: KeyboardEvent) {
  if (props.disabled) return
  const v = dialValueKey(e.key, value.value, props.min, props.max, step.value, props.major)
  if (v === null) return
  e.preventDefault()
  drag.stop()
  set(v)
}
onBeforeUnmount(() => drag.stop())
</script>

<template>
  <div
    ref="root"
    class="lg-dial lg-glass"
    :class="{ 'is-disabled': disabled, 'is-dragging': pos !== null, 'has-marks': marks.length > 0 }"
    role="slider"
    :tabindex="disabled ? -1 : 0"
    :aria-label="label"
    aria-orientation="horizontal"
    :aria-valuemin="min"
    :aria-valuemax="max"
    :aria-valuenow="value"
    :aria-valuetext="text(value)"
    :aria-disabled="disabled || undefined"
    :style="{ '--lg-tint': tint }"
    @pointerdown="down"
    @pointermove="drag.move"
    @pointerup="drag.up"
    @pointercancel="drag.cancel"
    @keydown="key"
  >
    <span class="lg-dial__head" aria-hidden="true">
      <span v-if="label" class="lg-dial__label">{{ label }}</span>
      <!-- A span: text set straight on the glass element would remove the glass canvas. -->
      <span ref="valueEl" class="lg-dial__value" :class="{ 'is-changed': value !== origin }">{{ text(value) }}</span>
    </span>
    <span class="lg-dial__window" aria-hidden="true">
      <span class="lg-dial__ruler" :style="rulerStyle">
        <span class="lg-dial__ticks" />
        <span class="lg-dial__fill" />
        <span v-for="m in marks" :key="m.v" class="lg-dial__mark" :style="{ left: `${at(m.v)}px` }">{{ m.text }}</span>
      </span>
      <span ref="markerEl" class="lg-dial__marker" />
    </span>
  </div>
</template>
