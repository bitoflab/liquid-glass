<script setup lang="ts">
import { computed, ref } from 'vue'
import { useGlass } from '../composables/useGlass'

/**
 * The iOS page dots, in a small glass capsule. `v-model` is the page index,
 * from 0. Click a dot to go to its page; click beside the current dot to step
 * one page. Arrow keys also step. With many pages only a window of dots shows,
 * and the dots at its ends are smaller.
 */
const props = withDefaults(
  defineProps<{
    count: number
    /** Draws the glass capsule behind the dots. */
    background?: boolean
    /** Most dots that show at one time. */
    maxVisible?: number
    disabled?: boolean
    /** Accessible name, such as "Photos". */
    label?: string
  }>(),
  { background: true, maxVisible: 9, disabled: false },
)
const model = defineModel<number>({ default: 0 })

const el = ref<HTMLElement | null>(null)
useGlass(
  computed(() => (props.background ? el.value : null)),
  { material: 'regular' },
)

const current = computed(() => Math.min(Math.max(0, model.value), Math.max(0, props.count - 1)))
const dots = computed(() => {
  const n = Math.max(0, props.count)
  const size = Math.min(n, Math.max(3, props.maxVisible))
  const start = Math.min(Math.max(0, current.value - Math.floor(size / 2)), n - size)
  return Array.from({ length: size }, (_, k) => {
    const i = start + k
    const small = (k === 0 && i > 0) || (k === size - 1 && i < n - 1)
    return { i, small }
  })
})

function go(i: number) {
  if (props.disabled) return
  model.value = Math.min(Math.max(0, i), props.count - 1)
}
function onClick(e: MouseEvent) {
  const dot = (e.target as HTMLElement).closest<HTMLElement>('[data-page]')
  if (dot) return go(Number(dot.dataset.page))
  // Beside the dots: step towards the side that was clicked.
  const active = el.value?.querySelector<HTMLElement>('.is-current')
  if (!active) return
  const r = active.getBoundingClientRect()
  go(current.value + (e.clientX < r.left + r.width / 2 ? -1 : 1))
}
function onKey(e: KeyboardEvent) {
  const step = { ArrowLeft: -1, ArrowDown: -1, ArrowRight: 1, ArrowUp: 1 }[e.key]
  if (step) go(current.value + step)
  else if (e.key === 'Home') go(0)
  else if (e.key === 'End') go(props.count - 1)
  else return
  e.preventDefault()
}
</script>

<template>
  <div
    ref="el"
    class="lg-pagecontrol"
    :class="{ 'lg-glass': background, 'is-disabled': disabled }"
    role="slider"
    :tabindex="disabled ? -1 : 0"
    :aria-label="label ?? 'Page'"
    aria-valuemin="1"
    :aria-valuemax="count"
    :aria-valuenow="current + 1"
    :aria-valuetext="`Page ${current + 1} of ${count}`"
    :aria-disabled="disabled || undefined"
    @click="onClick"
    @keydown="onKey"
  >
    <span
      v-for="d in dots"
      :key="d.i"
      class="lg-pagecontrol__dot"
      :class="{ 'is-current': d.i === current, 'is-small': d.small }"
      :data-page="d.i"
      aria-hidden="true"
    />
  </div>
</template>
