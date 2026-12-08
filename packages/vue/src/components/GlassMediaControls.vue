<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { Surface, capture, formatTime, type GlassOptions } from '@bitoflab/liquid-glass-core'
import { useGlass } from '../composables/useGlass'
import { IconCollapse, IconExpand, IconPause, IconPlay, IconSkipBack, IconSkipForward, IconSpeaker, IconSpeakerOff, IconXmark } from '../icons'

/**
 * The video player controls, as AVKit draws them on iOS 26 and 27: glass
 * buttons over the video. Play and pause with skip buttons in the centre, a
 * scrubber with the times at the bottom, mute and full screen at the top.
 * While the video plays, the controls hide after `autoHide` ms. A tap on the
 * video shows or hides them.
 *
 * Give a `src`, or put your own `<video>` in the default slot.
 *
 * The player is its own glass surface: the glass bends the video frames
 * while the controls show. The video must be same-origin, or served with
 * CORS and `crossorigin`. Otherwise the controls keep the CSS glass look.
 *
 * Keys: Space or K plays and pauses, the arrow keys skip, M mutes, F goes
 * full screen.
 */
const props = withDefaults(
  defineProps<{
    src?: string
    poster?: string
    title?: string
    /** Seconds that the skip buttons and the arrow keys move. */
    skip?: number
    /** Time in ms before the controls hide while the video plays. 0 keeps them. */
    autoHide?: number
    /** Shows a close button at the top left. It fires `close`. */
    closable?: boolean
    autoplay?: boolean
    loop?: boolean
    muted?: boolean
    /** The `crossorigin` attribute of the video. A cross-origin `src` needs it (and CORS) for the WebGL glass. */
    crossorigin?: '' | 'anonymous' | 'use-credentials'
    label?: string
  }>(),
  { skip: 10, autoHide: 3000, closable: false, autoplay: false, loop: false, muted: false },
)
const emit = defineEmits<{
  close: []
  play: []
  pause: []
  ended: []
  /** The position changed: while it plays (about 4 times a second), and after a seek. */
  timeupdate: [time: number, duration: number]
}>()

const root = ref<HTMLElement | null>(null)
const stage = ref<HTMLElement | null>(null)
const track = ref<HTMLElement | null>(null)
const closeEl = ref<HTMLElement | null>(null)
const groupEl = ref<HTMLElement | null>(null)
const backEl = ref<HTMLElement | null>(null)
const playEl = ref<HTMLElement | null>(null)
const forwardEl = ref<HTMLElement | null>(null)
const barEl = ref<HTMLElement | null>(null)
const look: GlassOptions = { material: 'regular' }
for (const el of [closeEl, groupEl, backEl, playEl, forwardEl, barEl]) useGlass(el, look)
const playing = ref(false)
const current = ref(0)
const duration = ref(0)
const isMuted = ref(props.muted)
const shown = ref(true)
const scrubbing = ref(false)
const scrubTime = ref(0)
const fullscreen = ref(false)
let video: HTMLVideoElement | null = null

const visible = computed(() => shown.value || !playing.value)
const time = computed(() => (scrubbing.value ? scrubTime.value : current.value))
const fraction = computed(() => (duration.value ? Math.min(1, time.value / duration.value) : 0))

let timer = 0
function poke() {
  shown.value = true
  clearTimeout(timer)
  if (playing.value && !scrubbing.value && props.autoHide > 0) timer = window.setTimeout(() => (shown.value = false), props.autoHide)
}

const sync = () => {
  if (!video) return
  playing.value = !video.paused && !video.ended
  current.value = video.currentTime
  duration.value = Number.isFinite(video.duration) ? video.duration : 0
  isMuted.value = video.muted
}
const onTime = () => {
  sync()
  emit('timeupdate', current.value, duration.value)
}
const onPlayState = (e: Event) => {
  sync()
  poke()
  if (e.type === 'play') emit('play')
  else if (e.type === 'pause') emit('pause')
  else emit('ended')
}
const EVENTS = ['durationchange', 'loadedmetadata', 'volumechange'] as const
const TIME_EVENTS = ['timeupdate', 'seeked'] as const
const PLAY_EVENTS = ['play', 'pause', 'ended'] as const
const onFullscreen = () => (fullscreen.value = document.fullscreenElement === root.value)

// The glass follows the frames only while the controls show.
const live = () => video?.toggleAttribute('data-glass-live', visible.value)
watch(visible, live)

/** Follows the video in the stage. A slot can replace it at any time. */
function attach(v: HTMLVideoElement | null) {
  if (v === video) return
  if (video) {
    for (const e of EVENTS) video.removeEventListener(e, sync)
    for (const e of TIME_EVENTS) video.removeEventListener(e, onTime)
    for (const e of PLAY_EVENTS) video.removeEventListener(e, onPlayState)
  }
  video = v
  if (!v) return
  v.controls = false
  v.playsInline = true
  for (const e of EVENTS) v.addEventListener(e, sync)
  for (const e of TIME_EVENTS) v.addEventListener(e, onTime)
  for (const e of PLAY_EVENTS) v.addEventListener(e, onPlayState)
  live()
  sync()
}

let surface: Surface | null = null
let mo: MutationObserver | null = null
onMounted(() => {
  surface = new Surface(root.value!, stage.value!, { theme: () => 'dark', frost: () => undefined })
  const find = () => attach(stage.value?.querySelector('video') ?? null)
  find()
  mo = new MutationObserver(find)
  mo.observe(stage.value!, { childList: true, subtree: true })
  document.addEventListener('fullscreenchange', onFullscreen)
})
onBeforeUnmount(() => {
  clearTimeout(timer)
  mo?.disconnect()
  attach(null)
  surface?.destroy()
  document.removeEventListener('fullscreenchange', onFullscreen)
})

function toggle() {
  if (!video) return
  if (video.paused || video.ended) void video.play().catch(() => {})
  else video.pause()
  poke()
}
function seekTo(t: number) {
  if (!video || !duration.value) return
  video.currentTime = Math.max(0, Math.min(duration.value, t))
  current.value = video.currentTime
}
function seekBy(d: number) {
  seekTo((video?.currentTime ?? 0) + d)
  poke()
}
function toggleMute() {
  if (video) video.muted = !video.muted
  poke()
}
function toggleFullscreen() {
  const el = root.value as (HTMLElement & { webkitRequestFullscreen?: () => void }) | null
  const v = video as (HTMLVideoElement & { webkitEnterFullscreen?: () => void }) | null
  if (document.fullscreenElement) void document.exitFullscreen()
  else if (el?.requestFullscreen) void el.requestFullscreen().catch(() => {})
  // iPhone Safari has full screen for a video element only.
  else v?.webkitEnterFullscreen?.()
  poke()
}

function onStage() {
  if (shown.value && playing.value) {
    clearTimeout(timer)
    shown.value = false
  } else poke()
}
function onKey(e: KeyboardEvent) {
  const t = e.target as HTMLElement
  if (t !== root.value && t.tagName === 'BUTTON' && (e.key === ' ' || e.key === 'Enter')) return
  if (t === track.value && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) return
  const k = e.key.toLowerCase()
  if (k === ' ' || k === 'k') toggle()
  else if (k === 'arrowleft') seekBy(-props.skip)
  else if (k === 'arrowright') seekBy(props.skip)
  else if (k === 'm') toggleMute()
  else if (k === 'f') toggleFullscreen()
  else return
  e.preventDefault()
}

// ————— Scrubber —————

function at(e: PointerEvent) {
  const r = track.value!.getBoundingClientRect()
  return Math.min(1, Math.max(0, (e.clientX - r.left) / r.width)) * duration.value
}
function down(e: PointerEvent) {
  if (e.button !== 0 || !duration.value) return
  capture(e)
  scrubbing.value = true
  scrubTime.value = at(e)
  poke()
}
function move(e: PointerEvent) {
  if (!scrubbing.value) return
  scrubTime.value = at(e)
  seekTo(scrubTime.value)
}
function up() {
  if (!scrubbing.value) return
  seekTo(scrubTime.value)
  scrubbing.value = false
  poke()
}
function onTrackKey(e: KeyboardEvent) {
  const step = { ArrowLeft: -5, ArrowRight: 5, PageDown: -props.skip, PageUp: props.skip }[e.key]
  if (step) seekBy(step)
  else if (e.key === 'Home') seekTo(0)
  else if (e.key === 'End') seekTo(duration.value)
  else return
  e.preventDefault()
}

defineExpose({ play: (): Promise<void> => video?.play() ?? Promise.resolve(), pause: () => video?.pause(), video: () => video })
</script>

<template>
  <div
    ref="root"
    class="lg-media"
    :class="{ 'is-shown': visible, 'is-playing': playing, 'is-scrubbing': scrubbing }"
    tabindex="0"
    role="region"
    :aria-label="label ?? title ?? 'Video player'"
    @keydown="onKey"
    @pointermove="$event.pointerType === 'mouse' && poke()"
  >
    <div ref="stage" class="lg-media__stage" @click="onStage">
      <slot><video class="lg-media__video" :src="src" :poster="poster" :autoplay="autoplay" :loop="loop" :muted="muted" :crossorigin="crossorigin" playsinline preload="metadata" /></slot>
    </div>
    <div class="lg-media__controls">
      <div class="lg-media__top">
        <button v-if="closable" ref="closeEl" type="button" class="lg-glass lg-media__button" aria-label="Close" @click="emit('close')"><IconXmark /></button>
        <span class="lg-media__title">{{ title }}</span>
        <div ref="groupEl" class="lg-glass lg-media__group">
          <button type="button" class="lg-media__button lg-media__button--flat" :aria-label="isMuted ? 'Unmute' : 'Mute'" @click="toggleMute">
            <IconSpeakerOff v-if="isMuted" /><IconSpeaker v-else />
          </button>
          <button type="button" class="lg-media__button lg-media__button--flat" :aria-label="fullscreen ? 'Exit full screen' : 'Full screen'" @click="toggleFullscreen">
            <IconCollapse v-if="fullscreen" /><IconExpand v-else />
          </button>
        </div>
      </div>
      <div class="lg-media__center">
        <button ref="backEl" type="button" class="lg-glass lg-media__button lg-media__skip" :aria-label="`Back ${skip} seconds`" @click="seekBy(-skip)">
          <IconSkipBack /><span class="lg-media__skip-n" aria-hidden="true">{{ skip }}</span>
        </button>
        <button ref="playEl" type="button" class="lg-glass lg-media__button lg-media__play" :aria-label="playing ? 'Pause' : 'Play'" @click="toggle">
          <IconPause v-if="playing" /><IconPlay v-else />
        </button>
        <button ref="forwardEl" type="button" class="lg-glass lg-media__button lg-media__skip" :aria-label="`Forward ${skip} seconds`" @click="seekBy(skip)">
          <IconSkipForward /><span class="lg-media__skip-n" aria-hidden="true">{{ skip }}</span>
        </button>
      </div>
      <div ref="barEl" class="lg-glass lg-media__bar">
        <span class="lg-media__time">{{ formatTime(time) }}</span>
        <div
          ref="track"
          class="lg-media__track"
          role="slider"
          tabindex="0"
          aria-label="Position"
          aria-valuemin="0"
          :aria-valuemax="Math.round(duration)"
          :aria-valuenow="Math.round(time)"
          :aria-valuetext="`${formatTime(time)} of ${formatTime(duration)}`"
          :style="{ '--lg-f': fraction }"
          @pointerdown="down"
          @pointermove="move"
          @pointerup="up"
          @pointercancel="up"
          @keydown="onTrackKey"
        >
          <span class="lg-media__fill" />
        </div>
        <span class="lg-media__time">-{{ formatTime(duration - time) }}</span>
      </div>
    </div>
  </div>
</template>
