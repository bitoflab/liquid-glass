<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import { POWER_OFF_LABELS, focusBack, focusOverlay, holdPageScroll, keysFor, type PowerOffLabels } from '@bitoflab/liquid-glass-core'
import { scrimDim, useGlass } from '../composables/useGlass'
import { useSurface } from '../composables/context'
import { usePress } from '../composables/usePress'
import { IconMedical, IconPower, IconXmark } from '../icons'
import GlassSlideToConfirm from './GlassSlideToConfirm.vue'

/**
 * The iOS power-off screen. The page dims and blurs. A "slide to power off"
 * slider is at the top, the Medical ID and Emergency SOS sliders are lower
 * (with `medical-id` and `sos`), and a round glass Cancel button is at the
 * bottom. Each slider and Cancel close the screen. Escape is Cancel.
 */
const props = withDefaults(
  defineProps<{
    /** Shows the Medical ID slider. */
    medicalId?: boolean
    /** Shows the Emergency SOS slider. */
    sos?: boolean
    labels?: Partial<PowerOffLabels>
  }>(),
  { medicalId: false, sos: false },
)
/** The screen shows. Each slider and Cancel set it to false. */
const open = defineModel<boolean>('open', { default: false })
const emit = defineEmits<{
  /** The power-off slider reached the end. */
  'power-off': []
  /** The Medical ID slider reached the end. */
  'medical-id': []
  /** The Emergency SOS slider reached the end. */
  sos: []
  /** Cancel was pressed, or Escape. */
  cancel: []
}>()

const text = computed<PowerOffLabels>(() => ({ ...POWER_OFF_LABELS, ...props.labels }))
function finish(event: 'power-off' | 'medical-id' | 'sos' | 'cancel') {
  if (!open.value) return
  // A typed emit needs a literal event name: call each one.
  if (event === 'power-off') emit('power-off')
  else if (event === 'medical-id') emit('medical-id')
  else if (event === 'sos') emit('sos')
  else emit('cancel')
  open.value = false
}

// ————— Focus, Escape, page scroll —————
const { overlay, inSurface } = useSurface()
const screen = ref<HTMLElement | null>(null)
const scrim = ref<HTMLElement | null>(null)
let back: HTMLElement | null = null
let release: (() => void) | null = null
function esc(e: KeyboardEvent) {
  if (e.key === 'Escape' && keysFor(screen.value)) {
    e.preventDefault()
    finish('cancel')
  }
}
watch(
  open,
  (v) => {
    release?.()
    release = null
    if (v) {
      back = document.activeElement as HTMLElement | null
      document.addEventListener('keydown', esc)
      release = holdPageScroll(() => [screen.value, scrim.value])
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

const circle = ref<HTMLElement | null>(null)
// The backdrop raster has no scrim: the glass gets its colour, so it shows the dimmed page.
const dim = () => scrimDim(scrim.value)
useGlass(circle, () => ({ material: 'regular', dim: dim() }))
const cancelPress = usePress()
</script>

<template>
  <Teleport :to="overlay" defer>
    <div class="lg-layer" :class="{ 'lg-layer--fixed': !inSurface }">
      <Transition name="lg-fade">
        <div v-if="open" ref="scrim" class="lg-scrim lg-power__scrim" aria-hidden="true" />
      </Transition>
      <Transition name="lg-power">
        <section v-if="open" ref="screen" class="lg-power" role="dialog" aria-modal="true" :aria-label="text.title" tabindex="-1">
          <div class="lg-power__top">
            <GlassSlideToConfirm :dim="dim" class="lg-power__slide lg-power__slide--off" :label="text.powerOff" tint="#ffffff" @confirm="finish('power-off')">
              <template #icon><IconPower /></template>
            </GlassSlideToConfirm>
          </div>
          <div v-if="medicalId || sos" class="lg-power__middle">
            <GlassSlideToConfirm :dim="dim" v-if="medicalId" class="lg-power__slide lg-power__slide--medical" :label="text.medicalId" tint="#ffffff" @confirm="finish('medical-id')">
              <template #icon><IconMedical /></template>
            </GlassSlideToConfirm>
            <GlassSlideToConfirm :dim="dim" v-if="sos" class="lg-power__slide lg-power__slide--sos" :label="text.sos" tint="#ff3b30" @confirm="finish('sos')">
              <template #icon><span class="lg-power__sos">SOS</span></template>
            </GlassSlideToConfirm>
          </div>
          <div class="lg-power__bottom">
            <button type="button" class="lg-power__cancel" :class="{ 'is-pressed': cancelPress.pressed.value }" v-on="cancelPress.on" @click="finish('cancel')">
              <span ref="circle" class="lg-power__circle lg-glass" aria-hidden="true"><IconXmark /></span>
              <span class="lg-power__label">{{ text.cancel }}</span>
            </button>
          </div>
        </section>
      </Transition>
    </div>
  </Teleport>
</template>
