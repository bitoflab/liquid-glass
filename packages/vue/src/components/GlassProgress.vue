<script setup lang="ts">
import { computed } from 'vue'

/**
 * The iOS ProgressView. With a `value` it is a thin bar. Without a value the
 * work has no known end, so it is the spinning activity indicator.
 */
const props = withDefaults(
  defineProps<{
    /** Completed amount, from 0 to `total`. Leave it out for the spinner. */
    value?: number | null
    total?: number
    /** Colour of the bar's fill. Any CSS colour. */
    tint?: string
    /** Spinner size. */
    size?: 'md' | 'lg'
    /** Accessible name, such as "Downloading". */
    label?: string
  }>(),
  { value: null, total: 1, size: 'md' },
)

const determinate = computed(() => props.value !== null && props.value !== undefined && Number.isFinite(props.value))
const fraction = computed(() => (determinate.value ? Math.min(1, Math.max(0, (props.value as number) / (props.total || 1))) : 0))
const SPOKES = 8
</script>

<template>
  <div
    v-if="determinate"
    class="lg-progress"
    role="progressbar"
    :aria-label="label"
    aria-valuemin="0"
    :aria-valuemax="total"
    :aria-valuenow="value ?? undefined"
    :style="{ '--lg-f': fraction, '--lg-tint': tint }"
  >
    <span class="lg-progress__fill" />
  </div>
  <span v-else class="lg-spinner" :class="`lg-spinner--${size}`" role="progressbar" :aria-label="label ?? 'Loading'">
    <svg viewBox="0 0 24 24" aria-hidden="true">
      <line
        v-for="i in SPOKES"
        :key="i"
        x1="12"
        y1="2.6"
        x2="12"
        y2="7.4"
        :transform="`rotate(${(i - 1) * (360 / SPOKES)} 12 12)`"
        :style="{ animationDelay: `${((i - 1 - SPOKES) * 1) / SPOKES}s` }"
      />
    </svg>
  </span>
</template>
