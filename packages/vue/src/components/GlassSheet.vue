<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { scrimDim, useGlass } from '../composables/useGlass'
import { capture, holdPageScroll } from '@bitoflab/liquid-glass-core'
import { useSurface } from '../composables/context'

type Detent = 'medium' | 'large'
const props = withDefaults(defineProps<{ detents?: Detent[]; dismissible?: boolean; label?: string }>(), {
  detents: () => ['medium', 'large'],
  dismissible: true,
})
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
function down(e: PointerEvent) {
  if (e.button !== 0) return
  capture(e)
  dragging.value = true
  startY = e.clientY
}
function move(e: PointerEvent) {
  if (!dragging.value) return
  const d = e.clientY - startY
  // Pulling up past the top detent resists.
  dy.value = d < 0 && (detent.value === 'large' || !props.detents.includes('large')) ? d / 4 : d
}
function up() {
  if (!dragging.value) return
  dragging.value = false
  const d = dy.value
  dy.value = 0
  if (d > 110) {
    if (detent.value === 'large' && props.detents.includes('medium')) detent.value = 'medium'
    else if (props.dismissible) open.value = false
  } else if (d < -60 && detent.value === 'medium' && props.detents.includes('large')) detent.value = 'large'
}
const style = computed(() => (dy.value ? { transform: `translateY(${dy.value}px)`, transition: 'none' } : undefined))

function esc(e: KeyboardEvent) {
  if (e.key === 'Escape' && props.dismissible) open.value = false
}
watch(open, (v) => (v ? document.addEventListener('keydown', esc) : document.removeEventListener('keydown', esc)), { immediate: true })
watch(open, (v) => v && !props.detents.includes(detent.value) && (detent.value = props.detents[0]))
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
onBeforeUnmount(() => {
  document.removeEventListener('keydown', esc)
  release?.()
})
</script>

<template>
  <Teleport :to="overlay" defer>
    <div class="lg-layer" :class="{ 'lg-layer--fixed': !inSurface }">
      <Transition name="lg-fade">
        <div v-if="open" ref="scrim" class="lg-scrim" @click="dismissible && (open = false)" />
      </Transition>
      <Transition name="lg-sheet">
        <section v-if="open" ref="sheet" class="lg-glass lg-sheet" :class="`lg-sheet--${detent}`" :style="style" role="dialog" aria-modal="true" :aria-label="label">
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
