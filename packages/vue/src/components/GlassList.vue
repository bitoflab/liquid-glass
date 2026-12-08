<script setup lang="ts">
/**
 * An iOS inset grouped list, as in Settings or a SwiftUI Form. Put
 * GlassListSection elements in it. The cards are solid, not glass: on iOS,
 * glass is for controls that float above the content, and a list is content.
 *
 * With `editing`, rows with `deletable` show a delete control and rows with
 * `movable` show a reorder handle (as SwiftUI edit mode).
 */
import { computed, provide } from 'vue'
import { LIST_EDIT_KEY } from '../composables/context'

const props = withDefaults(
  defineProps<{
    /** Paints the grouped background (light grey, or black in dark mode). */
    background?: boolean
    /** Edit mode: delete controls and reorder handles show. */
    editing?: boolean
    as?: string
  }>(),
  { background: true, editing: false, as: 'div' },
)
provide(
  LIST_EDIT_KEY,
  computed(() => props.editing),
)
</script>

<template>
  <component :is="as" class="lg-list" :class="{ 'lg-list--bare': !background, 'is-editing': editing }">
    <slot />
  </component>
</template>
