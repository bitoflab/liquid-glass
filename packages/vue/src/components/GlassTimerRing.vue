<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { TIMER_RING_LABELS, clockTime, countdown, formatCountdown, type TimerRingLabels } from '@bitoflab/liquid-glass-core'
import { useGlass } from '../composables/useGlass'
import { usePress } from '../composables/usePress'
import { IconBell } from '../icons'

/**
 * The countdown timer of the Clock app: a ring that runs down, the time left
 * in the middle, the end time with a bell, and round glass Cancel and
 * Pause / Resume buttons.
 *
 * Without `remaining`, the timer runs by itself from `duration` and fires
 * `end` at zero. With `remaining`, it shows that value and does not run.
 */
const props = withDefaults(
  defineProps<{
    /** The full time of the timer, in seconds. */
    duration: number
    /** The time left, in seconds. Set it to run the timer yourself. */
    remaining?: number
    /** The colour of the ring and the Pause button. Any CSS colour. */
    tint?: string
    /** The colour of the Resume button. */
    resumeTint?: string
    /** The locale of the end time, such as `en-GB`. Defaults to the browser locale. */
    locale?: string
    /** Overrides the 12- or 24-hour clock of the locale. */
    hour12?: boolean
    labels?: Partial<TimerRingLabels>
  }>(),
  { tint: '#ff9f0a', resumeTint: '#34c759', hour12: undefined },
)
/** True while the timer is paused. */
const paused = defineModel<boolean>('paused', { default: false })
const emit = defineEmits<{
  /** The time left reached zero. Only a timer that runs by itself fires it. */
  end: []
  /** Cancel was pressed. A timer that runs by itself stops and goes back to `duration`. */
  cancel: []
}>()

const text = computed<TimerRingLabels>(() => ({ ...TIMER_RING_LABELS, ...props.labels }))
const controlled = computed(() => props.remaining !== undefined)
const full = computed(() => Math.max(0, props.duration) * 1000)

// ————— Countdown —————
const own = ref(full.value)
const clock = countdown(
  (ms) => (own.value = ms),
  () => emit('end'),
)
function restart() {
  if (!controlled.value && !paused.value) clock.run(full.value)
  else clock.reset(full.value)
}
onMounted(restart)
watch(full, restart)
watch(paused, (p) => {
  if (controlled.value) return
  if (p) clock.pause()
  else clock.run()
})
watch(controlled, (c) => (c ? clock.stop() : restart()))
onBeforeUnmount(clock.stop)

const left = computed(() => (controlled.value ? Math.max(0, props.remaining! * 1000) : own.value))
const fraction = computed(() => (full.value > 0 ? Math.min(1, Math.max(0, left.value / full.value)) : 0))
const shown = computed(() => formatCountdown(left.value))

// The end time moves on while the timer is paused: look at the clock each second.
const now = ref(Date.now())
const ticker = window.setInterval(() => (now.value = Date.now()), 1000)
onBeforeUnmount(() => clearInterval(ticker))
const endMinute = computed(() => Math.floor((Math.max(now.value, Date.now()) + left.value) / 60_000))
const endText = computed(() => clockTime(new Date(endMinute.value * 60_000), props.locale, props.hour12))

function cancel() {
  emit('cancel')
  if (controlled.value) return
  clock.reset(full.value)
  paused.value = true
}

const cancelEl = ref<HTMLElement | null>(null)
const toggleEl = ref<HTMLElement | null>(null)
useGlass(cancelEl, { material: 'regular' })
useGlass(toggleEl, () => ({ material: 'tinted', tint: paused.value ? props.resumeTint : props.tint }))
const cancelPress = usePress()
const togglePress = usePress()

defineExpose({
  /** Starts the timer again from `duration`. */
  restart: () => {
    paused.value = false
    if (!controlled.value) clock.run(full.value)
  },
})
</script>

<template>
  <div class="lg-timerring" :class="{ 'is-paused': paused, 'has-hours': left > 3_599_000 }" role="group" :aria-label="text.timer" :style="{ '--lg-timerring-tint': tint, '--lg-timerring-resume': resumeTint }">
    <div class="lg-timerring__dial">
      <svg class="lg-timerring__ring" viewBox="0 0 100 100" aria-hidden="true">
        <circle class="lg-timerring__track" cx="50" cy="50" r="48" />
        <circle
          class="lg-timerring__arc"
          :class="{ 'is-empty': fraction <= 0 }"
          cx="50"
          cy="50"
          r="48"
          pathLength="100"
          :style="{ strokeDasharray: `${fraction * 100} 100`, strokeDashoffset: -(100 - fraction * 100) }"
        />
      </svg>
      <div class="lg-timerring__face">
        <span class="lg-timerring__time" role="timer">{{ shown }}</span>
        <span class="lg-timerring__end">
          <IconBell />
          <span class="lg-timerring__sr">{{ text.ends }}</span>
          {{ endText }}
        </span>
      </div>
    </div>
    <div class="lg-timerring__buttons">
      <button ref="cancelEl" type="button" class="lg-timerring__button lg-glass lg-interactive" :class="{ 'is-pressed': cancelPress.pressed.value }" v-on="cancelPress.on" @click="cancel">
        {{ text.cancel }}
      </button>
      <button
        ref="toggleEl"
        type="button"
        class="lg-timerring__button lg-timerring__toggle lg-glass lg-interactive"
        :class="{ 'is-pressed': togglePress.pressed.value }"
        :disabled="left <= 0"
        v-on="togglePress.on"
        @click="paused = !paused"
      >
        {{ paused ? text.resume : text.pause }}
      </button>
    </div>
  </div>
</template>
