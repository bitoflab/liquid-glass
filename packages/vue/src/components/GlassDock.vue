<script setup lang="ts">
import { provide, ref } from 'vue'
import { useGlass } from '../composables/useGlass'
import { APP_ICON_KEY } from '../composables/context'

/**
 * The Home Screen Dock: one glass row of app icons, without their names.
 * Put GlassAppIcon (or GlassFolder) elements in it. Place it at the bottom
 * of the Home Screen yourself, for example 16 px from the edges.
 * Set `--lg-dock-gap` to change the space between the icons (24 px).
 *
 * Slots: default (the icons).
 */
const props = withDefaults(
  defineProps<{
    /** `regular` glass, or `clear` glass that shows more of the wallpaper. */
    material?: 'regular' | 'clear'
    /** The accessible name of the Dock. */
    label?: string
  }>(),
  { material: 'regular', label: 'Dock' },
)
provide(APP_ICON_KEY, 'dock')
const el = ref<HTMLElement | null>(null)
useGlass(el, () => ({ material: props.material }))
</script>

<template>
  <div ref="el" class="lg-glass lg-dock" :class="{ 'lg-m-clear': material === 'clear' }" role="group" :aria-label="label">
    <slot />
  </div>
</template>
