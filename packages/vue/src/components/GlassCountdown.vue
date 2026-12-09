<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { COUNTDOWN_LABELS, attachGlass, countdownSegments, countdownTime, createCountdown, type CountdownLabels, type CountdownTime, type GlassHandle } from '@bitoflab/liquid-glass-core'
import GlassNumberText from './GlassNumberText.vue'

/**
 * A countdown from `time` ms, or to a `target` date. The text follows
 * `format`, such as `DD:HH:mm:ss`. The default slot gets the parts of the time
 * left, to draw your own digits.
 *
 * The time comes from the clock, not from a count of ticks: it stays correct
 * after the tab sleeps.
 */
const props = withDefaults(
  defineProps<{
    /** The time to count down, in ms. */
    time?: number
    /** A fixed end time. It takes the place of `time`. */
    target?: Date | number | string
    /** Tokens: DD, HH, mm, ss, and SSS, SS or S for the milliseconds. */
    format?: string
    /** Updates on each animation frame, for a format with milliseconds. */
    millisecond?: boolean
    /** Starts on mount and after `reset()`. */
    autoStart?: boolean
    /** Each unit in a small glass block, as in a sales banner. */
    blocks?: boolean
    /** The colour of tinted glass blocks, with white digits. Any CSS colour. */
    tint?: string
    /** The digits roll to each new value. */
    rolling?: boolean
    labels?: Partial<CountdownLabels>
  }>(),
  { time: 0, format: 'HH:mm:ss', millisecond: false, autoStart: true, blocks: false, rolling: false },
)
const emit = defineEmits<{
  /** The time left changed. */
  change: [time: CountdownTime]
  /** The countdown reached zero. */
  finish: []
}>()
defineSlots<{ default?: (time: CountdownTime) => unknown }>()

const text = computed<CountdownLabels>(() => ({ ...COUNTDOWN_LABELS, ...props.labels }))
const left = ref(0)
const finished = ref(false)
// The time on screen: to the millisecond only in millisecond mode.
const shown = computed(() => (props.millisecond ? left.value : Math.ceil(left.value / 1000) * 1000))
const parts = computed(() => countdownTime(shown.value))
const segments = computed(() => countdownSegments(shown.value, props.format))
const plain = computed(() => segments.value.map((s) => s.text).join(''))
const spoken = computed(() => text.value.left(countdownTime(left.value, 1000)))

let last = -1
const clock = createCountdown(
  (ms) => {
    left.value = ms
    if (shown.value === last) return
    last = shown.value
    emit('change', { ...parts.value, total: ms })
  },
  () => {
    finished.value = true
    emit('finish')
  },
  () => props.millisecond,
)

/** Starts the countdown, or goes on after `pause()`. */
function start() {
  if (!clock.running()) finished.value = false
  clock.start()
}
/** Stops the countdown and keeps the time left. */
function pause() {
  clock.pause()
}
function load() {
  if (props.target !== undefined) clock.setEnd(new Date(props.target).getTime())
  else clock.set(props.time)
}
/** Sets the time left to `time` (or to the time until `target`). Starts again with `autoStart`. */
function reset() {
  finished.value = false
  load()
  if (props.autoStart) start()
}
// The first render already shows the time left.
load()
onMounted(() => props.autoStart && start())
// Compare the times, not the Date objects: a new Date with the same time does not reset.
watch([() => props.time, () => (props.target === undefined ? undefined : new Date(props.target).getTime())], reset)
// A change of mode: run the clock again with the new update rate.
watch(
  () => props.millisecond,
  () => {
    if (!clock.running()) return
    clock.pause()
    clock.start()
  },
)
onBeforeUnmount(() => clock.destroy())

const blockEls = ref<HTMLElement[]>([])
let handles: GlassHandle[] = []
watch(
  () => [...blockEls.value],
  (els) => {
    handles.forEach((h) => h.destroy())
    handles = els.map((el) => attachGlass(el, () => (props.tint ? { material: 'tinted', tint: props.tint } : { material: 'regular' })))
  },
  { flush: 'post', immediate: true },
)
onBeforeUnmount(() => handles.forEach((h) => h.destroy()))

defineExpose({ start, pause, reset })
</script>

<template>
  <span class="lg-countdown" :class="{ 'lg-countdown--blocks': blocks, 'is-finished': finished }" role="timer" :style="tint ? { '--lg-tint': tint } : undefined">
    <span class="lg-countdown__time" aria-hidden="true">
      <slot v-bind="parts">
        <template v-if="blocks">
          <template v-for="(s, i) in segments" :key="i">
            <span v-if="s.token" ref="blockEls" class="lg-countdown__block lg-glass" :class="{ 'is-tinted': tint }">
              <GlassNumberText v-if="rolling" :value="s.text" direction="down" />
              <template v-else>{{ s.text }}</template>
            </span>
            <span v-else class="lg-countdown__sep">{{ s.text }}</span>
          </template>
        </template>
        <GlassNumberText v-else-if="rolling" :value="plain" direction="down" />
        <template v-else>{{ plain }}</template>
      </slot>
    </span>
    <span class="lg-countdown__a11y">{{ spoken }}</span>
    <span class="lg-countdown__a11y" role="status">{{ finished ? text.finished : '' }}</span>
  </span>
</template>
