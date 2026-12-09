<script setup lang="ts">
/**
 * The bottom bar of a product page: a glass capsule with small icon actions
 * (GlassActionBarIcon) and one or more big buttons (GlassActionBarButton).
 * Buttons that come one after the other join as one split capsule.
 */
import { ref } from 'vue'
import { useGlass } from '../composables/useGlass'

withDefaults(
  defineProps<{
    /** Adds the bottom safe area under the bar, for the home indicator. */
    safeAreaInsetBottom?: boolean
    /** The accessible name of the bar. */
    label?: string
  }>(),
  { safeAreaInsetBottom: true },
)

const bar = ref<HTMLElement | null>(null)
useGlass(bar, { material: 'regular' })
</script>

<template>
  <div class="lg-actionbar" :class="{ 'is-safe-area': safeAreaInsetBottom }">
    <div ref="bar" class="lg-actionbar__bar lg-glass" role="group" :aria-label="label">
      <slot />
    </div>
  </div>
</template>
