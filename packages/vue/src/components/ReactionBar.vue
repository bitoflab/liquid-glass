<script setup lang="ts">
/** The glass bar of Tapback reactions. Used by GlassReactionPicker and GlassContextMenu. Not exported. */
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { fitReactions, reactionKey, type ReactionItem, type ReactionLabels } from '@bitoflab/liquid-glass-core'
import { useGlass } from '../composables/useGlass'
import { IconFaceSmile } from '../icons'

const props = defineProps<{
  items: ReactionItem[]
  /** The value of the chosen reaction, or null. */
  selected: string | null
  labels: ReactionLabels
  /** Shows the button for more emoji. */
  more: boolean
  /** The scrim colour under the bar, for the glass. */
  dim?: string | null
}>()
const emit = defineEmits<{ select: [value: string]; more: [] }>()

const bar = ref<HTMLElement | null>(null)
useGlass(bar, () => ({ material: 'regular', dim: props.dim ?? null }))
// Before the parent places the bar: a bar too wide for the layer gets smaller buttons.
onMounted(() => bar.value && fitReactions(bar.value))

// The chosen emoji pops.
const chosen = ref<string | null>(null)
let popTimer = 0
function choose(value: string) {
  chosen.value = value
  clearTimeout(popTimer)
  popTimer = window.setTimeout(() => (chosen.value = null), 400)
  emit('select', value)
}
onBeforeUnmount(() => clearTimeout(popTimer))
function key(e: KeyboardEvent) {
  if (bar.value && reactionKey(bar.value, e.key)) e.preventDefault()
}
defineExpose({
  el: bar,
  /** Focuses the chosen reaction, else the first one. */
  focus() {
    const b = bar.value
    ;(b?.querySelector<HTMLElement>('.lg-reactions__item.is-selected') ?? b?.querySelector<HTMLElement>('.lg-reactions__item'))?.focus({ preventScroll: true })
  },
})
</script>

<template>
  <div ref="bar" class="lg-glass lg-reactions" role="toolbar" :aria-label="labels.reactions" @keydown="key">
    <button
      v-for="(r, i) in items"
      :key="r.value"
      type="button"
      class="lg-reactions__item"
      :class="{ 'is-selected': r.value === selected, 'is-chosen': r.value === chosen }"
      :style="{ '--i': i }"
      :aria-label="r.label ?? r.value"
      :aria-pressed="r.value === selected"
      @click="choose(r.value)"
    >
      {{ r.value }}
    </button>
    <button v-if="more" type="button" class="lg-reactions__item lg-reactions__more" :style="{ '--i': items.length }" :aria-label="labels.more" @click="emit('more')">
      <IconFaceSmile />
    </button>
  </div>
</template>
