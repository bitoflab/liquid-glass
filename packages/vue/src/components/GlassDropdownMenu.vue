<script setup lang="ts">
import { provide, ref } from 'vue'
import { useGlass } from '../composables/useGlass'
import { DROPDOWN_KEY } from '../composables/dropdown'

/**
 * A glass bar of filter titles, such as "All Products" and "Sort". Each title
 * is a GlassDropdownItem. A tap on a title opens its panel under the bar (or
 * over it, with `direction="up"`) and dims the content. One panel is open at
 * a time.
 *
 * Slots: default (the GlassDropdownItem children).
 */
const props = withDefaults(
  defineProps<{
    /** The panels open under the bar (`down`) or over it (`up`). */
    direction?: 'down' | 'up'
    /** A dimmed scrim covers the content next to the open panel. */
    scrim?: boolean
    /** A press outside the bar and the panel closes the panel. */
    closeOnClickOutside?: boolean
    /** The colour of the open title and of the chosen option. Any CSS colour. */
    tint?: string
  }>(),
  { direction: 'down', scrim: true, closeOnClickOutside: true },
)

const bar = ref<HTMLElement | null>(null)
const active = ref<string | null>(null)
const switching = ref(false)
useGlass(bar, { material: 'regular' })

function toggle(id: string, show: boolean) {
  if (show) {
    switching.value = active.value !== null && active.value !== id
    active.value = id
  } else if (active.value === id) {
    switching.value = false
    active.value = null
  }
}
/** Closes the open panel. */
function close() {
  switching.value = false
  active.value = null
}

provide(DROPDOWN_KEY, {
  bar,
  active,
  switching,
  direction: () => props.direction,
  scrim: () => props.scrim,
  closeOnClickOutside: () => props.closeOnClickOutside,
  tint: () => props.tint,
  toggle,
})
defineExpose({ close })
</script>

<template>
  <div ref="bar" class="lg-glass lg-dropdown" :class="[`lg-dropdown--${direction}`, { 'is-open': active !== null }]" :style="{ '--lg-dropdown-tint': tint }">
    <slot />
  </div>
</template>
