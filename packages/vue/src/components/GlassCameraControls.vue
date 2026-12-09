<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import {
  CAMERA_LABELS,
  CAMERA_MODES,
  CAMERA_VIDEO_MODES,
  CAMERA_ZOOMS,
  Surface,
  attachGlass,
  cameraTime,
  centerChild,
  dialDrag,
  filterKey,
  shutterFlash,
  trackCentered,
  zoomDialX,
  zoomDrag,
  zoomStop,
  zoomText,
  type CameraLabels,
  type GlassHandle,
} from '@bitoflab/liquid-glass-core'
import { useGlass } from '../composables/useGlass'
import { IconCameraFlip } from '../icons'

/**
 * The controls of the Camera app over a viewfinder: the shutter, a strip of
 * modes, the zoom buttons, the last photo and the flip button. Put a picture
 * or a video in the default slot as the viewfinder. The component does not
 * open a camera.
 *
 * The controls are their own glass surface: the zoom buttons and the flip
 * button bend the viewfinder.
 */
const props = withDefaults(
  defineProps<{
    /** The modes in the strip, left to right. */
    modes?: string[]
    /** The modes that record a video. The other modes take a photo. */
    videoModes?: string[]
    /** The zoom buttons. */
    zooms?: number[]
    /** The highest zoom of the zoom dial. */
    maxZoom?: number
    /** The picture of the last photo. */
    thumbnail?: string
    labels?: Partial<CameraLabels>
  }>(),
  { modes: () => CAMERA_MODES, videoModes: () => CAMERA_VIDEO_MODES, zooms: () => CAMERA_ZOOMS, maxZoom: 10 },
)
const mode = defineModel<string>('mode', { default: 'Photo' })
const zoom = defineModel<number>('zoom', { default: 1 })
const recording = defineModel<boolean>('recording', { default: false })
const emit = defineEmits<{
  /** The shutter took a photo, in a photo mode. */
  capture: [mode: string]
  /** The shutter started a video. */
  record: [mode: string]
  /** The shutter stopped the video. Gives the length in seconds. */
  stop: [seconds: number]
  flip: []
  gallery: []
}>()

const text = computed<CameraLabels>(() => ({ ...CAMERA_LABELS, ...props.labels }))
const video = computed(() => props.videoModes.includes(mode.value))

const root = ref<HTMLElement | null>(null)
const stage = ref<HTMLElement | null>(null)
const flash = ref<HTMLElement | null>(null)
const strip = ref<HTMLElement | null>(null)
const flipEl = ref<HTMLElement | null>(null)
const zoomEls = ref<HTMLElement[]>([])
const look = { material: 'regular' } as const
useGlass(flipEl, look)
let zoomGlass: GlassHandle[] = []
watch(
  () => [...zoomEls.value],
  (els) => {
    zoomGlass.forEach((h) => h.destroy())
    zoomGlass = els.map((el) => attachGlass(el, () => look))
  },
  { flush: 'post', immediate: true },
)

// ————— Viewfinder —————

let surface: Surface | null = null
let mo: MutationObserver | null = null
let stopTrack: (() => void) | null = null
let ro: ResizeObserver | null = null
onMounted(() => {
  surface = new Surface(root.value!, stage.value!, { theme: () => 'dark', frost: () => undefined })
  // The glass follows the frames of a video viewfinder.
  const live = () => stage.value?.querySelectorAll('video').forEach((v) => v.setAttribute('data-glass-live', ''))
  live()
  mo = new MutationObserver(live)
  mo.observe(stage.value!, { childList: true, subtree: true })
  const s = strip.value!
  centerChild(s, active.value, false)
  stopTrack = trackCentered(s, (i) => {
    if (recording.value) return
    const m = props.modes[i]
    if (m !== undefined && m !== mode.value) mode.value = m
  })
  ro = new ResizeObserver(() => centerChild(s, active.value, false))
  ro.observe(s)
})
onBeforeUnmount(() => {
  zoomGlass.forEach((h) => h.destroy())
  surface?.destroy()
  mo?.disconnect()
  stopTrack?.()
  ro?.disconnect()
  clearInterval(clock)
  clearTimeout(dialTimer)
})

// ————— Modes —————

const active = computed(() => Math.max(0, props.modes.indexOf(mode.value)))
watch(active, (i) => nextTick(() => strip.value && centerChild(strip.value, i)))
function pick(m: string) {
  if (!recording.value) mode.value = m
}
function modeKey(e: KeyboardEvent) {
  const kids = [...(strip.value?.children ?? [])] as HTMLElement[]
  const i = filterKey(kids, active.value, e.key, getComputedStyle(strip.value!).direction === 'rtl')
  if (i < 0) return
  e.preventDefault()
  pick(props.modes[i])
  kids[i]?.focus({ preventScroll: true })
}

// ————— Shutter —————

const elapsed = ref(0)
let clock = 0
let started = 0
watch(
  recording,
  (on) => {
    clearInterval(clock)
    elapsed.value = 0
    if (!on) return
    started = performance.now()
    clock = window.setInterval(() => (elapsed.value = (performance.now() - started) / 1000), 250)
  },
  { immediate: true },
)
function shutter() {
  if (!video.value) {
    shutterFlash(flash.value)
    emit('capture', mode.value)
  } else if (recording.value) {
    const s = (performance.now() - started) / 1000
    recording.value = false
    emit('stop', s)
  } else {
    recording.value = true
    emit('record', mode.value)
  }
}

// ————— Zoom —————

const stop = computed(() => zoomStop(zoom.value, props.zooms))
const dialing = ref(false)
let dialTimer = 0
let from = 1
// A drag to the side on the zoom buttons opens the zoom dial.
const dial = dialDrag({
  move(dx) {
    clearTimeout(dialTimer)
    dialing.value = true
    zoom.value = zoomDrag(from, dx, props.zooms, props.zooms[0] ?? 1, props.maxZoom)
  },
  end(moved) {
    if (moved) dialTimer = window.setTimeout(() => (dialing.value = false), 900)
  },
})
function zoomDown(e: PointerEvent) {
  from = zoom.value
  dial.down(e)
}
function zoomTo(z: number) {
  // A drag on the buttons ends with a click: skip it.
  if (dial.consumed()) return
  zoom.value = z
}
/** The text of a zoom button: the zoom itself on the button that holds it. */
const zoomLabel = (z: number, i: number) => (i === stop.value ? `${zoomText(zoom.value)}×` : zoomText(z))

/** The numbers on the zoom dial: the stops, and whole numbers past the last stop. */
const dialMarks = computed(() => {
  const marks = [...props.zooms]
  const last = props.zooms[props.zooms.length - 1] ?? 1
  for (let n = Math.floor(last) + 1; n <= props.maxZoom; n++) if (n % 5 === 0 || n === props.maxZoom) marks.push(n)
  return marks
})
</script>

<template>
  <div ref="root" class="lg-camera" :class="{ 'is-video': video, 'is-recording': recording, 'is-dialing': dialing }">
    <div ref="stage" class="lg-camera__stage"><slot /></div>
    <div ref="flash" class="lg-camera__flash" aria-hidden="true" />
    <div class="lg-camera__controls">
      <div class="lg-camera__top">
        <span v-if="video" class="lg-camera__time" role="timer" :aria-label="recording ? text.recording(cameraTime(elapsed)) : undefined">{{ cameraTime(elapsed) }}</span>
      </div>
      <div class="lg-camera__zoom" role="group" :aria-label="text.zoom" @pointerdown="zoomDown" @pointermove="dial.move" @pointerup="dial.up" @pointercancel="dial.cancel">
        <button
          v-for="(z, i) in zooms"
          :key="z"
          ref="zoomEls"
          type="button"
          class="lg-glass lg-camera__zoombtn"
          :class="{ 'is-active': i === stop }"
          :aria-label="`${Math.round((i === stop ? zoom : z) * 10) / 10}×`"
          :aria-pressed="i === stop"
          @click="zoomTo(z)"
        >
          <!-- A span: text set straight on the button would remove the glass canvas. -->
          <span>{{ zoomLabel(z, i) }}</span>
        </button>
        <div class="lg-camera__dial" aria-hidden="true" :style="{ '--lg-dial-x': `${zoomDialX(1, zoom)}px` }">
          <span class="lg-camera__dial-value">{{ zoomText(zoom) }}×</span>
          <span v-for="m in dialMarks" :key="m" class="lg-camera__dial-mark" :style="{ '--lg-mark-x': `${zoomDialX(m, zoom)}px` }">{{ zoomText(m) }}</span>
        </div>
      </div>
      <div class="lg-camera__bottom">
        <div ref="strip" class="lg-camera__modes" role="radiogroup" :aria-label="text.modes" @keydown="modeKey">
          <button
            v-for="(m, i) in modes"
            :key="m"
            type="button"
            role="radio"
            class="lg-camera__mode"
            :class="{ 'is-active': i === active }"
            :aria-checked="i === active"
            :tabindex="i === active ? 0 : -1"
            :disabled="recording"
            @click="pick(m)"
          >
            {{ m }}
          </button>
        </div>
        <div class="lg-camera__bar">
          <button type="button" class="lg-camera__thumb" :aria-label="text.gallery" :style="{ backgroundImage: thumbnail ? `url(${JSON.stringify(thumbnail)})` : undefined }" @click="emit('gallery')" />
          <button type="button" class="lg-camera__shutter" :aria-label="!video ? text.shutter : recording ? text.stop : text.record" @click="shutter">
            <span class="lg-camera__core" />
          </button>
          <button ref="flipEl" type="button" class="lg-glass lg-camera__flip" :aria-label="text.flip" @click="emit('flip')"><IconCameraFlip /></button>
        </div>
      </div>
    </div>
  </div>
</template>
