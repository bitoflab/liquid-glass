<script setup lang="ts">
import { onBeforeUnmount, onMounted, provide, ref, watch } from 'vue'
import { scrollStackTo, stackPage, trackStack } from '@bitoflab/liquid-glass-core'
import { useGlass } from '../composables/useGlass'
import { WIDGET_STACK_KEY } from '../composables/context'

/**
 * A Smart Stack: widgets of one size on top of each other. A vertical swipe,
 * the wheel or Arrow Up / Arrow Down shows the next one. Page dots show while
 * it moves. Each GlassWidget in the default slot is one page.
 *
 * `v-model` is the index of the widget in view, from 0.
 */
const props = withDefaults(
  defineProps<{
    size?: 'small' | 'medium' | 'large'
    material?: 'regular' | 'clear'
    /** The name under the stack, and its accessible name. */
    label?: string
  }>(),
  { size: 'small', material: 'regular' },
)
const index = defineModel<number>({ default: 0 })
provide(WIDGET_STACK_KEY, true)

const root = ref<HTMLElement | null>(null)
const track = ref<HTMLElement | null>(null)
useGlass(root, () => ({ material: props.material }))
const count = ref(0)
const dots = ref(false)
let hide = 0

let stop: (() => void) | undefined
onMounted(() => {
  const t = track.value!
  scrollStackTo(t, index.value, false)
  stop = trackStack(t, {
    onPage: (i) => (index.value = i),
    onScroll: () => {
      dots.value = true
      clearTimeout(hide)
      hide = window.setTimeout(() => (dots.value = false), 1200)
    },
    onCount: (n) => (count.value = n),
  })
})
onBeforeUnmount(() => {
  stop?.()
  clearTimeout(hide)
})
watch(index, (i) => {
  const t = track.value
  if (t && stackPage(t) !== i) scrollStackTo(t, i)
})

function key(e: KeyboardEvent) {
  const last = count.value - 1
  const to =
    e.key === 'ArrowDown' || e.key === 'PageDown' ? index.value + 1
    : e.key === 'ArrowUp' || e.key === 'PageUp' ? index.value - 1
    : e.key === 'Home' ? 0
    : e.key === 'End' ? last
    : null
  if (to === null) return
  e.preventDefault()
  index.value = Math.max(0, Math.min(last, to))
}
</script>

<template>
  <div
    ref="root"
    class="lg-widget lg-wstack lg-glass"
    :class="[`lg-widget--${size}`, { 'lg-m-clear': material === 'clear' }]"
    role="region"
    aria-roledescription="stack"
    :aria-label="label"
    tabindex="0"
    @keydown="key"
  >
    <div ref="track" class="lg-wstack__track"><slot /></div>
    <div v-if="count > 1" class="lg-wstack__dots" :class="{ 'is-visible': dots }" aria-hidden="true">
      <span v-for="i in count" :key="i" class="lg-wstack__dot" :class="{ 'is-current': i - 1 === index }" />
    </div>
    <span v-if="label" class="lg-widget__label">{{ label }}</span>
  </div>
</template>
