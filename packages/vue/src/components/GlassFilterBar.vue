<script setup lang="ts">
import { nextTick, ref, watch, type Component } from 'vue'
import { filterKey, wake } from '@bitoflab/liquid-glass-core'
import FilterChip from './FilterChip.vue'

export interface FilterItem {
  value: string | number
  label: string
  /** With an icon, a chip shows its label only while it is chosen. */
  icon?: Component
  /** The colour of the chosen chip. Default: the `tint` prop. */
  tint?: string
}

/**
 * A row of glass chips that filter a list, as the categories of Mail on
 * iOS: the chosen chip is tinted and shows its label; the other chips show
 * only their icon. Chips without an icon always show the label. The row
 * scrolls when it is wider than its box.
 *
 * Arrow Left / Right, Home and End choose a chip.
 */
const props = withDefaults(
  defineProps<{
    items: FilterItem[]
    /** The accessible name of the row. */
    label?: string
    /** The colour of the chosen chip. */
    tint?: string
  }>(),
  { tint: '#0a84ff' },
)
const model = defineModel<string | number>()

const root = ref<HTMLElement | null>(null)
const chips = () => [...(root.value?.querySelectorAll<HTMLElement>('.lg-filterbar__chip') ?? [])]
function choose(value: string | number) {
  model.value = value
}
watch(model, () => {
  // The chips change width: keep the glass drawing, and show the chosen chip.
  wake(600)
  nextTick(() => root.value?.querySelector<HTMLElement>('.lg-filterbar__chip.is-selected')?.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' }))
})
function key(e: KeyboardEvent) {
  const i = filterKey(chips(), props.items.findIndex((x) => x.value === model.value), e.key, getComputedStyle(root.value!).direction === 'rtl')
  if (i < 0) return
  e.preventDefault()
  choose(props.items[i].value)
  nextTick(() => chips()[i]?.focus())
}
</script>

<template>
  <div ref="root" class="lg-filterbar" role="radiogroup" :aria-label="label" @keydown="key">
    <FilterChip
      v-for="(item, i) in items"
      :key="item.value"
      :label="item.label"
      :icon="item.icon"
      :tint="item.tint ?? tint"
      :selected="item.value === model"
      :tabindex="item.value === model || (i === 0 && !items.some((x) => x.value === model)) ? 0 : -1"
      @click="choose(item.value)"
    />
  </div>
</template>
