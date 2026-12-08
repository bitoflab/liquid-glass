<script setup lang="ts">
import { nextTick, onBeforeUnmount, ref, watch } from 'vue'
import { loupeGesture, loupePlace, wake } from '@bitoflab/liquid-glass-core'
import { useGlass } from '../composables/useGlass'
import { useSurface } from '../composables/context'

/**
 * The iOS text loupe: a glass lens over the pointer that shows the content
 * under the pointer, larger. Press and hold on `target`, then move: the loupe
 * follows the pointer until the press ends. A move before `delay` cancels the
 * hold, so a touch can still scroll.
 *
 * With `trigger="manual"`, set `x` and `y` (client coordinates) and
 * `v-model:open` yourself, for example from your own caret drag.
 *
 * The loupe shows the content of its GlassSurface. Set `--lg-loupe-width`
 * and `--lg-loupe-height` to change its size (120 × 44 px).
 */
const props = withDefaults(
  defineProps<{
    /** The element where a press and hold shows the loupe. */
    target?: HTMLElement | null
    trigger?: 'hold' | 'manual'
    /** `trigger="manual"`: the point to show, in client coordinates. */
    x?: number
    y?: number
    /** The zoom of the lens. */
    magnify?: number
    /** How long a press must be held, in ms. */
    delay?: number
    /** The space between the pointer and the loupe, in px. */
    gap?: number
  }>(),
  { target: null, trigger: 'hold', magnify: 1.6, delay: 350, gap: 36 },
)
const open = defineModel<boolean>('open', { default: false })
const emit = defineEmits<{
  /** The pointer moved while the loupe shows, in client coordinates. */
  move: [x: number, y: number]
  /** The press ended and the loupe closed. */
  end: []
}>()

const { overlay, inSurface } = useSurface()
const layer = ref<HTMLElement | null>(null)
const el = ref<HTMLElement | null>(null)
const pos = ref({ left: 0, top: 0 })
const lens = ref({ x: 0, y: 0 })
// A thin rim with little bending, so the text in the lens stays sharp.
useGlass(el, () => ({ material: 'clear', magnify: props.magnify, lens: lens.value, blur: 0, refraction: 4, bezel: 6 }))

let last: [number, number] = [0, 0]
function place(x: number, y: number) {
  last = [x, y]
  const l = layer.value
  if (!l) return
  const b = l.getBoundingClientRect()
  const p = loupePlace(x, y, el.value?.offsetWidth || 120, el.value?.offsetHeight || 44, props.gap, b)
  pos.value = { left: p.left - b.left, top: p.top - b.top }
  lens.value = p.lens
  wake(200)
}

let stop: (() => void) | undefined
watch(
  [() => props.target, () => props.trigger],
  ([t, trigger]) => {
    stop?.()
    stop = undefined
    if (!t || trigger !== 'hold') return
    stop = loupeGesture(t, {
      delay: () => props.delay,
      start: (x, y) => {
        place(x, y)
        open.value = true
        emit('move', x, y)
        // Place it again with its real size once it shows.
        nextTick(() => place(...last))
      },
      move: (x, y) => {
        place(x, y)
        emit('move', x, y)
      },
      end: () => {
        open.value = false
        emit('end')
      },
    })
  },
  { immediate: true },
)
watch(
  [() => props.x, () => props.y, open],
  ([x, y, o]) => {
    if (props.trigger !== 'manual' || !o || x === undefined || y === undefined) return
    place(x, y)
    nextTick(() => place(x, y))
  },
  { immediate: true, flush: 'post' },
)
onBeforeUnmount(() => stop?.())
</script>

<template>
  <Teleport :to="overlay" defer>
    <div ref="layer" class="lg-layer lg-layer--passive" :class="{ 'lg-layer--fixed': !inSurface }">
      <Transition name="lg-loupe">
        <div v-if="open" ref="el" class="lg-glass lg-loupe" :style="{ left: `${pos.left}px`, top: `${pos.top}px` }" aria-hidden="true" />
      </Transition>
    </div>
  </Teleport>
</template>
