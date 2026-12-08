<script setup lang="ts">
import { computed, nextTick, ref, watch } from 'vue'
import { dayOnly, monthCells, monthNames, sameDay, weekdayNames, weekStart } from '@bitoflab/liquid-glass-core'
import { useGlass } from '../composables/useGlass'
import GlassPicker from './GlassPicker.vue'
import GlassDatePicker from './GlassDatePicker.vue'
import { IconChevronLeft, IconChevronRight } from '../icons'

/**
 * The graphical date picker, inline: a month grid on glass. The title opens
 * month and year wheels. With `multiple` it picks several days, as
 * MultiDatePicker: `v-model:dates` holds them. Else `v-model` holds one date,
 * and `time` adds a Time row.
 */
const props = withDefaults(
  defineProps<{
    /** Picks several days into `dates`. */
    multiple?: boolean
    /** Adds a Time row with a time pill (one date only). */
    time?: boolean
    min?: Date
    max?: Date
    /** BCP 47 locale for names and order. Defaults to the browser's. */
    locale?: string
    /** First day of the week, 0 = Sunday. Defaults to the locale's. */
    firstDay?: number
    /** Minutes between the time wheel's choices. */
    minuteStep?: number
    /** Draws the glass behind the calendar. */
    background?: boolean
    timeLabel?: string
    disabled?: boolean
    label?: string
  }>(),
  { multiple: false, time: false, minuteStep: 1, background: true, timeLabel: 'Time', disabled: false },
)
const model = defineModel<Date | null>({ default: null })
const dates = defineModel<Date[]>('dates', { default: () => [] })

const el = ref<HTMLElement | null>(null)
useGlass(
  computed(() => (props.background ? el.value : null)),
  { material: 'thick' },
)

const start = computed(() => weekStart(props.locale, props.firstDay))
const weekdays = computed(() => weekdayNames(props.locale, start.value))
const months = computed(() => monthNames(props.locale).map((label, value) => ({ label, value })))
const fmtMonth = computed(() => new Intl.DateTimeFormat(props.locale, { month: 'long', year: 'numeric' }))
const fmtDay = computed(() => new Intl.DateTimeFormat(props.locale, { dateStyle: 'full' }))

const focusDay = ref<number | null>(null)
const first = (props.multiple ? dates.value[0] : model.value) ?? new Date()
const view = ref({ y: first.getFullYear(), m: first.getMonth() })
const cells = computed(() => monthCells(view.value.y, view.value.m, start.value, props.min, props.max))
const today = new Date()
const wheels = ref(false)

// The year range follows the view only while the wheels are closed: the list must not move under the wheel.
const yearAnchor = ref(view.value.y)
watch(wheels, () => (yearAnchor.value = view.value.y))
const years = computed(() => {
  const lo = props.min?.getFullYear() ?? yearAnchor.value - 100
  const hi = props.max?.getFullYear() ?? yearAnchor.value + 100
  return Array.from({ length: hi - lo + 1 }, (_, i) => lo + i)
})
const wheelMonth = computed({
  get: () => view.value.m,
  set: (m: string | number | undefined) => show(view.value.y, Number(m)),
})
const wheelYear = computed({
  get: () => view.value.y,
  set: (y: string | number | undefined) => show(Number(y), view.value.m),
})

/** Shows a month. The keyboard focus goes back to the selected day, today or the first day. */
function show(y: number, m: number) {
  view.value = { y, m }
  focusDay.value = null
}
function shift(n: number) {
  const d = new Date(view.value.y, view.value.m + n, 1)
  show(d.getFullYear(), d.getMonth())
}
const isSelected = (d: Date) => (props.multiple ? dates.value.some((x) => sameDay(x, d)) : !!model.value && sameDay(model.value, d))

function choose(date: Date) {
  if (props.disabled) return
  if (props.multiple) {
    const has = dates.value.some((x) => sameDay(x, date))
    dates.value = has ? dates.value.filter((x) => !sameDay(x, date)) : [...dates.value, date].sort((a, b) => a.getTime() - b.getTime())
    return
  }
  const v = model.value ? new Date(model.value) : new Date(date)
  v.setFullYear(date.getFullYear(), date.getMonth(), date.getDate())
  // The kept time of day can fall outside a min or max that has a time.
  model.value = props.min && v < props.min ? new Date(props.min) : props.max && v > props.max ? new Date(props.max) : v
}
// The time pill changes only the time of the selected day (today when none).
const timeValue = computed({
  get: () => model.value ?? new Date(today.getFullYear(), today.getMonth(), today.getDate(), 9, 0),
  set: (v: Date) => (model.value = v),
})
watch(model, (v) => v && !props.multiple && (view.value = { y: v.getFullYear(), m: v.getMonth() }))

// ————— Keyboard: arrows move between days, the month follows. —————

const tabDay = computed(() => {
  const sel = cells.value.find((c) => c && !c.disabled && isSelected(c.date))
  const now = cells.value.find((c) => c && !c.disabled && sameDay(c.date, today))
  const any = cells.value.find((c) => c && !c.disabled)
  return focusDay.value ?? (sel ?? now ?? any)?.day ?? 1
})
function onKey(e: KeyboardEvent, date: Date) {
  const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 }[e.key]
  if (!step) return
  e.preventDefault()
  const next = new Date(date.getFullYear(), date.getMonth(), date.getDate() + step)
  if ((props.min && dayOnly(next) < dayOnly(props.min)) || (props.max && dayOnly(next) > dayOnly(props.max))) return
  view.value = { y: next.getFullYear(), m: next.getMonth() }
  focusDay.value = next.getDate()
  nextTick(() => el.value?.querySelector<HTMLElement>(`[data-day="${next.getDate()}"]`)?.focus())
}
</script>

<template>
  <div
    ref="el"
    class="lg-calendar lg-calendar--inline"
    :class="{ 'lg-glass': background, 'is-multiple': multiple, 'is-disabled': disabled, 'is-wheels': wheels }"
    role="group"
    :aria-label="label"
  >
    <div class="lg-calendar__head">
      <button type="button" class="lg-calendar__title lg-calendar__title--button" :aria-expanded="wheels" :disabled="disabled" @click="wheels = !wheels">
        <span aria-live="polite">{{ fmtMonth.format(new Date(view.y, view.m, 1)) }}</span>
        <IconChevronRight class="lg-calendar__chevron" />
      </button>
      <template v-if="!wheels">
        <button type="button" class="lg-calendar__nav" aria-label="Previous month" :disabled="disabled" @click="shift(-1)"><IconChevronLeft /></button>
        <button type="button" class="lg-calendar__nav" aria-label="Next month" :disabled="disabled" @click="shift(1)"><IconChevronRight /></button>
      </template>
    </div>
    <div v-if="wheels" class="lg-calendar__wheels">
      <span class="lg-picker__band" aria-hidden="true" />
      <GlassPicker v-model="wheelMonth" :options="months" :band="false" label="Month" />
      <GlassPicker v-model="wheelYear" :options="years" :band="false" label="Year" />
    </div>
    <div v-else class="lg-calendar__grid" role="grid">
      <span v-for="w in weekdays" :key="w" class="lg-calendar__weekday" role="columnheader">{{ w }}</span>
      <template v-for="(c, i) in cells" :key="i">
        <span v-if="!c" />
        <button
          v-else
          type="button"
          class="lg-calendar__day"
          :class="{ 'is-selected': isSelected(c.date), 'is-today': sameDay(c.date, today) }"
          :data-day="c.day"
          :tabindex="c.day === tabDay ? 0 : -1"
          :disabled="c.disabled || disabled"
          :aria-label="fmtDay.format(c.date)"
          :aria-pressed="isSelected(c.date)"
          :aria-current="sameDay(c.date, today) ? 'date' : undefined"
          @click="choose(c.date)"
          @keydown="onKey($event, c.date)"
        >
          {{ c.day }}
        </button>
      </template>
    </div>
    <div v-if="time && !multiple" class="lg-calendar__time">
      <span>{{ timeLabel }}</span>
      <GlassDatePicker v-model="timeValue" mode="time" :locale="locale" :minute-step="minuteStep" :min="min" :max="max" :disabled="disabled" :label="timeLabel" />
    </div>
  </div>
</template>
