<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import { scrimDim, useGlass } from '../composables/useGlass'
import { capture, dragBlocked, focusOverlay, holdPageScroll } from '@bitoflab/liquid-glass-core'
import { useSurface } from '../composables/context'

type Detent = 'small' | 'medium' | 'large'
const props = withDefaults(
  defineProps<{
    detents?: Detent[]
    dismissible?: boolean
    label?: string
    /** False: no dimmed page, and the page behind stays in use, as the Maps place card. */
    modal?: boolean
  }>(),
  { detents: () => ['medium', 'large'], dismissible: true, modal: true },
)
/** The detents of the sheet from low to high. */
const steps = computed(() => (['small', 'medium', 'large'] as Detent[]).filter((d) => props.detents.includes(d)))
const open = defineModel<boolean>('open', { default: false })
const detent = defineModel<Detent>('detent', { default: 'medium' })

const { overlay, inSurface } = useSurface()
const sheet = ref<HTMLElement | null>(null)
const scrim = ref<HTMLElement | null>(null)
// The backdrop raster has no scrim: pass its colour, so the glass shows the dimmed page.
useGlass(sheet, () => ({ material: 'thick', dim: scrimDim(scrim.value) }))

const dy = ref(0)
const dragging = ref(false)
let startY = 0
let pressed = false
function down(e: PointerEvent) {
  if (e.button !== 0) return
  pressed = true
  startY = e.clientY
  // Capture at once, so a fast first move off the grabber still drags. A press
  // on a header control is not captured: a captured click goes to the handle.
  if (!dragBlocked(e.target)) capture(e)
}
function move(e: PointerEvent) {
  if (!pressed) return
  const d = e.clientY - startY
  if (!dragging.value) {
    // A press becomes a drag only after a few px: a press on a header button stays a click.
    if (Math.abs(d) < 6) return
    // A press on a header control is captured here.
    capture(e)
    dragging.value = true
  }
  // Pulling up past the top detent resists.
  dy.value = d < 0 && steps.value.indexOf(detent.value) >= steps.value.length - 1 ? d / 4 : d
}
function up() {
  pressed = false
  if (!dragging.value) return
  dragging.value = false
  const d = dy.value
  dy.value = 0
  // Down goes to the next lower detent, or closes the sheet from the lowest one. Up goes one detent higher.
  const i = steps.value.indexOf(detent.value)
  if (d > 110) {
    if (i > 0) detent.value = steps.value[i - 1]
    else if (props.dismissible) open.value = false
  } else if (d < -60 && i >= 0 && i < steps.value.length - 1) detent.value = steps.value[i + 1]
}
const style = computed(() => (dy.value ? { transform: `translateY(${dy.value}px)`, transition: 'none' } : undefined))

function esc(e: KeyboardEvent) {
  if (e.key === 'Escape' && props.dismissible) open.value = false
}
watch(open, (v) => (v ? document.addEventListener('keydown', esc) : document.removeEventListener('keydown', esc)), { immediate: true })
// Also when it mounts open, or the detents change: rest at a detent it has.
watch([open, () => props.detents], ([v]) => v && !props.detents.includes(detent.value) && (detent.value = props.detents[0]), { immediate: true })
// While open, a drag on the sheet or the dimmed page does not scroll the page behind.
let release: (() => void) | null = null
watch(
  open,
  (v) => {
    release?.()
    release = v ? holdPageScroll(() => [scrim.value, sheet.value]) : null
  },
  { immediate: true },
)
// Open: the focus goes into the sheet (an `autofocus` or `data-autofocus` control, else the sheet).
// Close: it goes back to the control that had it.
let back: HTMLElement | null = null
watch(
  open,
  (v) => {
    if (v) {
      back = document.activeElement as HTMLElement | null
      nextTick(() => sheet.value && focusOverlay(sheet.value))
      return
    }
    const a = document.activeElement
    if (back?.isConnected && (!a || a === document.body || sheet.value?.contains(a))) back.focus({ preventScroll: true })
    back = null
  },
  { immediate: true },
)
onBeforeUnmount(() => {
  document.removeEventListener('keydown', esc)
  release?.()
})
</script>

<template>
  <Teleport :to="overlay" defer>
    <div class="lg-layer" :class="{ 'lg-layer--fixed': !inSurface }">
      <Transition name="lg-fade">
        <div v-if="open && modal" ref="scrim" class="lg-scrim" @click="dismissible && (open = false)" />
      </Transition>
      <Transition name="lg-sheet">
        <section v-if="open" ref="sheet" class="lg-glass lg-sheet" :class="`lg-sheet--${detent}`" :style="style" role="dialog" :aria-modal="modal || undefined" :aria-label="label" tabindex="-1">
          <div class="lg-sheet__handle" @pointerdown="down" @pointermove="move" @pointerup="up" @pointercancel="up">
            <span class="lg-sheet__grabber" />
            <slot name="header" />
          </div>
          <div class="lg-sheet__body"><slot /></div>
        </section>
      </Transition>
    </div>
  </Teleport>
</template>
