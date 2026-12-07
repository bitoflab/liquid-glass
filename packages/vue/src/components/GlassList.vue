<script setup lang="ts">
/**
 * An iOS inset grouped list, as in Settings or a SwiftUI Form. Put
 * GlassListSection elements in it. The cards are solid, not glass: on iOS,
 * glass is for controls that float above the content, and a list is content.
 */
withDefaults(
  defineProps<{
    /** Paints the grouped background (light grey, or black in dark mode). */
    background?: boolean
    as?: string
  }>(),
  { background: true, as: 'div' },
)
</script>

<template>
  <component :is="as" class="lg-list" :class="{ 'lg-list--bare': !background }">
    <slot />
  </component>
</template>
