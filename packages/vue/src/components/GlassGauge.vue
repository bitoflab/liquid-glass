<script setup lang="ts">
import { computed } from 'vue'

/**
 * The iOS Gauge: a value inside a range.
 * - `circular`: an open ring with a marker, the value in the middle and the
 *   label in the opening (accessoryCircular).
 * - `capacity`: a closed ring that fills up to the value (accessoryCircularCapacity).
 * - `linear`: the label above a bar that fills up to the value (linearCapacity).
 *
 * Slots: default for the label ("CPU"), `value` for the current value ("70").
 */
const props = withDefaults(
  defineProps<{
    value: number
    min?: number
    max?: number
    variant?: 'circular' | 'capacity' | 'linear'
    /** Colour of the ring or the fill. Any CSS colour. */
    tint?: string
    /** Accessible name, when the label slot holds no text. */
    label?: string
  }>(),
  { min: 0, max: 1, variant: 'circular' },
)

const fraction = computed(() => {
  const span = props.max - props.min
  return span > 0 ? Math.min(1, Math.max(0, (props.value - props.min) / span)) : 0
})

// The open ring runs clockwise from 7:30 to 4:30, through 12.
const R = 26
const C = 32
const START = 225
const SWEEP = 270
function at(deg: number) {
  const a = (deg * Math.PI) / 180
  return { x: C + R * Math.sin(a), y: C - R * Math.cos(a) }
}
const open = (() => {
  const a = at(START)
  const b = at(START + SWEEP)
  return `M${a.x.toFixed(2)} ${a.y.toFixed(2)} A${R} ${R} 0 1 1 ${b.x.toFixed(2)} ${b.y.toFixed(2)}`
})()
const marker = computed(() => at(START + SWEEP * fraction.value))
</script>

<template>
  <div
    class="lg-gauge"
    :class="`lg-gauge--${variant}`"
    role="meter"
    :aria-label="label"
    :aria-valuemin="min"
    :aria-valuemax="max"
    :aria-valuenow="value"
    :style="{ '--lg-f': fraction, '--lg-tint': tint }"
  >
    <template v-if="variant === 'linear'">
      <div v-if="$slots.default || $slots.value" class="lg-gauge__head">
        <span class="lg-gauge__label"><slot /></span>
        <span v-if="$slots.value" class="lg-gauge__value"><slot name="value" /></span>
      </div>
      <div class="lg-progress lg-gauge__bar"><span class="lg-progress__fill" /></div>
    </template>
    <template v-else>
      <svg class="lg-gauge__ring" viewBox="0 0 64 64" aria-hidden="true">
        <template v-if="variant === 'circular'">
          <path class="lg-gauge__track" :d="open" />
          <circle class="lg-gauge__marker" :cx="marker.x" :cy="marker.y" r="3.4" />
        </template>
        <template v-else>
          <circle class="lg-gauge__track" :cx="C" :cy="C" :r="R" />
          <circle class="lg-gauge__fill" :cx="C" :cy="C" :r="R" pathLength="100" :stroke-dasharray="`${fraction * 100} 100`" :transform="`rotate(-90 ${C} ${C})`" />
        </template>
      </svg>
      <span class="lg-gauge__value"><slot name="value" /></span>
      <span class="lg-gauge__label"><slot /></span>
    </template>
  </div>
</template>
