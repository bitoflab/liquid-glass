<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, useId, watch } from 'vue'
import { ALARM_LABELS, clockTime, countdown, focusBack, focusOverlay, formatCountdown, holdPageScroll, keysFor, msToNextMinute, type AlarmLabels } from '@bitoflab/liquid-glass-core'
import { scrimDim, useGlass } from '../composables/useGlass'
import { useSurface } from '../composables/context'
import { usePress } from '../composables/usePress'
import { IconAlarm, IconXmark } from '../icons'
import GlassSlideToConfirm from './GlassSlideToConfirm.vue'

/**
 * The iOS 26 alarm alert, as AlarmKit shows it. The full-screen form shows
 * the title and the time large over the dimmed page, a Snooze button and a
 * big Stop button (or a slide to stop). The `banner` form is a glass capsule
 * at the top, for a device that is unlocked.
 *
 * After Snooze, the alarm shows a capsule that counts the snooze time down.
 * At zero it rings again and fires `ring`.
 *
 * Escape does not stop the alarm. It snoozes it, as the side button of an
 * iPhone does. Without Snooze, Escape does nothing.
 */
const props = withDefaults(
  defineProps<{
    /** The alarm title. Defaults to `labels.alarm`. */
    title?: string
    /** The time to show. Default: the time now, which changes at each minute. */
    time?: Date
    /** The locale of the time, such as `en-GB`. Defaults to the browser locale. */
    locale?: string
    /** Overrides the 12- or 24-hour clock of the locale. */
    hour12?: boolean
    /** Shows the compact capsule at the top in place of the full screen. */
    banner?: boolean
    /** `buttons`: a big Stop button. `slide`: a slide to stop. Only the full-screen form. */
    variant?: 'buttons' | 'slide'
    /** The snooze time, in minutes. 0 hides Snooze. */
    snooze?: number
    /** After Snooze, count the snooze time down and ring again at zero. Without it, Snooze closes the alarm. */
    countdown?: boolean
    /** The colour of Snooze and of the alarm icon. Any CSS colour. */
    tint?: string
    labels?: Partial<AlarmLabels>
  }>(),
  { banner: false, variant: 'buttons', snooze: 9, countdown: true, tint: '#ff9f0a', hour12: undefined },
)
/** The alarm shows. Stop sets it to false. */
const open = defineModel<boolean>('open', { default: false })
const emit = defineEmits<{
  /** Stop was pressed. The alarm closes. */
  stop: []
  /** Snooze was pressed, or Escape. It gets the snooze time, in minutes. */
  snooze: [minutes: number]
  /** The snooze time ended. The alarm rings again. */
  ring: []
}>()

const text = computed<AlarmLabels>(() => ({ ...ALARM_LABELS, ...props.labels }))
const name = computed(() => props.title ?? text.value.alarm)
const uid = useId()
const titleId = `${uid}-title`
const timeId = `${uid}-time`

// ————— The time: it changes at each minute —————
const now = ref(new Date())
let minuteTimer = 0
function nextMinute() {
  now.value = new Date()
  minuteTimer = window.setTimeout(nextMinute, msToNextMinute())
}
minuteTimer = window.setTimeout(nextMinute, msToNextMinute())
const timeText = computed(() => clockTime(props.time ?? now.value, props.locale, props.hour12))

// ————— Snooze —————
const snoozed = ref(false)
const left = ref('')
const clock = countdown(
  (ms) => (left.value = formatCountdown(ms)),
  () => {
    snoozed.value = false
    emit('ring')
  },
)
function pressStop() {
  clock.stop()
  snoozed.value = false
  emit('stop')
  open.value = false
}
function pressSnooze() {
  if (props.snooze <= 0 || snoozed.value) return
  emit('snooze', props.snooze)
  if (!props.countdown) {
    open.value = false
    return
  }
  snoozed.value = true
  clock.run(props.snooze * 60_000)
}
watch(open, (v) => {
  if (v) return
  clock.stop()
  snoozed.value = false
})
onBeforeUnmount(() => {
  clock.stop()
  clearTimeout(minuteTimer)
})

// ————— Full screen: focus, Escape, page scroll —————
const { overlay, inSurface } = useSurface()
const full = computed(() => open.value && !props.banner && !snoozed.value)
const capsule = computed(() => open.value && (props.banner || snoozed.value))
const screen = ref<HTMLElement | null>(null)
const scrim = ref<HTMLElement | null>(null)
let back: HTMLElement | null = null
let release: (() => void) | null = null
function esc(e: KeyboardEvent) {
  if (e.key === 'Escape' && keysFor(screen.value)) {
    e.preventDefault()
    pressSnooze()
  }
}
watch(
  full,
  (v) => {
    release?.()
    release = null
    if (v) {
      back = document.activeElement as HTMLElement | null
      document.addEventListener('keydown', esc)
      release = holdPageScroll(() => [screen.value])
      // The screen takes the focus when it mounts: see the watch on `screen`.
    } else {
      document.removeEventListener('keydown', esc)
      const el = back
      back = null
      // Give the focus back only when it is in the closing screen, or nowhere.
      const a = document.activeElement
      if (el && el !== document.body && (!a || a === document.body || screen.value?.contains(a))) nextTick(() => focusBack(el))
    }
  },
  { immediate: true },
)
watch(screen, (el) => el && focusOverlay(el), { flush: 'post' })
onBeforeUnmount(() => {
  document.removeEventListener('keydown', esc)
  release?.()
})
function capsuleKey(e: KeyboardEvent) {
  if (e.key !== 'Escape' || snoozed.value) return
  e.preventDefault()
  pressSnooze()
}

// ————— Glass —————
const snoozeEl = ref<HTMLElement | null>(null)
const stopEl = ref<HTMLElement | null>(null)
const box = ref<HTMLElement | null>(null)
const smallSnooze = ref<HTMLElement | null>(null)
const smallStop = ref<HTMLElement | null>(null)
const dim = () => scrimDim(scrim.value)
useGlass(snoozeEl, () => ({ material: 'tinted', tint: props.tint, dim: dim() }))
useGlass(stopEl, () => ({ material: 'regular', blur: 12, dim: dim() }))
useGlass(box, { material: 'regular' })
useGlass(smallSnooze, () => ({ material: 'tinted', tint: props.tint }))
useGlass(smallStop, { material: 'regular' })
const snoozePress = usePress()
const stopPress = usePress()
</script>

<template>
  <Teleport :to="overlay" defer>
    <div class="lg-layer" :class="{ 'lg-layer--fixed': !inSurface, 'lg-layer--passive': !full }">
      <Transition name="lg-fade">
        <div v-if="full" ref="scrim" class="lg-scrim lg-alarm__scrim" aria-hidden="true" />
      </Transition>
      <Transition name="lg-alarm">
        <section
          v-if="full"
          ref="screen"
          class="lg-alarm"
          :class="`is-${variant}`"
          :style="{ '--lg-alarm-tint': tint }"
          role="alertdialog"
          aria-modal="true"
          :aria-labelledby="titleId"
          :aria-describedby="timeId"
          tabindex="-1"
        >
          <div class="lg-alarm__head">
            <span :id="titleId" class="lg-alarm__title"><IconAlarm /><span>{{ name }}</span></span>
            <span :id="timeId" class="lg-alarm__time">{{ timeText }}</span>
          </div>
          <div class="lg-alarm__actions">
            <button
              v-if="snooze > 0"
              ref="snoozeEl"
              type="button"
              class="lg-alarm__snooze lg-glass lg-interactive"
              :class="{ 'is-pressed': snoozePress.pressed.value }"
              v-on="snoozePress.on"
              @click="pressSnooze"
            >
              <span>{{ text.snooze }}</span>
            </button>
            <button
              v-if="variant === 'buttons'"
              ref="stopEl"
              type="button"
              class="lg-alarm__stop lg-glass lg-interactive"
              :class="{ 'is-pressed': stopPress.pressed.value }"
              v-on="stopPress.on"
              @click="pressStop"
            >
              <span>{{ text.stop }}</span>
            </button>
            <GlassSlideToConfirm v-else class="lg-alarm__slide" :dim="dim" :label="text.slide" tint="#8e8e93" @confirm="pressStop" />
          </div>
        </section>
      </Transition>
      <div v-if="!full" class="lg-banner-layer lg-alarm-layer">
        <div role="alert" class="lg-banner-live">
          <Transition name="lg-banner">
            <div
              v-if="capsule"
              ref="box"
              class="lg-glass lg-alarm-banner"
              :class="{ 'is-snoozed': snoozed }"
              :style="{ '--lg-alarm-tint': tint }"
              role="group"
              :aria-labelledby="titleId"
              @keydown="capsuleKey"
            >
              <span class="lg-alarm-banner__icon" aria-hidden="true"><IconAlarm /></span>
              <span class="lg-alarm-banner__text">
                <span :id="titleId" class="lg-alarm-banner__title">{{ name }}</span>
                <span v-if="snoozed" class="lg-alarm-banner__detail">
                  <span>{{ text.snoozed }}</span> <span role="timer">{{ left }}</span>
                </span>
                <span v-else class="lg-alarm-banner__detail">{{ timeText }}</span>
              </span>
              <button v-if="snooze > 0 && !snoozed" ref="smallSnooze" type="button" class="lg-alarm-banner__snooze lg-glass lg-interactive" @click="pressSnooze">
                <span>{{ text.snooze }}</span>
              </button>
              <button ref="smallStop" type="button" class="lg-alarm-banner__stop lg-glass lg-interactive" :aria-label="text.stop" @click="pressStop">
                <IconXmark />
              </button>
            </div>
          </Transition>
        </div>
      </div>
    </div>
  </Teleport>
</template>
