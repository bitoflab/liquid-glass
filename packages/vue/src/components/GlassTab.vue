<script setup lang="ts">
/**
 * One tab of a GlassTabs. The default slot is the content of its panel, and
 * the `#title` slot replaces the title text. GlassTabs reads the props and
 * draws the title; use GlassTab only inside GlassTabs.
 */
defineOptions({ name: 'GlassTab', inheritAttrs: false })
defineProps<{
  /** The text of the tab in the header. */
  title?: string
  /** The value of the tab in `v-model`. Default: the index of the tab, from 0. */
  name?: string | number
  /** A count on the title, as on `GlassBadge`. */
  badge?: number | string
  /** A small red dot on the title. */
  dot?: boolean
  /** The tab cannot be chosen. */
  disabled?: boolean
}>()
defineSlots<{ default?: () => unknown; title?: () => unknown }>()
</script>

<template>
  <slot />
</template>
