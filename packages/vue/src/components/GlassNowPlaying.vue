<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { NOW_PLAYING_LABELS, capture, formatTime, sliderDrag, sliderKey, trackMarquee, wake, type NowPlayingLabels, type SliderDrag } from '@bitoflab/liquid-glass-core'
import { useGlass } from '../composables/useGlass'
import { IconAirplay, IconBackwardFill, IconForwardFill, IconMusic, IconPause, IconPlay, IconSpeaker, IconSpeakerLow } from '../icons'

/**
 * The Now Playing card of the Lock Screen and Control Center: the artwork,
 * the title and the artist, a scrubber with the times, previous, play / pause
 * and next, a volume slider and an AirPlay button. It only draws the
 * controls: connect the models to your player.
 *
 * Slots: `artwork` (in place of the `artwork` picture).
 */
const props = withDefaults(
  defineProps<{
    title?: string
    artist?: string
    /** The URL of the album artwork. */
    artwork?: string
    /** The length of the track, in seconds. */
    duration?: number
    /** `expanded`: the Lock Screen card with the scrubber and the volume. `compact`: the square Control Center module. */
    size?: 'compact' | 'expanded'
    labels?: Partial<NowPlayingLabels>
    disabled?: boolean
  }>(),
  { title: '', artist: '', duration: 0, size: 'expanded', disabled: false },
)
/** True while the track plays. Play / Pause changes it. */
const playing = defineModel<boolean>('playing', { default: false })
/** The position in the track, in seconds. The scrubber changes it. */
const time = defineModel<number>('time', { default: 0 })
/** The volume, 0–1. */
const volume = defineModel<number>('volume', { default: 0.5 })
const emit = defineEmits<{
  previous: []
  next: []
  airplay: []
}>()

const text = computed<NowPlayingLabels>(() => ({ ...NOW_PLAYING_LABELS, ...props.labels }))
const root = ref<HTMLElement | null>(null)
useGlass(root, { material: 'regular' })

// ————— Long titles scroll —————
const titleEl = ref<HTMLElement | null>(null)
const artistEl = ref<HTMLElement | null>(null)
const marquee = ref({ title: { d: 0, s: 0 }, artist: { d: 0, s: 0 } })
const stops: (() => void)[] = []
onMounted(() => {
  for (const [key, el] of [['title', titleEl.value], ['artist', artistEl.value]] as const)
    if (el) stops.push(trackMarquee(el, (d, s) => (marquee.value[key] = { d, s })))
})
onBeforeUnmount(() => stops.forEach((s) => s()))
const lineStyle = (key: 'title' | 'artist') => ({ '--lg-marquee': `${marquee.value[key].d}px`, '--lg-marquee-time': `${marquee.value[key].s}s` })

// ————— Scrubber and volume —————
type Bar = 'time' | 'volume'
const active = ref<Bar | null>(null)
/** The time under the pointer while the scrubber moves. */
const scrub = ref(0)
let drag: SliderDrag | null = null
const clampTime = (t: number) => Math.min(props.duration, Math.max(0, t))
const shown = computed(() => (active.value === 'time' ? scrub.value : clampTime(time.value)))
const timeFraction = computed(() => (props.duration > 0 ? shown.value / props.duration : 0))
const volumeFraction = computed(() => Math.min(1, Math.max(0, volume.value)))

function down(e: PointerEvent, bar: Bar) {
  if (props.disabled || e.button !== 0 || (bar === 'time' && !props.duration)) return
  capture(e)
  const r = (e.currentTarget as HTMLElement).getBoundingClientRect()
  drag = { from: bar === 'time' ? timeFraction.value : volumeFraction.value, start: e.clientX, length: r.width }
  scrub.value = shown.value
  active.value = bar
}
function move(e: PointerEvent) {
  if (!drag || !active.value) return
  const f = sliderDrag(drag, e.clientX).fraction
  if (active.value === 'time') scrub.value = f * props.duration
  else volume.value = f
  wake(300)
}
function up() {
  if (!drag) return
  // The scrubber seeks when it is let go, as on iOS.
  if (active.value === 'time') time.value = scrub.value
  drag = null
  active.value = null
}
function key(e: KeyboardEvent, bar: Bar) {
  if (props.disabled) return
  const next = bar === 'time' ? sliderKey(e.key, clampTime(time.value), 0, props.duration, 5) : sliderKey(e.key, volumeFraction.value, 0, 1, 0)
  if (next === null) return
  e.preventDefault()
  if (bar === 'time') time.value = next
  else volume.value = next
}
</script>

<template>
  <section
    ref="root"
    class="lg-nowplaying lg-glass"
    :class="[`lg-nowplaying--${size}`, { 'is-playing': playing, 'is-disabled': disabled, 'is-scrubbing': active === 'time' }]"
    :aria-label="text.player"
  >
    <div class="lg-nowplaying__head">
      <span class="lg-nowplaying__art" aria-hidden="true">
        <slot name="artwork"><img v-if="artwork" :src="artwork" alt="" /><IconMusic v-else /></slot>
      </span>
      <div class="lg-nowplaying__text">
        <span ref="titleEl" class="lg-nowplaying__line lg-nowplaying__title" :class="{ 'is-marquee': marquee.title.d > 0 }" :style="lineStyle('title')">
          <span class="lg-nowplaying__run">{{ title }}</span>
          <span class="lg-nowplaying__run lg-nowplaying__copy" aria-hidden="true">{{ title }}</span>
        </span>
        <span ref="artistEl" class="lg-nowplaying__line lg-nowplaying__artist" :class="{ 'is-marquee': marquee.artist.d > 0 }" :style="lineStyle('artist')">
          <span class="lg-nowplaying__run">{{ artist }}</span>
          <span class="lg-nowplaying__run lg-nowplaying__copy" aria-hidden="true">{{ artist }}</span>
        </span>
      </div>
      <button type="button" class="lg-nowplaying__button lg-nowplaying__airplay" :aria-label="text.airplay" :disabled="disabled" @click="emit('airplay')">
        <IconAirplay />
      </button>
    </div>
    <div v-if="size === 'expanded'" class="lg-nowplaying__scrubber">
      <div
        class="lg-nowplaying__track"
        :class="{ 'is-active': active === 'time' }"
        role="slider"
        :tabindex="disabled ? -1 : 0"
        :aria-label="text.position"
        aria-valuemin="0"
        :aria-valuemax="Math.round(duration)"
        :aria-valuenow="Math.round(shown)"
        :aria-valuetext="text.time(formatTime(shown), formatTime(duration))"
        :aria-disabled="disabled || undefined"
        :style="{ '--lg-f': timeFraction }"
        @pointerdown="down($event, 'time')"
        @pointermove="move"
        @pointerup="up"
        @pointercancel="up"
        @keydown="key($event, 'time')"
      >
        <span class="lg-nowplaying__fill" />
      </div>
      <div class="lg-nowplaying__times" aria-hidden="true">
        <span class="lg-nowplaying__time">{{ formatTime(shown) }}</span>
        <span class="lg-nowplaying__time">-{{ formatTime(duration - shown) }}</span>
      </div>
    </div>
    <div class="lg-nowplaying__controls">
      <button type="button" class="lg-nowplaying__button" :aria-label="text.previous" :disabled="disabled" @click="emit('previous')"><IconBackwardFill /></button>
      <button type="button" class="lg-nowplaying__button lg-nowplaying__play" :aria-label="playing ? text.pause : text.play" :disabled="disabled" @click="playing = !playing">
        <IconPause v-if="playing" /><IconPlay v-else />
      </button>
      <button type="button" class="lg-nowplaying__button" :aria-label="text.next" :disabled="disabled" @click="emit('next')"><IconForwardFill /></button>
    </div>
    <div v-if="size === 'expanded'" class="lg-nowplaying__volume">
      <IconSpeakerLow class="lg-nowplaying__speaker" />
      <div
        class="lg-nowplaying__track"
        :class="{ 'is-active': active === 'volume' }"
        role="slider"
        :tabindex="disabled ? -1 : 0"
        :aria-label="text.volume"
        aria-valuemin="0"
        aria-valuemax="100"
        :aria-valuenow="Math.round(volumeFraction * 100)"
        :aria-valuetext="`${Math.round(volumeFraction * 100)}%`"
        :aria-disabled="disabled || undefined"
        :style="{ '--lg-f': volumeFraction }"
        @pointerdown="down($event, 'volume')"
        @pointermove="move"
        @pointerup="up"
        @pointercancel="up"
        @keydown="key($event, 'volume')"
      >
        <span class="lg-nowplaying__fill" />
      </div>
      <IconSpeaker class="lg-nowplaying__speaker" />
    </div>
  </section>
</template>
