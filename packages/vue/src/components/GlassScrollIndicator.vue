<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { capture, hudTimer, scrollState, scrollToFraction, trackScroll, wake } from '@bitoflab/liquid-glass-core'
import { useGlass } from '../composables/useGlass'
import { useSurface } from '../composables/context'

/**
 * The fast-scroll thumb of iOS: a glass grip at the trailing edge of long
 * content. It shows while the content scrolls and hides after `hideDelay`.
 * Drag the grip to move through the content at once; with `format`, a glass
 * bubble beside the grip names the place, such as a date or a letter.
 *
 * Put it in the `chrome` slot of a GlassSurface: it then follows the scroll of
 * the surface content (a GlassSurface with `scroll`). Else give it `target`.
 * It fills the height of its positioned box; `--lg-scrollind-inset` sets the
 * space at the top and the bottom (8 px).
 */
const props = withDefaults(
  defineProps<{
    /** The element that scrolls. Default: the surface content, else the page. */
    target?: HTMLElement | null
    /** The text of the bubble while you drag, from the scroll position (0 to 1). */
    format?: (fraction: number) => string
    /** The accessible name of the grip. */
    label?: string
    /** The grip shows only when the content is at least this many views tall. */
    minPages?: number
    /** How long the grip stays after the scroll stops, in ms. */
    hideDelay?: number
  }>(),
  { target: null, label: 'Scroll position', minPages: 2, hideDelay: 1500 },
)

const { scroller } = useSurface()
const source = computed<HTMLElement | Window>(() => props.target ?? scroller.value ?? window)
const thumb = ref<HTMLElement | null>(null)
const bubble = ref<HTMLElement | null>(null)
useGlass(thumb, { material: 'regular' })
useGlass(bubble, { material: 'regular' })

const fraction = ref(0)
const long = ref(false)
const shown = ref(false)
const dragging = ref(false)
const hovering = ref(false)
const focused = ref(false)
const timer = hudTimer(
  () => (shown.value = false),
  () => props.hideDelay,
)
watch([dragging, hovering, focused], (v) => timer.hold(v.some(Boolean)))

let stop: (() => void) | null = null
watch(
  source,
  (s) => {
    stop?.()
    stop = trackScroll(s, (state, user) => {
      fraction.value = state.fraction
      long.value = state.scrollable && state.view <= 1 / props.minPages
      if (user && long.value) {
        shown.value = true
        timer.poke()
      }
      if (shown.value) wake(100)
    })
  },
  { immediate: true },
)
onBeforeUnmount(() => {
  stop?.()
  timer.stop()
})

// ————— Drag —————
let grab = 0
function track(e: PointerEvent) {
  const box = thumb.value?.parentElement
  if (!box || !thumb.value) return
  const r = box.getBoundingClientRect()
  const room = r.height - thumb.value.offsetHeight
  if (room > 0) scrollToFraction(source.value, (e.clientY - grab - r.top) / room)
}
function down(e: PointerEvent) {
  if (e.button !== 0 || !thumb.value) return
  e.preventDefault()
  capture(e)
  grab = e.clientY - thumb.value.getBoundingClientRect().top
  dragging.value = true
  // preventDefault stops the focus that a press gives: focus the grip here, so the keys work.
  thumb.value.focus({ preventScroll: true })
}
function move(e: PointerEvent) {
  if (dragging.value) track(e)
}
function up() {
  dragging.value = false
}
function key(e: KeyboardEvent) {
  const page = Math.max(0.05, scrollState(source.value).view)
  const to =
    e.key === 'ArrowDown' ? fraction.value + 0.05
    : e.key === 'ArrowUp' ? fraction.value - 0.05
    : e.key === 'PageDown' ? fraction.value + page
    : e.key === 'PageUp' ? fraction.value - page
    : e.key === 'Home' ? 0
    : e.key === 'End' ? 1
    : null
  if (to === null) return
  e.preventDefault()
  scrollToFraction(source.value, to)
}
</script>

<template>
  <div class="lg-scrollind" :class="{ 'is-shown': shown && long, 'is-dragging': dragging }" :style="{ '--lg-f': fraction }">
    <div
      ref="thumb"
      class="lg-glass lg-scrollind__thumb"
      role="slider"
      aria-orientation="vertical"
      :aria-label="label"
      :aria-valuenow="Math.round(fraction * 100)"
      :aria-valuetext="format ? format(fraction) : undefined"
      aria-valuemin="0"
      aria-valuemax="100"
      :tabindex="shown && long ? 0 : -1"
      @pointerdown="down"
      @pointermove="move"
      @pointerup="up"
      @pointercancel="up"
      @pointerenter="hovering = true"
      @pointerleave="hovering = false"
      @focus="focused = true"
      @blur="focused = false"
      @keydown="key"
    >
      <span class="lg-scrollind__grip" aria-hidden="true" />
    </div>
    <Transition name="lg-fade">
      <div v-if="dragging && format" ref="bubble" class="lg-glass lg-scrollind__bubble" aria-hidden="true">{{ format(fraction) }}</div>
    </Transition>
  </div>
</template>
