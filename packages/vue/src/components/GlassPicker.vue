<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'

/**
 * A wheel, as the iOS wheel Picker. Scroll, drag or use the arrow keys.
 * The wheel itself is clear: put it in a GlassPanel for the iOS look.
 */
export type PickerOption = string | number | { label: string; value: string | number; disabled?: boolean }

const props = withDefaults(
  defineProps<{
    options: PickerOption[]
    /** Rows on screen, an odd number. */
    rows?: number
    /** Row height, CSS px. */
    rowHeight?: number
    /** Draws the selection band. Turn it off when several wheels share one band. */
    band?: boolean
    label?: string
    disabled?: boolean
  }>(),
  { rows: 5, rowHeight: 34, band: true, disabled: false },
)
const model = defineModel<string | number>()

const items = computed(() => props.options.map((o) => (typeof o === 'object' ? o : { label: String(o), value: o, disabled: false })))
const index = computed(() => Math.max(0, items.value.findIndex((i) => i.value === model.value)))
const wheel = ref<HTMLElement | null>(null)
const id = `lg-picker-${Math.random().toString(36).slice(2, 8)}`
const height = computed(() => props.rows * props.rowHeight)
const padY = computed(() => ((props.rows - 1) / 2) * props.rowHeight)

// Bends the rows round a drum: rows away from the centre tilt back and fade.
let frame = 0
function paint() {
  frame = 0
  const w = wheel.value
  if (!w) return
  // Row i sits in the band when scrollTop is i rows.
  const radius = (props.rows / 2) * props.rowHeight
  w.querySelectorAll<HTMLElement>('.lg-picker__row').forEach((el, i) => {
    const off = (i * props.rowHeight - w.scrollTop) / props.rowHeight
    const angle = Math.max(-80, Math.min(80, off * (props.rowHeight / radius) * 57.3))
    el.style.transform = `rotateX(${-angle}deg)`
    el.style.opacity = String(Math.max(0.12, 1 - Math.abs(off) * 0.28))
  })
}
const schedule = () => (frame ||= requestAnimationFrame(paint))

let settle = 0
function onScroll() {
  schedule()
  clearTimeout(settle)
  settle = window.setTimeout(snapToValue, 110)
}
function snapToValue() {
  const w = wheel.value
  if (!w) return
  let i = Math.round(w.scrollTop / props.rowHeight)
  i = Math.max(0, Math.min(items.value.length - 1, i))
  // Skip disabled rows: go to the nearest enabled one.
  for (let d = 0; items.value[i]?.disabled && d < items.value.length; d++) {
    const a = i + d
    const b = i - d
    if (items.value[a] && !items.value[a].disabled) i = a
    else if (items.value[b] && !items.value[b].disabled) i = b
  }
  if (items.value[i] && items.value[i].value !== model.value) model.value = items.value[i].value
  scrollTo(i, true)
}
function scrollTo(i: number, smooth: boolean) {
  const w = wheel.value
  if (!w) return
  const top = i * props.rowHeight
  if (Math.abs(w.scrollTop - top) > 0.5) w.scrollTo({ top, behavior: smooth ? 'smooth' : 'instant' })
  schedule()
}

watch(index, (i) => nextTick(() => scrollTo(i, true)))
onMounted(() => {
  scrollTo(index.value, false)
  paint()
})
onBeforeUnmount(() => {
  cancelAnimationFrame(frame)
  clearTimeout(settle)
})

function key(e: KeyboardEvent) {
  const d = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0
  if (!d || props.disabled) return
  e.preventDefault()
  let i = index.value + d
  while (items.value[i]?.disabled) i += d
  if (items.value[i]) model.value = items.value[i].value
}
function pick(i: number) {
  if (!props.disabled && !items.value[i].disabled) model.value = items.value[i].value
}
</script>

<template>
  <div class="lg-picker" :class="{ 'is-disabled': disabled }" :style="{ height: `${height}px`, '--lg-row': `${rowHeight}px` }">
    <span v-if="band" class="lg-picker__band" aria-hidden="true" />
    <div
      ref="wheel"
      class="lg-picker__wheel"
      role="listbox"
      tabindex="0"
      :aria-label="label"
      :aria-activedescendant="`${id}-${index}`"
      :aria-disabled="disabled || undefined"
      :style="{ paddingTop: `${padY}px`, paddingBottom: `${padY}px` }"
      @scroll.passive="onScroll"
      @keydown="key"
    >
      <div
        v-for="(item, i) in items"
        :id="`${id}-${i}`"
        :key="String(item.value)"
        class="lg-picker__row"
        :class="{ 'is-selected': i === index, 'is-disabled': item.disabled }"
        role="option"
        :aria-selected="i === index"
        :aria-disabled="item.disabled || undefined"
        @click="pick(i)"
      >
        {{ item.label }}
      </div>
    </div>
  </div>
</template>
