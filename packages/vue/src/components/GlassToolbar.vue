<script setup lang="ts">
import { computed, ref } from 'vue'
import { useScrollEdges } from '../composables/useScrollEdges'

/**
 * A row of glass buttons and groups, at the top or bottom of a screen.
 * Content that scrolls under it fades into a soft blur (the scroll edge effect).
 */
const props = withDefaults(defineProps<{ placement?: 'top' | 'bottom'; edge?: boolean; label?: string }>(), { placement: 'bottom', edge: true })

const el = ref<HTMLElement | null>(null)
const { tracking, top, bottom } = useScrollEdges(el, () => props.edge)
const under = computed(() => !tracking.value || (props.placement === 'top' ? top.value : bottom.value))
</script>

<template>
  <div
    ref="el"
    class="lg-toolbar"
    :class="[`lg-toolbar--${placement}`, edge ? `lg-edge-${placement} lg-edge-auto` : '', { 'is-under': edge && under }]"
    role="toolbar"
    :aria-label="label"
  >
    <slot />
  </div>
</template>
