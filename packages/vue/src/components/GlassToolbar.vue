<script setup lang="ts">
/** A row of glass buttons and groups, at the top or bottom of a screen. */
withDefaults(defineProps<{ placement?: 'top' | 'bottom'; edge?: boolean; label?: string }>(), { placement: 'bottom', edge: true })
</script>

<template>
  <div class="lg-toolbar" :class="[`lg-toolbar--${placement}`, edge ? `lg-edge-${placement}` : '']" role="toolbar" :aria-label="label">
    <slot />
  </div>
</template>
