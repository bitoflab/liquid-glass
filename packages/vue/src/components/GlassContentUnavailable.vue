<script setup lang="ts">
import { computed } from 'vue'
import { IconSearch } from '../icons'

/**
 * An empty state, as SwiftUI `ContentUnavailableView`: an icon, a title, a
 * description and actions, in the centre of the space it fills. With
 * `search` it is the search version: "No Results for “…”" (an empty
 * search gives "No Results").
 *
 * Slots: `icon`, `actions`, default (in place of `description`).
 */
const props = withDefaults(
  defineProps<{
    title?: string
    description?: string
    /** The search text. Gives the search version of the title, icon and description. */
    search?: string
  }>(),
  {},
)
const heading = computed(() => props.title ?? (props.search !== undefined ? (props.search.trim() ? `No Results for “${props.search}”` : 'No Results') : ''))
const text = computed(() => props.description ?? (props.search !== undefined ? 'Check the spelling or try a new search.' : ''))
</script>

<template>
  <div class="lg-unavailable" role="status">
    <span v-if="$slots.icon || search !== undefined" class="lg-unavailable__icon" aria-hidden="true">
      <slot name="icon"><IconSearch /></slot>
    </span>
    <p v-if="heading" class="lg-unavailable__title">{{ heading }}</p>
    <div v-if="text || $slots.default" class="lg-unavailable__description"><slot>{{ text }}</slot></div>
    <div v-if="$slots.actions" class="lg-unavailable__actions"><slot name="actions" /></div>
  </div>
</template>
