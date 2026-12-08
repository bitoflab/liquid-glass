<script setup lang="ts">
import { inject, onBeforeUnmount, ref, useId, watch } from 'vue'
import { attachReorder, type ReorderController } from '@bitoflab/liquid-glass-core'
import { LIST_EDIT_KEY } from '../composables/context'

/**
 * One card of rows in a GlassList, with an optional header and footer.
 * In edit mode, a drag on the handle of a `movable` row fires `move`.
 */
defineProps<{
  header?: string
  footer?: string
}>()
const emit = defineEmits<{
  /** A row moved from index `from` to index `to` (its index after the move). Change the order of your data. */
  move: [from: number, to: number]
}>()
const id = useId()
const editing = inject(LIST_EDIT_KEY, ref(false))
const card = ref<HTMLElement | null>(null)

let reorder: ReorderController | null = null
watch(
  [card, editing],
  ([el, on]) => {
    reorder?.destroy()
    reorder = null
    if (el && on) reorder = attachReorder(el, { onMove: (from, to) => emit('move', from, to) })
  },
  { flush: 'post', immediate: true },
)
onBeforeUnmount(() => reorder?.destroy())
</script>

<template>
  <section class="lg-list-section" :aria-labelledby="header || $slots.header ? id : undefined">
    <div v-if="header || $slots.header" :id="id" class="lg-list-section__header">
      <slot name="header">{{ header }}</slot>
    </div>
    <div ref="card" class="lg-list-section__card" role="list">
      <slot />
    </div>
    <div v-if="footer || $slots.footer" class="lg-list-section__footer">
      <slot name="footer">{{ footer }}</slot>
    </div>
  </section>
</template>
