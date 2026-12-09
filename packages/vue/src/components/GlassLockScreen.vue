<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { LOCK_SCREEN_LABELS, holdGesture, liftGesture, lockClock, msToNextMinute, unlockDuration, type GlassOptions, type LockScreenLabels } from '@bitoflab/liquid-glass-core'
import { useGlass } from '../composables/useGlass'
import { usePress } from '../composables/usePress'
import { IconCamera, IconFlashlight } from '../icons'

/**
 * The iOS 26 Lock Screen: the date over a large clock, your content under the
 * clock, the Flashlight and Camera buttons in the bottom corners, and the home
 * indicator. A drag up from the home indicator fires `unlock`.
 *
 * A long press on Flashlight or Camera fires it, as on iOS. A short tap only
 * makes the button bounce. Keyboard users press the buttons with Enter or Space.
 *
 * Slots: default (notifications or widgets under the clock).
 */
const props = withDefaults(
  defineProps<{
    /** A fixed time, such as for a demo. Without it, the clock follows the time of day. */
    time?: Date | number
    /** The locale of the date and the time, such as `en-GB`. Defaults to the browser locale. */
    locale?: string
    /** Overrides the 12- or 24-hour clock of the locale. */
    hour12?: boolean
    /** Draws the digits of the clock as glass. */
    glassClock?: boolean
    labels?: Partial<LockScreenLabels>
  }>(),
  { hour12: undefined, glassClock: false },
)
/** The flashlight is on. A long press on the Flashlight button changes it. */
const flashlight = defineModel<boolean>('flashlight', { default: false })
const emit = defineEmits<{
  /** A drag up from the home indicator, or Enter on it. It fires after the screen slid up. */
  unlock: []
  /** A long press on the Camera button. */
  camera: []
}>()

const text = computed<LockScreenLabels>(() => ({ ...LOCK_SCREEN_LABELS, ...props.labels }))

// ————— Clock —————
const now = ref(Date.now())
let tick = 0
function schedule() {
  clearTimeout(tick)
  if (props.time !== undefined) return
  now.value = Date.now()
  tick = window.setTimeout(schedule, msToNextMinute(now.value))
}
watch(() => props.time === undefined, schedule, { immediate: true })
onBeforeUnmount(() => clearTimeout(tick))
const date = computed(() => new Date(props.time ?? now.value))
const clock = computed(() => lockClock(date.value, props.locale, props.hour12))

// ————— Flashlight and Camera —————
const flashEl = ref<HTMLElement | null>(null)
const cameraEl = ref<HTMLElement | null>(null)
// On, the flashlight button is white, as on iOS.
useGlass(flashEl, (): GlassOptions => (flashlight.value ? { material: 'tinted', tint: '#ffffff' } : { material: 'regular' }))
useGlass(cameraEl, { material: 'regular' })
const flashPress = usePress()
const cameraPress = usePress()
const bounce = ref<'flashlight' | 'camera' | null>(null)
let bounceTimer = 0
onBeforeUnmount(() => clearTimeout(bounceTimer))

const fire = {
  flashlight: () => (flashlight.value = !flashlight.value),
  camera: () => emit('camera'),
}
const holds = {
  flashlight: holdGesture(fire.flashlight),
  camera: holdGesture(fire.camera),
}
onBeforeUnmount(() => (holds.flashlight.end(), holds.camera.end()))
function corner(e: MouseEvent, which: 'flashlight' | 'camera') {
  if (holds[which].consumed()) return
  // Keyboard (Enter or Space) arrives as a click with detail 0: fire at once.
  if (e.detail === 0) {
    fire[which]()
    return
  }
  // A short tap only bounces.
  bounce.value = null
  requestAnimationFrame(() => (bounce.value = which))
  clearTimeout(bounceTimer)
  bounceTimer = window.setTimeout(() => (bounce.value = null), 500)
}

// ————— Unlock —————
const lift = ref(0)
const dragging = ref(false)
const leaving = ref(false)
const hinting = ref(false)
const root = ref<HTMLElement | null>(null)
let unlockTimer = 0
let hintTimer = 0
onBeforeUnmount(() => (clearTimeout(unlockTimer), clearTimeout(hintTimer)))
function unlock() {
  // The screen slides up and out, then `unlock` fires.
  leaving.value = true
  lift.value = root.value?.clientHeight ?? 800
  clearTimeout(unlockTimer)
  unlockTimer = window.setTimeout(() => {
    emit('unlock')
    // A screen that stays comes back for the next time.
    unlockTimer = window.setTimeout(() => {
      leaving.value = false
      lift.value = 0
    }, 300)
  }, unlockDuration())
}
const drag = liftGesture({
  move: (y) => {
    dragging.value = true
    lift.value = y
  },
  release: (ok) => {
    dragging.value = false
    if (ok) unlock()
    else lift.value = 0
  },
})
function unlockClick(e: MouseEvent) {
  if (drag.consumed()) return
  if (e.detail === 0) {
    unlock()
    return
  }
  // A tap: the screen hops up a little, to show the way.
  hinting.value = false
  requestAnimationFrame(() => (hinting.value = true))
  clearTimeout(hintTimer)
  hintTimer = window.setTimeout(() => (hinting.value = false), 600)
}
</script>

<template>
  <section
    ref="root"
    class="lg-lock"
    :class="{ 'is-glass-clock': glassClock, 'is-dragging': dragging, 'is-leaving': leaving, 'is-hinting': hinting }"
    :style="{ '--lg-lift': lift }"
    :aria-label="text.region"
  >
    <div class="lg-lock__body">
      <time class="lg-lock__clock" :datetime="date.toISOString()">
        <span class="lg-lock__date">{{ clock.date }}</span>
        <span class="lg-lock__time" :data-time="clock.time">{{ clock.time }}</span>
      </time>
      <div v-if="$slots.default" class="lg-lock__content"><slot /></div>
    </div>
    <div class="lg-lock__footer">
      <button
        ref="flashEl"
        type="button"
        class="lg-lock__corner lg-glass lg-interactive"
        :class="{ 'is-on': flashlight, 'is-bounce': bounce === 'flashlight', 'is-pressed': flashPress.pressed.value }"
        :aria-label="text.flashlight"
        :aria-pressed="flashlight"
        v-on="flashPress.on"
        @pointerdown="holds.flashlight.down"
        @pointermove="holds.flashlight.move"
        @pointerup="holds.flashlight.end"
        @pointercancel="holds.flashlight.end"
        @pointerleave="holds.flashlight.end"
        @contextmenu.prevent
        @click="corner($event, 'flashlight')"
      >
        <IconFlashlight />
      </button>
      <button
        type="button"
        class="lg-lock__unlock"
        @pointerdown="drag.down"
        @pointermove="drag.move"
        @pointerup="drag.up"
        @pointercancel="drag.cancel"
        @click="unlockClick"
      >
        <span class="lg-lock__hint">{{ text.unlock }}</span>
        <span class="lg-lock__bar" />
      </button>
      <button
        ref="cameraEl"
        type="button"
        class="lg-lock__corner lg-glass lg-interactive"
        :class="{ 'is-bounce': bounce === 'camera', 'is-pressed': cameraPress.pressed.value }"
        :aria-label="text.camera"
        v-on="cameraPress.on"
        @pointerdown="holds.camera.down"
        @pointermove="holds.camera.move"
        @pointerup="holds.camera.end"
        @pointercancel="holds.camera.end"
        @pointerleave="holds.camera.end"
        @contextmenu.prevent
        @click="corner($event, 'camera')"
      >
        <IconCamera />
      </button>
    </div>
  </section>
</template>
