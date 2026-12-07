<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { attachPull, type PullController } from '@bitoflab/liquid-glass-core'
import { useSurface } from '../composables/context'

/**
 * Pull to refresh, as SwiftUI `refreshable`. Drag the content down at the top:
 * the activity indicator draws its spokes, and past the threshold the release
 * starts the refresh. Bind `@refresh` to a function that returns a promise:
 * the indicator spins until it settles.
 *
 * It uses the surface's scroller, or the nearest scrolling box, or the page.
 * Only touch input pulls. Call `refresh()` on the component to start it from code.
 */
const props = withDefaults(
  defineProps<{
    /** Bound with `@refresh`. The component waits for the promise it returns. */
    onRefresh?: () => unknown
    disabled?: boolean
    /** The pull distance that starts a refresh, in px. */
    threshold?: number
    /** Read out while the refresh runs. */
    label?: string
  }>(),
  { disabled: false, threshold: 80, label: 'Refreshing' },
)

const { scroller } = useSurface()
const root = ref<HTMLElement | null>(null)
const refreshing = ref(false)
const SPOKES = 8

let pull: PullController | null = null
onMounted(() => {
  pull = attachPull(root.value!, () => scroller.value, {
    onRefresh: async () => {
      refreshing.value = true
      try {
        await props.onRefresh?.()
      } finally {
        refreshing.value = false
      }
    },
    disabled: () => props.disabled,
    threshold: () => props.threshold,
  })
})
onBeforeUnmount(() => pull?.destroy())

defineExpose({ refresh: () => pull?.refresh() ?? Promise.resolve() })
</script>

<template>
  <div ref="root" class="lg-refresh" :aria-busy="refreshing">
    <div class="lg-refresh__indicator" aria-hidden="true">
      <span class="lg-spinner lg-refresh__spinner">
        <svg viewBox="0 0 24 24">
          <line
            v-for="i in SPOKES"
            :key="i"
            x1="12"
            y1="2.6"
            x2="12"
            y2="7.4"
            :transform="`rotate(${(i - 1) * (360 / SPOKES)} 12 12)`"
            :style="{ '--i': i - 1, animationDelay: `${(i - 1 - SPOKES) / SPOKES}s` }"
          />
        </svg>
      </span>
    </div>
    <div class="lg-refresh__content"><slot /></div>
    <span class="lg-refresh__status" role="status">{{ refreshing ? label : '' }}</span>
  </div>
</template>
