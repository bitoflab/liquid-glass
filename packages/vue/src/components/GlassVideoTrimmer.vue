<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { TRIMMER_LABELS, capture, formatTime, trimKey, trimRound, trimmerFrames, type TrimmerLabels } from '@bitoflab/liquid-glass-core'
import { useGlass } from '../composables/useGlass'
import { IconChevronLeft, IconChevronRight } from '../icons'

type Part = 'start' | 'end' | 'time'

/**
 * The video trim bar of Photos: a strip of frames, yellow start and end
 * handles, a dimmed area outside the range and a white playhead. A glass
 * pop-up shows the time of a handle while it moves.
 */
const props = withDefaults(
  defineProps<{
    /** The length of the video in seconds. Without it, the trimmer reads the length of `video`. */
    duration?: number
    /** The shortest range in seconds. */
    minLength?: number
    /** The frame pictures, left to right. */
    frames?: string[]
    /** A video URL. Without `frames`, the trimmer draws frames from it. The video must be same-origin or served with CORS. */
    video?: string
    labels?: Partial<TrimmerLabels>
    disabled?: boolean
  }>(),
  { duration: undefined, minLength: 1, frames: undefined, video: undefined, disabled: false },
)
/** The start of the range in seconds. */
const start = defineModel<number>('start', { default: 0 })
/** The end of the range in seconds. Default: `duration`. */
const end = defineModel<number>('end')
/** The playhead in seconds. A handle drag moves it to the handle. */
const time = defineModel<number>('time', { default: 0 })

const text = computed<TrimmerLabels>(() => ({ ...TRIMMER_LABELS, ...props.labels }))
const track = ref<HTMLElement | null>(null)
const bubble = ref<HTMLElement | null>(null)
useGlass(bubble, { material: 'regular' })

// ————— Frames —————

const drawn = ref<string[]>([])
const videoLength = ref(0)
let stop: (() => void) | null = null
function draw() {
  stop?.()
  stop = null
  drawn.value = []
  if (props.frames?.length || !props.video || !track.value) return
  const h = track.value.clientHeight || 48
  const count = Math.max(3, Math.ceil(track.value.clientWidth / h))
  // Empty slots show a light placeholder until their frame is ready.
  drawn.value = Array<string>(count).fill('')
  // The frames show one by one, as they are drawn, and only while the trimmer is in view.
  stop = trimmerFrames(track.value, props.video, count, h * 2, (frames, duration, done) => {
    drawn.value = done && !frames.length ? [] : [...frames, ...Array<string>(Math.max(0, count - frames.length)).fill('')]
    videoLength.value = duration
  })
}
onMounted(draw)
watch([() => props.video, () => !!props.frames?.length], draw)
onBeforeUnmount(() => stop?.())
const pictures = computed(() => (props.frames?.length ? props.frames : drawn.value))

// ————— Values —————

const total = computed(() => props.duration ?? videoLength.value)
const a = computed(() => Math.min(total.value, Math.max(0, start.value)))
const b = computed(() => Math.min(total.value, Math.max(a.value, end.value ?? total.value)))
const t = computed(() => Math.min(b.value, Math.max(a.value, time.value)))
const frac = (v: number) => (total.value > 0 ? v / total.value : 0)
const limits = (p: Part): [number, number] =>
  p === 'start' ? [0, Math.max(0, b.value - props.minLength)] : p === 'end' ? [Math.min(total.value, a.value + props.minLength), total.value] : [a.value, b.value]
const valueOf = (p: Part) => (p === 'start' ? a.value : p === 'end' ? b.value : t.value)

function set(p: Part, v: number) {
  const [lo, hi] = limits(p)
  const next = trimRound(Math.min(hi, Math.max(lo, v)))
  if (p === 'start') start.value = next
  else if (p === 'end') end.value = next
  // The playhead shows the frame at the handle that moves.
  time.value = next
}

// ————— Drag and keys —————

/** The part that a drag moves, or that a key moved a short time ago. */
const active = ref<Part | null>(null)
const dragging = ref(false)
let grab = { x: 0, v: 0, width: 1 }
let quiet = 0
function down(e: PointerEvent) {
  if (props.disabled || e.button !== 0 || !total.value) return
  const el = (e.target as Element).closest<HTMLElement>('[data-part]')
  const p = (el?.dataset.part as Part | undefined) ?? 'time'
  const r = track.value!.getBoundingClientRect()
  grab = { x: e.clientX, v: valueOf(p), width: r.width || 1 }
  // A press on the frames moves the playhead there.
  if (!el) {
    grab.v = ((e.clientX - r.left) / grab.width) * total.value
    set('time', grab.v)
  }
  // No mouse events after this: they would move the focus off the handle.
  e.preventDefault()
  capture(e)
  clearTimeout(quiet)
  active.value = p
  dragging.value = true
  track.value?.querySelector<HTMLElement>(`[data-part="${p}"]`)?.focus({ preventScroll: true })
}
function move(e: PointerEvent) {
  if (!dragging.value || !active.value) return
  set(active.value, grab.v + ((e.clientX - grab.x) / grab.width) * total.value)
}
function up() {
  dragging.value = false
  active.value = null
}
function key(p: Part, e: KeyboardEvent) {
  if (props.disabled || !total.value) return
  const [lo, hi] = limits(p)
  const v = trimKey(e.key, valueOf(p), lo, hi, total.value)
  if (v === null) return
  e.preventDefault()
  set(p, v)
  active.value = p
  clearTimeout(quiet)
  quiet = window.setTimeout(() => !dragging.value && (active.value = null), 900)
}
onBeforeUnmount(() => clearTimeout(quiet))
</script>

<template>
  <div
    class="lg-trimmer"
    :class="{ 'is-disabled': disabled, 'is-dragging': dragging, 'is-trimming': active === 'start' || active === 'end' }"
    role="group"
    :aria-label="text.label"
    :style="{ '--lg-a': frac(a), '--lg-b': frac(b), '--lg-t': frac(t), '--lg-p': active ? frac(valueOf(active)) : 0 }"
  >
    <div ref="track" class="lg-trimmer__track" @pointerdown="down" @pointermove="move" @pointerup="up" @pointercancel="up">
      <div class="lg-trimmer__frames" aria-hidden="true">
        <span v-for="(src, i) in pictures" :key="i" class="lg-trimmer__frame" :class="{ 'is-loading': !src }" :style="{ backgroundImage: src ? `url(${JSON.stringify(src)})` : undefined }" />
      </div>
      <span class="lg-trimmer__dim lg-trimmer__dim--start" />
      <span class="lg-trimmer__dim lg-trimmer__dim--end" />
      <span class="lg-trimmer__range" />
      <span
        v-for="p in ['start', 'end'] as const"
        :key="p"
        class="lg-trimmer__handle"
        :class="[`lg-trimmer__handle--${p}`, { 'is-active': active === p }]"
        :data-part="p"
        role="slider"
        :tabindex="disabled ? -1 : 0"
        :aria-label="text[p]"
        :aria-valuemin="limits(p)[0]"
        :aria-valuemax="limits(p)[1]"
        :aria-valuenow="valueOf(p)"
        :aria-valuetext="formatTime(valueOf(p))"
        :aria-disabled="disabled || undefined"
        @keydown="key(p, $event)"
      >
        <IconChevronLeft v-if="p === 'start'" />
        <IconChevronRight v-else />
      </span>
      <span
        class="lg-trimmer__playhead"
        :class="{ 'is-active': active === 'time' }"
        data-part="time"
        role="slider"
        :tabindex="disabled ? -1 : 0"
        :aria-label="text.playhead"
        :aria-valuemin="a"
        :aria-valuemax="b"
        :aria-valuenow="t"
        :aria-valuetext="formatTime(t)"
        :aria-disabled="disabled || undefined"
        @keydown="key('time', $event)"
      />
      <span ref="bubble" class="lg-trimmer__bubble lg-glass" :class="{ 'is-shown': active !== null }" aria-hidden="true">
        <!-- A span: text set straight on the glass element would remove the glass canvas. -->
        <span>{{ formatTime(active ? valueOf(active) : t) }}</span>
      </span>
    </div>
  </div>
</template>
