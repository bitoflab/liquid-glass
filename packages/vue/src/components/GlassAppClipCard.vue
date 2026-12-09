<script setup lang="ts">
import { computed, onBeforeUnmount, ref, useId, watch } from 'vue'
import { APP_CLIP_LABELS, dragToDismiss, focusBack, focusOverlay, holdPageScroll, keysFor, type AppClipLabels } from '@bitoflab/liquid-glass-core'
import { scrimDim, useGlass } from '../composables/useGlass'
import { useSurface } from '../composables/context'
import { IconInfo, IconXmark } from '../icons'
import GlassButton from './GlassButton.vue'

/**
 * The App Clip card: a glass card from the bottom edge with a header
 * picture, the title and the subtitle of the clip, a big Open button, and
 * the app name with an "App Clip" label and an Info button.
 *
 * Open fires `open-clip` and closes the card. A drag down, the close
 * button, a press on the dimmed page or Escape closes it.
 *
 * Slots: `image` (in place of the `image` picture).
 */
const props = withDefaults(
  defineProps<{
    title: string
    subtitle?: string
    /** The URL of the header picture. */
    image?: string
    /** The name of the app that the clip belongs to. */
    app?: string
    /** The text of the main button, such as "View" or "Play". Defaults to `labels.open`. */
    action?: string
    /** The colour of the main button. Any CSS colour. */
    tint?: string
    labels?: Partial<AppClipLabels>
  }>(),
  { tint: '#0a84ff' },
)
const open = defineModel<boolean>('open', { default: false })
const emit = defineEmits<{
  /** The main button was pressed. The card closes. */
  'open-clip': []
  /** The Info button was pressed. */
  info: []
}>()

const text = computed<AppClipLabels>(() => ({ ...APP_CLIP_LABELS, ...props.labels }))
const titleId = `${useId()}-title`

const { overlay, inSurface } = useSurface()
const card = ref<HTMLElement | null>(null)
const scrim = ref<HTMLElement | null>(null)
// The backdrop raster has no scrim: pass its colour, so the glass shows the dimmed page.
useGlass(card, () => ({ material: 'thick', dim: scrimDim(scrim.value) }))

function openClip() {
  emit('open-clip')
  open.value = false
}

// ————— Drag down to close —————

const dy = ref(0)
let undrag: (() => void) | null = null
watch(
  card,
  (el) => {
    undrag?.()
    undrag = el
      ? dragToDismiss(el, null, {
          enabled: () => true,
          move: (d) => (dy.value = d),
          end: (d) => {
            dy.value = 0
            if (d > 100) open.value = false
          },
        })
      : null
  },
  { flush: 'post' },
)
const style = computed(() => (dy.value ? { transform: `translateY(${dy.value}px)`, transition: 'none' } : undefined))

// ————— Focus, Escape, page scroll —————

let back: HTMLElement | null = null
let release: (() => void) | null = null
function esc(e: KeyboardEvent) {
  if (e.key !== 'Escape' || !keysFor(card.value)) return
  e.preventDefault()
  open.value = false
}
watch(
  open,
  (v) => {
    release?.()
    release = null
    if (v) {
      const a = document.activeElement as HTMLElement | null
      if (!card.value?.contains(a)) back = a
      document.addEventListener('keydown', esc)
      release = holdPageScroll(() => [scrim.value, card.value])
      return
    }
    document.removeEventListener('keydown', esc)
    const el = back
    back = null
    // Give the focus back only when it is in the closing card, or nowhere.
    const a = document.activeElement
    if (el?.isConnected && el !== document.body && (!a || a === document.body || card.value?.contains(a))) focusBack(el)
  },
  { immediate: true },
)
// The main button takes the focus when the card is on screen.
watch(card, (el) => el && open.value && focusOverlay(el), { flush: 'post' })
onBeforeUnmount(() => {
  document.removeEventListener('keydown', esc)
  release?.()
  undrag?.()
})
</script>

<template>
  <Teleport :to="overlay" defer>
    <div class="lg-layer" :class="{ 'lg-layer--fixed': !inSurface }">
      <Transition name="lg-fade">
        <div v-if="open" ref="scrim" class="lg-scrim" @click="open = false" />
      </Transition>
      <Transition name="lg-sheet">
        <section v-if="open" ref="card" class="lg-glass lg-sheet lg-appclip" :style="style" role="dialog" aria-modal="true" :aria-labelledby="titleId" tabindex="-1">
          <div class="lg-appclip__media">
            <slot name="image"><img v-if="image" :src="image" alt="" draggable="false" /></slot>
          </div>
          <button type="button" class="lg-appclip__close" :aria-label="text.close" @click="open = false"><IconXmark /></button>
          <div class="lg-appclip__body">
            <h2 :id="titleId" class="lg-appclip__title">{{ title }}</h2>
            <p v-if="subtitle" class="lg-appclip__subtitle">{{ subtitle }}</p>
            <GlassButton class="lg-appclip__action" variant="prominent" size="lg" :tint="tint" data-autofocus @click="openClip">{{ action ?? text.open }}</GlassButton>
          </div>
          <div class="lg-appclip__footer">
            <span class="lg-appclip__app">
              <span v-if="app" class="lg-appclip__name">{{ app }}</span>
              <span class="lg-appclip__label">{{ text.clip }}</span>
            </span>
            <button type="button" class="lg-appclip__info" :aria-label="text.info" @click="emit('info')"><IconInfo /></button>
          </div>
        </section>
      </Transition>
    </div>
  </Teleport>
</template>
