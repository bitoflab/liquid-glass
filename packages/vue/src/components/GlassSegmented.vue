<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useGlass } from '../composables/useGlass'
import { capture } from '@bitoflab/liquid-glass-core'

type Option = string | { label: string; value: string | number }
const props = withDefaults(defineProps<{ options: Option[]; disabled?: boolean; label?: string }>(), { disabled: false })
const model = defineModel<string | number>()

const items = computed(() => props.options.map((o) => (typeof o === 'string' ? { label: o, value: o } : o)))
const root = ref<HTMLElement | null>(null)
// The ref array of a v-for can lose the DOM order after an update (new `options`): read the buttons from the DOM.
const buttonList = () => [...(root.value?.querySelectorAll<HTMLElement>(':scope > .lg-segmented__item') ?? [])]
const indicator = ref<HTMLElement | null>(null)
useGlass(indicator, { material: 'clear', magnify: 1.1, refraction: 10, bezel: 10 })

const box = ref({ left: 0, width: 0 })
const active = ref(false)
const dragLeft = ref<number | null>(null)

const index = computed(() => Math.max(0, items.value.findIndex((i) => i.value === model.value)))
function measure() {
  const b = buttonList()[index.value]
  if (b) box.value = { left: b.offsetLeft, width: b.offsetWidth }
}
watch(index, () => nextTick(measure))
let ro: ResizeObserver | null = null
onMounted(() => {
  measure()
  ro = new ResizeObserver(measure)
  if (root.value) ro.observe(root.value)
})
onBeforeUnmount(() => ro?.disconnect())

let startX = 0
let startLeft = 0
function nearest(left: number) {
  const centre = left + box.value.width / 2
  let best = 0
  const list = buttonList()
  list.forEach((b, i) => {
    if (Math.abs(b.offsetLeft + b.offsetWidth / 2 - centre) < Math.abs(list[best].offsetLeft + list[best].offsetWidth / 2 - centre)) best = i
  })
  return best
}
function down(e: PointerEvent) {
  if (props.disabled || e.button !== 0) return
  capture(e)
  active.value = true
  startX = e.clientX
  // Pressing another segment jumps there first.
  const r = root.value!.getBoundingClientRect()
  const hit = buttonList().findIndex((b) => e.clientX - r.left >= b.offsetLeft && e.clientX - r.left <= b.offsetLeft + b.offsetWidth)
  if (hit >= 0 && hit !== index.value) model.value = items.value[hit].value
  nextTick(() => (startLeft = box.value.left))
}
function move(e: PointerEvent) {
  if (!active.value) return
  const max = root.value!.clientWidth - box.value.width - 2
  dragLeft.value = Math.max(2, Math.min(max, startLeft + e.clientX - startX))
}
function up() {
  if (!active.value) return
  if (dragLeft.value !== null) model.value = items.value[nearest(dragLeft.value)].value
  active.value = false
  dragLeft.value = null
}
function key(e: KeyboardEvent) {
  const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
  if (!d) return
  e.preventDefault()
  const next = Math.max(0, Math.min(items.value.length - 1, index.value + d))
  model.value = items.value[next].value
  nextTick(() => buttonList()[next]?.focus())
}
</script>

<template>
  <div
    ref="root"
    class="lg-segmented"
    :class="{ 'is-active': active, 'is-disabled': disabled }"
    role="radiogroup"
    :aria-label="label"
    @pointerdown="down"
    @pointermove="move"
    @pointerup="up"
    @pointercancel="up"
    @keydown="key"
  >
    <span
      ref="indicator"
      class="lg-segmented__indicator lg-lens"
      :class="{ 'is-dragging': dragLeft !== null }"
      :style="{ width: `${box.width}px`, transform: `translateX(${dragLeft ?? box.left}px) scale(${active ? 1.12 : 1})` }"
    >
      <span class="lg-lens__cover" />
    </span>
    <button
      v-for="(item, i) in items"
      :key="item.value"
      type="button"
      role="radio"
      class="lg-segmented__item"
      :class="{ 'is-selected': i === index }"
      :aria-checked="i === index"
      :tabindex="i === index ? 0 : -1"
      :disabled="disabled"
    >
      {{ item.label }}
    </button>
  </div>
</template>
