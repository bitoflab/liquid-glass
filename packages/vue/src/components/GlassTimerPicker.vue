<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { unitLabel } from '@bitoflab/liquid-glass-core'
import { useGlass } from '../composables/useGlass'
import GlassPicker from './GlassPicker.vue'

/**
 * The countdown timer wheels: hours and minutes, and seconds with `seconds`.
 * The unit names sit beside the selected row, as on iOS. `v-model` is the
 * duration in seconds. A value that the wheels cannot show (off the step,
 * above `maxHours`, or seconds without the seconds wheel) changes to the
 * value they show.
 */
const props = withDefaults(
  defineProps<{
    /** Adds a seconds wheel. */
    seconds?: boolean
    /** The highest hour on the hours wheel. */
    maxHours?: number
    /** Minutes between the minute wheel's choices. */
    minuteStep?: number
    /** Seconds between the second wheel's choices. */
    secondStep?: number
    /** BCP 47 locale for the unit names. Defaults to the browser's. */
    locale?: string
    /** Draws the glass behind the wheels. */
    background?: boolean
    disabled?: boolean
    label?: string
  }>(),
  { seconds: false, maxHours: 23, minuteStep: 1, secondStep: 1, background: true, disabled: false },
)
const model = defineModel<number>({ default: 0 })

const el = ref<HTMLElement | null>(null)
useGlass(
  computed(() => (props.background ? el.value : null)),
  { material: 'thick' },
)

const range = (n: number, step: number) => Array.from({ length: Math.ceil(n / step) }, (_, i) => i * step)
const hourOptions = computed(() => range(props.maxHours + 1, 1))
const minuteOptions = computed(() => range(60, props.minuteStep))
const secondOptions = computed(() => range(60, props.secondStep))

const snap = (v: number, step: number) => v - (v % step)
// What the wheels show: hours up to maxHours, minutes and seconds on their steps.
const parts = computed(() => {
  const t = Math.max(0, Math.round(model.value || 0))
  return {
    h: Math.min(props.maxHours, Math.floor(t / 3600)),
    m: snap(Math.floor((t % 3600) / 60), props.minuteStep),
    s: props.seconds ? snap(t % 60, props.secondStep) : 0,
  }
})
const shown = computed(() => parts.value.h * 3600 + parts.value.m * 60 + parts.value.s)
watch(shown, (v) => v !== model.value && (model.value = v), { immediate: true })
const set = (h: number, m: number, s: number) => (model.value = h * 3600 + m * 60 + s)

const hours = computed({ get: () => parts.value.h, set: (v: string | number | undefined) => set(Number(v), parts.value.m, parts.value.s) })
const minutes = computed({ get: () => parts.value.m, set: (v: string | number | undefined) => set(parts.value.h, Number(v), parts.value.s) })
const secs = computed({ get: () => parts.value.s, set: (v: string | number | undefined) => set(parts.value.h, parts.value.m, Number(v)) })

const units = computed(() => ({
  h: unitLabel('hour', hours.value, props.locale, true),
  m: unitLabel('minute', minutes.value, props.locale),
  s: unitLabel('second', secs.value, props.locale),
}))
// Room for the longest unit name, so the numbers do not move when it changes.
const room = (unit: 'hour' | 'minute' | 'second', long = false) => Math.max(unitLabel(unit, 1, props.locale, long).length, unitLabel(unit, 5, props.locale, long).length)
</script>

<template>
  <div ref="el" class="lg-timer" :class="{ 'lg-glass': background, 'is-disabled': disabled }" role="group" :aria-label="label ?? 'Duration'">
    <span class="lg-picker__band" aria-hidden="true" />
    <div class="lg-timer__col" :style="{ '--lg-unit-n': room('hour', true) }">
      <GlassPicker v-model="hours" :options="hourOptions" :rows="7" :row-height="32" :band="false" :disabled="disabled" :label="units.h" />
      <span class="lg-timer__unit" aria-hidden="true">{{ units.h }}</span>
    </div>
    <div class="lg-timer__col" :style="{ '--lg-unit-n': room('minute') }">
      <GlassPicker v-model="minutes" :options="minuteOptions" :rows="7" :row-height="32" :band="false" :disabled="disabled" :label="units.m" />
      <span class="lg-timer__unit" aria-hidden="true">{{ units.m }}</span>
    </div>
    <div v-if="seconds" class="lg-timer__col" :style="{ '--lg-unit-n': room('second') }">
      <GlassPicker v-model="secs" :options="secondOptions" :rows="7" :row-height="32" :band="false" :disabled="disabled" :label="units.s" />
      <span class="lg-timer__unit" aria-hidden="true">{{ units.s }}</span>
    </div>
  </div>
</template>
