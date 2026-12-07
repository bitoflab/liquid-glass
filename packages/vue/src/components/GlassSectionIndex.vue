<script setup lang="ts">
import { ref } from 'vue'
import { capture } from '@bitoflab/liquid-glass-core'
import { useGlass } from '../composables/useGlass'

/**
 * The section index of an iOS list: letters on the trailing edge. A press or
 * a drag over the letters picks one; scroll the list to it in `select`.
 * Put it in a positioned box over the list, such as the `chrome` slot of a
 * GlassSurface.
 */
const props = withDefaults(
  defineProps<{
    items: string[]
    label?: string
    /** A glass bubble with the letter next to the finger while you drag. */
    bubble?: boolean
  }>(),
  { label: 'Section index', bubble: true },
)
const emit = defineEmits<{ select: [item: string, index: number] }>()

const root = ref<HTMLElement | null>(null)
const buttons = ref<HTMLElement[]>([])
const bubbleEl = ref<HTMLElement | null>(null)
useGlass(bubbleEl, { material: 'regular' })

const active = ref<number | null>(null)
const bubbleY = ref(0)
const focusIndex = ref(0)
let dragging = false

function pick(i: number) {
  if (i === active.value) return
  active.value = i
  focusIndex.value = i
  emit('select', props.items[i], i)
}
function at(e: PointerEvent) {
  const r = root.value!.getBoundingClientRect()
  const y = Math.min(r.height - 1, Math.max(0, e.clientY - r.top))
  bubbleY.value = y
  pick(Math.floor((y / r.height) * props.items.length))
}
function down(e: PointerEvent) {
  if (e.button !== 0 || !props.items.length) return
  capture(e)
  dragging = true
  at(e)
}
function move(e: PointerEvent) {
  if (dragging) at(e)
}
function up() {
  dragging = false
  active.value = null
}
// A pointer picks on press (above). A click from the keyboard has no detail.
function key(e: KeyboardEvent) {
  const d = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0
  if (!d) return
  e.preventDefault()
  const i = Math.min(props.items.length - 1, Math.max(0, focusIndex.value + d))
  focusIndex.value = i
  buttons.value[i]?.focus()
  emit('select', props.items[i], i)
}
</script>

<template>
  <nav ref="root" class="lg-index" :aria-label="label" @pointerdown="down" @pointermove="move" @pointerup="up" @pointercancel="up" @keydown="key">
    <button
      v-for="(item, i) in items"
      :key="item"
      ref="buttons"
      type="button"
      class="lg-index__item"
      :tabindex="i === focusIndex ? 0 : -1"
      @click="(e: MouseEvent) => e.detail === 0 && emit('select', item, i)"
    >
      {{ item }}
    </button>
    <Transition name="lg-pop">
      <span v-if="bubble && active !== null" ref="bubbleEl" class="lg-glass lg-index__bubble" :style="{ top: `${bubbleY}px` }" aria-hidden="true">
        {{ items[active] }}
      </span>
    </Transition>
  </nav>
</template>
