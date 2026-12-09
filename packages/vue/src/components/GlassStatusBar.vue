<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { STATUS_BAR_LABELS, batteryPercent, batteryState, clockTime, msToNextMinute, signalBars, statusBarSummary, type StatusBarLabels } from '@bitoflab/liquid-glass-core'

/**
 * The iOS status bar: the time at the leading edge, and the cellular bars,
 * Wi-Fi and battery at the trailing edge. It is decoration: screen readers
 * get one summary text, and the icons are hidden from them.
 */
const props = withDefaults(
  defineProps<{
    /** A fixed time: a date, a timestamp, or a text such as "9:41". Without it, the time follows the time of day. */
    time?: Date | number | string
    /** The locale of the time, such as `en-GB`. Defaults to the browser locale. */
    locale?: string
    /** Overrides the 12- or 24-hour clock of the locale. */
    hour12?: boolean
    /** Cellular bars, 0–4. `null` hides them. */
    cellular?: number | null
    /** Wi-Fi bars, 0–3. `null` hides Wi-Fi. */
    wifi?: number | null
    /** The battery level, 0–1. */
    battery?: number
    /** The battery is charging: it is green, with a bolt. */
    charging?: boolean
    /** Low Power Mode: the battery is yellow. */
    lowPower?: boolean
    /** Shows the battery level as a number in the battery. */
    percent?: boolean
    /** The colour of the content. `light` is white, for a dark background. `dark` is black. `auto` follows the theme. */
    content?: 'auto' | 'light' | 'dark'
    /** Leaves a space in the middle for the Dynamic Island. */
    island?: boolean
    labels?: Partial<StatusBarLabels>
  }>(),
  { hour12: undefined, cellular: 4, wifi: 3, battery: 1, charging: false, lowPower: false, percent: false, content: 'auto', island: false },
)

const text = computed<StatusBarLabels>(() => ({ ...STATUS_BAR_LABELS, ...props.labels }))

// The clock changes at each full minute, unless `time` is set.
const now = ref(Date.now())
let tick = 0
function schedule() {
  clearTimeout(tick)
  if (props.time !== undefined) return
  now.value = Date.now()
  tick = window.setTimeout(schedule, msToNextMinute(now.value))
}
watch(() => props.time === undefined, schedule, { immediate: true })
onBeforeUnmount(() => clearTimeout(tick))

const clock = computed(() => (typeof props.time === 'string' ? props.time : clockTime(new Date(props.time ?? now.value), props.locale, props.hour12, false)))
const bars = computed(() => (props.cellular === null ? null : signalBars(props.cellular, 4)))
const waves = computed(() => (props.wifi === null ? null : signalBars(props.wifi, 3)))
const level = computed(() => batteryPercent(props.battery))
const state = computed(() => batteryState(props.battery, props.charging, props.lowPower))
const summary = computed(() =>
  statusBarSummary({ time: clock.value, cellular: props.cellular, wifi: props.wifi, battery: props.battery, charging: props.charging, lowPower: props.lowPower }, text.value),
)
</script>

<template>
  <div class="lg-statusbar" :class="[`lg-statusbar--${content}`, { 'has-island': island }]" role="img" :aria-label="summary">
    <span class="lg-statusbar__lead" aria-hidden="true">
      <span class="lg-statusbar__time">{{ clock }}</span>
    </span>
    <span v-if="island" class="lg-statusbar__island" aria-hidden="true" />
    <span class="lg-statusbar__trail" aria-hidden="true">
      <svg v-if="bars !== null" class="lg-statusbar__cellular" viewBox="0 0 18 12" width="18" height="12" aria-hidden="true">
        <rect v-for="i in 4" :key="i" :class="{ 'is-off': i > bars }" :x="(i - 1) * 5" :y="12 - (3.5 + i * 2.1)" width="3" :height="3.5 + i * 2.1" rx="1" />
      </svg>
      <svg v-if="waves !== null" class="lg-statusbar__wifi" viewBox="0 0 17 12" width="17" height="12" aria-hidden="true">
        <path :class="{ 'is-off': waves < 1 }" d="M8.5 11.6 6.1 9.1a3.4 3.4 0 0 1 4.8 0Z" />
        <path :class="{ 'is-off': waves < 2 }" d="M3.13 6.13a7.6 7.6 0 0 1 10.74 0l-2.05 2.05a4.7 4.7 0 0 0-6.64 0Z" />
        <path :class="{ 'is-off': waves < 3 }" d="M.16 3.16a11.8 11.8 0 0 1 16.68 0l-2.05 2.05a8.9 8.9 0 0 0-12.58 0Z" />
      </svg>
      <span class="lg-statusbar__battery" :class="`is-${state}`" :style="{ '--lg-battery': level / 100 }">
        <span class="lg-statusbar__level" />
        <span v-if="percent" class="lg-statusbar__percent">{{ level }}</span>
        <svg v-else-if="charging" class="lg-statusbar__bolt" viewBox="0 0 10 14" width="8" height="11" aria-hidden="true">
          <path d="M6 0 0 8h4l-1 6 6-8H5Z" />
        </svg>
      </span>
    </span>
  </div>
</template>
