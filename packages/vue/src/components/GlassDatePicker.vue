<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import type { FormRule } from '@bitoflab/liquid-glass-core'
import { useFormField } from '../composables/form'
import { useGlass } from '../composables/useGlass'
import { useSurface } from '../composables/context'
import { useAnchored } from '../composables/useAnchored'
import GlassPicker from './GlassPicker.vue'
import { IconChevronLeft, IconChevronRight } from '../icons'

/**
 * The compact iOS DatePicker: a date pill and a time pill. The date pill opens
 * a calendar, the time pill opens hour and minute wheels, both on glass.
 */
const props = withDefaults(
  defineProps<{
    mode?: 'date' | 'time' | 'datetime'
    min?: Date
    max?: Date
    /** BCP 47 locale for names and order. Defaults to the browser's. */
    locale?: string
    /** First day of the week, 0 = Sunday. Defaults to the locale's. */
    firstDay?: number
    /** Minutes between the wheel's choices. */
    minuteStep?: number
    disabled?: boolean
    label?: string
    /** The key of the value in a GlassForm. */
    name?: string
    /** The rules that a GlassForm checks. */
    rules?: FormRule[]
  }>(),
  { mode: 'datetime', minuteStep: 1, disabled: false },
)
const model = defineModel<Date>({ default: () => new Date() })

const group = ref<HTMLElement | null>(null)
// The value changes in the panel: a change checks the field, not a blur.
const field = useFormField({
  name: () => props.name,
  rules: () => props.rules,
  value: () => model.value,
  el: () => group.value,
  focus: () => group.value?.querySelector<HTMLElement>('button')?.focus({ preventScroll: true }),
})

const { overlay, inSurface } = useSurface()
const which = ref<'date' | 'time' | null>(null)
const open = ref(false)
const trigger = ref<HTMLElement | null>(null)
const dateBtn = ref<HTMLElement | null>(null)
const timeBtn = ref<HTMLElement | null>(null)
const panel = ref<HTMLElement | null>(null)
const { style } = useAnchored(open, trigger, panel, overlay, () => 'auto', 8)
useGlass(panel, { material: 'thick' })
watch(open, (v) => !v && (which.value = null))

function show(kind: 'date' | 'time') {
  if (props.disabled) return
  if (open.value && which.value === kind) {
    open.value = false
    return
  }
  open.value = false
  // After the close has been handled, open again next to the pressed pill.
  queueMicrotask(() => {
    trigger.value = kind === 'date' ? dateBtn.value : timeBtn.value
    which.value = kind
    view.value = { y: model.value.getFullYear(), m: model.value.getMonth() }
    open.value = true
  })
}

// ————— Formatting —————

const fmtDate = computed(() => new Intl.DateTimeFormat(props.locale, { day: 'numeric', month: 'short', year: 'numeric' }))
// 24-hour clocks show two-digit hours (03:33), as iOS does.
const fmtTime = computed(() => new Intl.DateTimeFormat(props.locale, { hour: hour12.value ? 'numeric' : '2-digit', minute: '2-digit' }))
const fmtMonth = computed(() => new Intl.DateTimeFormat(props.locale, { month: 'long', year: 'numeric' }))
const fmtWeekday = computed(() => new Intl.DateTimeFormat(props.locale, { weekday: 'short' }))
const fmtDay = computed(() => new Intl.DateTimeFormat(props.locale, { dateStyle: 'full' }))
const hour12 = computed(() => {
  const c = new Intl.DateTimeFormat(props.locale, { hour: 'numeric' }).resolvedOptions().hourCycle
  return c === 'h12' || c === 'h11'
})
const weekStart = computed(() => {
  if (props.firstDay !== undefined) return props.firstDay
  try {
    const loc = new Intl.Locale(props.locale ?? navigator.language) as Intl.Locale & { weekInfo?: { firstDay: number }; getWeekInfo?: () => { firstDay: number } }
    const info = loc.getWeekInfo?.() ?? loc.weekInfo
    if (info) return info.firstDay % 7
  } catch {
    /* older browsers */
  }
  return 0
})

// ————— Calendar —————

const view = ref({ y: model.value.getFullYear(), m: model.value.getMonth() })
const sameDay = (a: Date, b: Date) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate()
const dayOnly = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime()
const weekdays = computed(() =>
  Array.from({ length: 7 }, (_, i) => {
    const d = new Date(2026, 1, 1 + ((weekStart.value + i) % 7)) // 1 Feb 2026 is a Sunday
    return fmtWeekday.value.format(d).replace('.', '').toUpperCase()
  }),
)
const cells = computed(() => {
  const { y, m } = view.value
  const first = new Date(y, m, 1)
  const lead = (first.getDay() - weekStart.value + 7) % 7
  const count = new Date(y, m + 1, 0).getDate()
  const out: ({ day: number; date: Date; disabled: boolean } | null)[] = Array(lead).fill(null)
  for (let d = 1; d <= count; d++) {
    const date = new Date(y, m, d)
    const t = dayOnly(date)
    out.push({ day: d, date, disabled: (!!props.min && t < dayOnly(props.min)) || (!!props.max && t > dayOnly(props.max)) })
  }
  return out
})
const today = new Date()
function shift(n: number) {
  const d = new Date(view.value.y, view.value.m + n, 1)
  view.value = { y: d.getFullYear(), m: d.getMonth() }
}
function choose(date: Date) {
  const v = new Date(model.value)
  v.setFullYear(date.getFullYear(), date.getMonth(), date.getDate())
  model.value = clamp(v)
}
function clamp(d: Date) {
  if (props.min && d < props.min) return new Date(props.min)
  if (props.max && d > props.max) return new Date(props.max)
  return d
}

// ————— Time wheels —————

const pad2 = (n: number) => String(n).padStart(2, '0')
const hours = computed(() => (hour12.value ? Array.from({ length: 12 }, (_, i) => ({ label: String(i + 1), value: i + 1 })) : Array.from({ length: 24 }, (_, i) => ({ label: pad2(i), value: i }))))
const minutes = computed(() => Array.from({ length: Math.ceil(60 / props.minuteStep) }, (_, i) => ({ label: pad2(i * props.minuteStep), value: i * props.minuteStep })))
const periods = computed(() => {
  const f = new Intl.DateTimeFormat(props.locale, { hour: 'numeric', hour12: true })
  const part = (h: number) => f.formatToParts(new Date(2026, 0, 1, h)).find((p) => p.type === 'dayPeriod')?.value ?? (h < 12 ? 'AM' : 'PM')
  return [
    { label: part(9), value: 0 },
    { label: part(15), value: 12 },
  ]
})
const hour = computed({
  get: () => (hour12.value ? model.value.getHours() % 12 || 12 : model.value.getHours()),
  set: (h: string | number | undefined) => setTime(hour12.value ? (Number(h) % 12) + period.value : Number(h), model.value.getMinutes()),
})
const minute = computed({
  get: () => model.value.getMinutes() - (model.value.getMinutes() % props.minuteStep),
  set: (m: string | number | undefined) => setTime(model.value.getHours(), Number(m)),
})
const period = computed({
  get: () => (model.value.getHours() >= 12 ? 12 : 0),
  set: (p: string | number | undefined) => setTime((model.value.getHours() % 12) + Number(p), model.value.getMinutes()),
})
function setTime(h: number, m: number) {
  const v = new Date(model.value)
  v.setHours(h, m)
  model.value = clamp(v)
}
</script>

<template>
  <div ref="group" class="lg-datepicker" :class="{ 'is-disabled': disabled }" role="group" :aria-label="label" v-bind="field.aria.value">
    <button
      v-if="mode !== 'time'"
      ref="dateBtn"
      type="button"
      class="lg-datepicker__pill"
      :class="{ 'is-open': which === 'date' }"
      :disabled="disabled"
      :aria-expanded="which === 'date'"
      @click="show('date')"
    >
      {{ fmtDate.format(model) }}
    </button>
    <button
      v-if="mode !== 'date'"
      ref="timeBtn"
      type="button"
      class="lg-datepicker__pill"
      :class="{ 'is-open': which === 'time' }"
      :disabled="disabled"
      :aria-expanded="which === 'time'"
      @click="show('time')"
    >
      {{ fmtTime.format(model) }}
    </button>
  </div>
  <Teleport :to="overlay" defer>
    <div class="lg-layer lg-layer--passive" :class="{ 'lg-layer--fixed': !inSurface }">
      <Transition name="lg-grow">
        <div v-if="open" ref="panel" class="lg-glass lg-datepicker__panel" :class="`is-${which}`" :style="style" role="dialog" :aria-label="label">
          <template v-if="which === 'date'">
            <div class="lg-calendar__head">
              <span class="lg-calendar__title" aria-live="polite">{{ fmtMonth.format(new Date(view.y, view.m, 1)) }}</span>
              <button type="button" class="lg-calendar__nav" aria-label="Previous month" @click="shift(-1)"><IconChevronLeft /></button>
              <button type="button" class="lg-calendar__nav" aria-label="Next month" @click="shift(1)"><IconChevronRight /></button>
            </div>
            <div class="lg-calendar__grid" role="grid">
              <span v-for="w in weekdays" :key="w" class="lg-calendar__weekday" role="columnheader">{{ w }}</span>
              <template v-for="(c, i) in cells" :key="i">
                <span v-if="!c" />
                <button
                  v-else
                  type="button"
                  class="lg-calendar__day"
                  :class="{ 'is-selected': sameDay(c.date, model), 'is-today': sameDay(c.date, today) }"
                  :disabled="c.disabled"
                  :aria-label="fmtDay.format(c.date)"
                  :aria-pressed="sameDay(c.date, model)"
                  @click="choose(c.date)"
                >
                  {{ c.day }}
                </button>
              </template>
            </div>
          </template>
          <div v-else class="lg-datepicker__wheels">
            <span class="lg-picker__band" aria-hidden="true" />
            <GlassPicker v-model="hour" :options="hours" :band="false" label="Hour" />
            <GlassPicker v-model="minute" :options="minutes" :band="false" label="Minute" />
            <GlassPicker v-if="hour12" v-model="period" :options="periods" :band="false" label="AM or PM" />
          </div>
        </div>
      </Transition>
    </div>
  </Teleport>
</template>
