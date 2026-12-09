<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { RECORDER_LABELS, createRecorder, formatRecordTime, type RecorderLabels, type RecorderState } from '@bitoflab/liquid-glass-core'
import { useGlass } from '../composables/useGlass'
import GlassButton from './GlassButton.vue'

/**
 * The record control of Voice Memos: a large record button, a waveform that
 * scrolls, the elapsed time, and Pause / Resume and Done. The component does
 * not use the microphone: give it the levels in `level`, or call `push(level)`.
 */
const props = withDefaults(
  defineProps<{
    /** The audio level now, from 0 to 1. Without it, the levels come from `push`. */
    level?: number
    labels?: Partial<RecorderLabels>
    disabled?: boolean
  }>(),
  { level: undefined, disabled: false },
)
/** `idle`, `recording` or `paused`. */
const state = defineModel<RecorderState>({ default: 'idle' })
const emit = defineEmits<{
  record: []
  pause: []
  resume: []
  /** The recording ended. Gives its length in seconds. */
  done: [seconds: number]
}>()

const text = computed<RecorderLabels>(() => ({ ...RECORDER_LABELS, ...props.labels }))
const root = ref<HTMLElement | null>(null)
const canvas = ref<HTMLCanvasElement | null>(null)
useGlass(root, { material: 'regular' })
const time = ref(0)
const rec = createRecorder({ canvas: () => canvas.value, level: () => props.level, onTime: (t) => (time.value = t) })

watch(state, (now, before) => {
  if (now === 'recording') before === 'paused' ? rec.resume() : rec.start()
  else if (now === 'paused') rec.pause()
  else rec.stop()
})
onMounted(() => {
  rec.draw()
  if (state.value === 'recording') rec.start()
})
onBeforeUnmount(() => rec.destroy())

function main() {
  if (state.value === 'idle') {
    state.value = 'recording'
    emit('record')
  } else done()
}
function pauseResume() {
  if (state.value === 'recording') {
    state.value = 'paused'
    emit('pause')
  } else if (state.value === 'paused') {
    state.value = 'recording'
    emit('resume')
  }
}
function done() {
  if (state.value === 'idle') return
  const s = rec.stop()
  state.value = 'idle'
  emit('done', s)
}

defineExpose({
  /** Gives a level (0–1). The highest level since the last bar makes the next bar. */
  push: (level: number) => rec.push(level),
  /** The elapsed seconds. */
  elapsed: () => rec.elapsed(),
})
</script>

<template>
  <div ref="root" class="lg-glass lg-recorder" :class="`is-${state}`">
    <div class="lg-recorder__wave">
      <canvas ref="canvas" class="lg-recorder__canvas" role="img" :aria-label="text.waveform" />
      <span class="lg-recorder__head" aria-hidden="true" />
    </div>
    <span class="lg-recorder__time" role="timer">{{ formatRecordTime(time) }}</span>
    <div class="lg-recorder__row">
      <GlassButton class="lg-recorder__side" size="sm" :disabled="disabled || state === 'idle'" @click="pauseResume">
        {{ state === 'paused' ? text.resume : text.pause }}
      </GlassButton>
      <button type="button" class="lg-recorder__button" :disabled="disabled" :aria-label="state === 'idle' ? text.record : text.stop" @click="main">
        <span class="lg-recorder__core" />
      </button>
      <GlassButton class="lg-recorder__side" size="sm" :disabled="disabled || state === 'idle'" @click="done">{{ text.done }}</GlassButton>
    </div>
  </div>
</template>
