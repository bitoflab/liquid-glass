<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { pageAt, scrollToPage, trackPages } from '@bitoflab/liquid-glass-core'
import GlassPageControl from './GlassPageControl.vue'

/**
 * A row of pages or cards that you swipe, as a paged TabView or a scroll view
 * that snaps to each card. Each child of the default slot is one page.
 *
 * - `layout="page"`: each child is as wide as the carousel, less `inset`.
 * - `layout="free"`: each child keeps its own width; the row snaps to the
 *   start of a child, and the next one peeks in.
 *
 * `v-model` is the index of the page in place, from 0.
 */
const props = withDefaults(
  defineProps<{
    layout?: 'page' | 'free'
    /** Space before the first and after the last child, in px. The snap position is at this distance from the edge. */
    inset?: number
    /** Space between the children, in px. */
    gap?: number
    /** Page dots at the bottom: `plain`, in a `glass` capsule, or `none`. */
    pageControl?: 'plain' | 'glass' | 'none'
    /** Accessible name, such as "Featured". */
    label?: string
  }>(),
  { layout: 'page', inset: 0, gap: 0, pageControl: 'plain' },
)
const model = defineModel<number>({ default: 0 })

const track = ref<HTMLElement | null>(null)
const count = ref(0)
let stop: (() => void) | null = null

onMounted(() => {
  const t = track.value
  if (!t) return
  stop = trackPages(
    t,
    (i) => i !== model.value && (model.value = i),
    (n) => (count.value = n),
  )
  nextTick(() => scrollToPage(t, model.value, false))
})
onBeforeUnmount(() => stop?.())
// A change from outside scrolls to the page. A change from the scroll is already there.
// After render: a page added in the same tick is there to scroll to.
watch(model, (i) => track.value && i !== pageAt(track.value) && scrollToPage(track.value, i), { flush: 'post' })

// The model moves at once, so quick presses count from the page they go to.
function go(i: number) {
  model.value = Math.max(0, Math.min(count.value - 1, i))
}
function onKey(e: KeyboardEvent) {
  if (e.target !== track.value) return
  const step = { ArrowLeft: -1, ArrowRight: 1 }[e.key]
  if (step) go(model.value + step)
  else if (e.key === 'Home') go(0)
  else if (e.key === 'End') go(count.value - 1)
  else return
  e.preventDefault()
}
</script>

<template>
  <div
    class="lg-carousel"
    :class="[`lg-carousel--${layout}`, { 'has-dots': pageControl !== 'none' && count > 1 }]"
    :style="{ '--lg-inset': `${inset}px`, '--lg-gap': `${gap}px` }"
    role="region"
    aria-roledescription="carousel"
    :aria-label="label"
  >
    <div ref="track" class="lg-carousel__track" tabindex="0" @keydown="onKey">
      <slot />
    </div>
    <GlassPageControl
      v-if="pageControl !== 'none' && count > 1"
      class="lg-carousel__dots"
      :count="count"
      :model-value="model"
      :background="pageControl === 'glass'"
      :label="label"
      @update:model-value="go"
    />
  </div>
</template>
