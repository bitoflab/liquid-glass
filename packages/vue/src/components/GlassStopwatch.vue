<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { STOPWATCH_LABELS, createStopwatch, formatStopwatch, lapExtremes, type StopwatchLabels } from '@bitoflab/liquid-glass-core'
import { useGlass } from '../composables/useGlass'
import { usePress } from '../composables/usePress'

/**
 * The stopwatch of the Clock app: the time in large digits, round glass
 * Lap / Reset and Start / Stop buttons, and a list of laps. The fastest lap
 * is green and the slowest lap is red.
 *
 * It runs by itself from `performance.now()`. It draws on animation frames
 * only while it runs and is in view.
 */
const props = withDefaults(
  defineProps<{
    /** The colour of Start. Any CSS colour. */
    startTint?: string
    /** The colour of Stop. Any CSS colour. */
    stopTint?: string
    labels?: Partial<StopwatchLabels>
  }>(),
  { startTint: '#34c759', stopTint: '#ff3b30' },
)
/** True while the stopwatch runs. */
const running = defineModel<boolean>('running', { default: false })
/** The times of the finished laps, in ms, oldest first. */
const laps = defineModel<number[]>('laps', { default: () => [] })
const emit = defineEmits<{
  /** Lap was pressed. It gets the time of the lap that ended, in ms. */
  lap: [ms: number]
  start: []
  stop: []
  /** Reset was pressed, or `reset()` was called. */
  reset: []
}>()

const text = computed<StopwatchLabels>(() => ({ ...STOPWATCH_LABELS, ...props.labels }))
const root = ref<HTMLElement | null>(null)

// ————— Clock —————
const now = ref(0)
const clock = createStopwatch((ms) => (now.value = ms))
const sum = (list: number[]) => list.reduce((a, b) => a + b, 0)
// The time of the laps comes first: the clock starts from it.
clock.reset(sum(laps.value))
let unwatch: (() => void) | null = null
onMounted(() => {
  if (root.value) unwatch = clock.watch(root.value)
  if (running.value) clock.start()
})
watch(running, (on) => {
  if (on === clock.running()) return
  if (on) {
    clock.start()
    emit('start')
  } else {
    clock.stop()
    emit('stop')
  }
})
onBeforeUnmount(() => {
  unwatch?.()
  clock.destroy()
})

const current = computed(() => Math.max(0, now.value - sum(laps.value)))
const marks = computed(() => lapExtremes(laps.value))
const started = computed(() => running.value || now.value > 0)

function toggle() {
  running.value = !running.value
}
function lapOrReset() {
  if (running.value) {
    const ms = clock.elapsed() - sum(laps.value)
    laps.value = [...laps.value, ms]
    emit('lap', ms)
  } else reset()
}
/** Stops the stopwatch, sets the time to zero and clears the laps. */
function reset() {
  if (clock.running()) {
    clock.stop()
    emit('stop')
  }
  running.value = false
  clock.reset()
  laps.value = []
  emit('reset')
}

const lapEl = ref<HTMLElement | null>(null)
const toggleEl = ref<HTMLElement | null>(null)
useGlass(lapEl, { material: 'regular' })
useGlass(toggleEl, () => ({ material: 'tinted', tint: running.value ? props.stopTint : props.startTint }))
const lapPress = usePress()
const togglePress = usePress()

defineExpose({ reset })
</script>

<template>
  <div
    ref="root"
    class="lg-stopwatch"
    :class="{ 'is-running': running }"
    role="group"
    :aria-label="text.stopwatch"
    :style="{ '--lg-stopwatch-start': startTint, '--lg-stopwatch-stop': stopTint }"
  >
    <span class="lg-stopwatch__time" role="timer">{{ formatStopwatch(now) }}</span>
    <div class="lg-stopwatch__buttons">
      <button
        ref="lapEl"
        type="button"
        class="lg-stopwatch__button lg-stopwatch__lap lg-glass lg-interactive"
        :class="{ 'is-pressed': lapPress.pressed.value }"
        :disabled="!started"
        v-on="lapPress.on"
        @click="lapOrReset"
      >
        <span>{{ running || !started ? text.lap : text.reset }}</span>
      </button>
      <button
        ref="toggleEl"
        type="button"
        class="lg-stopwatch__button lg-stopwatch__toggle lg-glass lg-interactive"
        :class="{ 'is-pressed': togglePress.pressed.value }"
        v-on="togglePress.on"
        @click="toggle"
      >
        <span>{{ running ? text.stop : text.start }}</span>
      </button>
    </div>
    <ul v-if="started" class="lg-stopwatch__laps" :aria-label="text.laps">
      <li class="lg-stopwatch__row">
        <span>{{ text.lapName(laps.length + 1) }}</span>
        <span class="lg-stopwatch__value">{{ formatStopwatch(current) }}</span>
      </li>
      <li
        v-for="(ms, i) in [...laps].reverse()"
        :key="laps.length - i"
        class="lg-stopwatch__row"
        :class="{ 'is-fastest': laps.length - 1 - i === marks.fastest, 'is-slowest': laps.length - 1 - i === marks.slowest }"
      >
        <span>{{ text.lapName(laps.length - i) }}</span>
        <span class="lg-stopwatch__value">{{ formatStopwatch(ms) }}</span>
        <span v-if="laps.length - 1 - i === marks.fastest" class="lg-stopwatch__sr">{{ text.fastest }}</span>
        <span v-else-if="laps.length - 1 - i === marks.slowest" class="lg-stopwatch__sr">{{ text.slowest }}</span>
      </li>
    </ul>
  </div>
</template>
