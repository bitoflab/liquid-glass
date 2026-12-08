<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { DOWNLOAD_LABELS, wake, type DownloadLabels, type DownloadState } from '@bitoflab/liquid-glass-core'
import { useGlass } from '../composables/useGlass'
import { usePress } from '../composables/usePress'

/**
 * The download button of the App Store: a glass capsule with "Get". It
 * becomes a circle with a spinner (`waiting`), then a progress ring with a
 * stop square (`loading`), then a capsule with "Open" (`done`). Your app sets
 * `state` and `progress`; the button fires `start`, `stop` and `open`.
 */
const props = withDefaults(
  defineProps<{
    state?: DownloadState
    /** The download progress, 0 to 1, for `loading`. */
    progress?: number
    labels?: Partial<DownloadLabels>
    /** The colour of the text and the ring. */
    tint?: string
    disabled?: boolean
  }>(),
  { state: 'idle', progress: 0, disabled: false },
)
const emit = defineEmits<{
  /** A press on Get. */
  start: []
  /** A press on the spinner or the ring. */
  stop: []
  /** A press on Open. */
  open: []
}>()

const text = computed<DownloadLabels>(() => ({ ...DOWNLOAD_LABELS, ...props.labels }))
const round = computed(() => props.state === 'waiting' || props.state === 'loading')
const pct = computed(() => Math.round(Math.min(1, Math.max(0, props.progress)) * 100))
const name = computed(() =>
  props.state === 'waiting' ? text.value.waiting : props.state === 'loading' ? `${text.value.stop}, ${pct.value}%` : undefined,
)

const el = ref<HTMLElement | null>(null)
useGlass(el, { material: 'regular' })
const { pressed, on } = usePress()
// The button changes width: keep the glass drawing.
watch(round, () => wake(500))

function press() {
  if (props.disabled) return
  if (props.state === 'idle') emit('start')
  else if (props.state === 'done') emit('open')
  else emit('stop')
}
</script>

<template>
  <button
    ref="el"
    type="button"
    class="lg-glass lg-download lg-interactive"
    :class="[`is-${state}`, { 'is-round': round, 'is-pressed': pressed && !disabled }]"
    :style="tint ? { '--lg-download-tint': tint } : undefined"
    :disabled="disabled"
    :aria-label="name"
    v-on="on"
    @click="press"
  >
    <span class="lg-download__text">{{ state === 'done' ? text.open : text.get }}</span>
    <svg class="lg-download__ring" viewBox="0 0 30 30" aria-hidden="true">
      <circle class="lg-download__track" cx="15" cy="15" r="12.5" />
      <circle class="lg-download__arc" cx="15" cy="15" r="12.5" pathLength="100" :style="{ strokeDasharray: state === 'loading' ? `${pct} 100` : '25 100' }" />
      <rect class="lg-download__stop" x="11" y="11" width="8" height="8" rx="1.5" />
    </svg>
  </button>
</template>
