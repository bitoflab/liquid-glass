<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, useId, watch } from 'vue'
import { REVIEW_PROMPT_LABELS, REVIEW_STARS, capture, focusBack, focusOverlay, holdPageScroll, keysFor, ratingKey, starAt, type ReviewPromptLabels } from '@bitoflab/liquid-glass-core'
import { scrimDim, useGlass } from '../composables/useGlass'
import { useSurface } from '../composables/context'
import { IconStar, IconStarFill } from '../icons'
import GlassAppIcon from './GlassAppIcon.vue'
import GlassButton from './GlassButton.vue'

/**
 * The system rating alert, as `requestReview()` shows it: the app icon,
 * "Enjoying <app>?", a message, five stars and Not Now / Submit. A tap on a
 * star, or a drag across the stars, sets the rating. It uses the alert
 * look of GlassAlert.
 *
 * Slots: `icon` (in place of the `icon` picture).
 */
const props = withDefaults(
  defineProps<{
    /** The app name in the title. */
    app?: string
    /** The URL of the app icon picture. */
    icon?: string
    /** The title. Defaults to `labels.title(app)`. */
    title?: string
    /** The text under the title. Defaults to `labels.message`. */
    message?: string
    /** The colour of the stars. Any CSS colour. */
    tint?: string
    labels?: Partial<ReviewPromptLabels>
  }>(),
  { app: '', tint: 'var(--lg-accent)' },
)
const open = defineModel<boolean>('open', { default: false })
/** The stars, 0 to 5. 0: no star yet. */
const rating = defineModel<number>('rating', { default: 0 })
const emit = defineEmits<{
  /** Submit was pressed. The prompt closes. */
  submit: [rating: number]
  /** Not Now was pressed, or Escape. The prompt closes. */
  dismiss: []
}>()

const text = computed<ReviewPromptLabels>(() => ({ ...REVIEW_PROMPT_LABELS, ...props.labels }))
const uid = useId()
const titleId = `${uid}-title`
const messageId = `${uid}-message`

const { overlay, inSurface } = useSurface()
const box = ref<HTMLElement | null>(null)
const scrim = ref<HTMLElement | null>(null)
const row = ref<HTMLElement | null>(null)
// The backdrop raster has no scrim: pass its colour, so the glass shows the dimmed page.
useGlass(box, () => ({ material: 'thick', dim: scrimDim(scrim.value) }))

function submit() {
  if (!rating.value) return
  emit('submit', rating.value)
  open.value = false
}
function dismiss() {
  emit('dismiss')
  open.value = false
}

// ————— Stars: a tap, a drag across, or the arrow keys —————

const dragging = ref(false)
const stars = () => row.value?.querySelectorAll('.lg-review__star') ?? []
function rate(n: number, focus = false) {
  rating.value = Math.min(REVIEW_STARS, Math.max(1, n))
  if (focus) nextTick(() => (stars()[rating.value - 1] as HTMLElement | undefined)?.focus({ preventScroll: true }))
}
function down(e: PointerEvent) {
  if (e.button !== 0) return
  capture(e)
  dragging.value = true
  rate(starAt(stars(), e.clientX))
}
function move(e: PointerEvent) {
  if (dragging.value) rate(starAt(stars(), e.clientX))
}
function up() {
  dragging.value = false
}
function key(e: KeyboardEvent) {
  const rtl = !!row.value && getComputedStyle(row.value).direction === 'rtl'
  const n = ratingKey(rating.value, e.key, rtl)
  if (n === null) return
  e.preventDefault()
  rate(n, true)
}

// ————— Focus, Escape, page scroll —————

let back: HTMLElement | null = null
let release: (() => void) | null = null
function esc(e: KeyboardEvent) {
  if (e.key !== 'Escape' || !keysFor(box.value)) return
  e.preventDefault()
  dismiss()
}
watch(
  open,
  (v) => {
    release?.()
    release = null
    if (v) {
      const a = document.activeElement as HTMLElement | null
      if (!box.value?.contains(a)) back = a
      document.addEventListener('keydown', esc)
      release = holdPageScroll(() => [scrim.value, box.value])
      return
    }
    document.removeEventListener('keydown', esc)
    const el = back
    back = null
    // Give the focus back only when it is in the closing prompt, or nowhere.
    const a = document.activeElement
    if (el?.isConnected && el !== document.body && (!a || a === document.body || box.value?.contains(a))) focusBack(el)
  },
  { immediate: true },
)
// The focus goes to the stars when the prompt is on screen: the chosen star, or the first.
watch(box, (el) => el && open.value && focusOverlay(el), { flush: 'post' })
onBeforeUnmount(() => {
  document.removeEventListener('keydown', esc)
  release?.()
})
</script>

<template>
  <Teleport :to="overlay" defer>
    <div class="lg-layer lg-layer--center" :class="{ 'lg-layer--fixed': !inSurface }">
      <Transition name="lg-fade">
        <div v-if="open" ref="scrim" class="lg-scrim lg-scrim--alert" />
      </Transition>
      <Transition name="lg-pop">
        <div
          v-if="open"
          ref="box"
          class="lg-glass lg-alert lg-review"
          role="alertdialog"
          aria-modal="true"
          :aria-labelledby="titleId"
          :aria-describedby="messageId"
          tabindex="-1"
        >
          <GlassAppIcon class="lg-review__icon" :src="icon"><slot name="icon" /></GlassAppIcon>
          <h2 :id="titleId" class="lg-alert__title lg-review__title">{{ title ?? text.title(app) }}</h2>
          <p :id="messageId" class="lg-alert__message lg-review__message">{{ message ?? text.message }}</p>
          <div
            ref="row"
            class="lg-review__stars"
            :class="{ 'is-dragging': dragging }"
            :style="{ '--lg-review-tint': tint }"
            role="radiogroup"
            :aria-label="text.stars"
            @pointerdown="down"
            @pointermove="move"
            @pointerup="up"
            @pointercancel="up"
            @keydown="key"
          >
            <button
              v-for="n in REVIEW_STARS"
              :key="n"
              type="button"
              role="radio"
              class="lg-review__star"
              :class="{ 'is-filled': n <= rating }"
              :aria-checked="n === rating"
              :aria-label="text.star(n)"
              :tabindex="n === (rating || 1) ? 0 : -1"
              :data-autofocus="n === (rating || 1) || undefined"
              @click="rate(n)"
            >
              <IconStarFill v-if="n <= rating" />
              <IconStar v-else />
            </button>
          </div>
          <div class="lg-alert__actions">
            <GlassButton class="lg-alert__action" @click="dismiss">{{ text.notNow }}</GlassButton>
            <GlassButton class="lg-alert__action lg-review__submit" :disabled="!rating" @click="submit">{{ text.submit }}</GlassButton>
          </div>
        </div>
      </Transition>
    </div>
  </Teleport>
</template>
