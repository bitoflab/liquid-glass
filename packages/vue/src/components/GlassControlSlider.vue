<script setup lang="ts">
import { computed, ref } from 'vue'
import { capture, sliderDrag, snapValue, stretchOrigin, wake, type SliderDrag } from '@bitoflab/liquid-glass-core'
import { useGlass } from '../composables/useGlass'

const props = withDefaults(
  defineProps<{
    min?: number
    max?: number
    /** 0 means any value. */
    step?: number
    /** `vertical`: a 1×2 module that fills from the bottom. `horizontal`: a 2×1 module that fills from the leading edge. */
    orientation?: 'vertical' | 'horizontal'
    /** The fill colour. Any CSS colour. */
    tint?: string
    label?: string
    disabled?: boolean
  }>(),
  { min: 0, max: 1, step: 0, orientation: 'vertical', disabled: false },
)
const model = defineModel<number>({ default: 0 })
const emit = defineEmits<{
  /** The value after a drag or a key press ends. */
  change: [value: number]
}>()

const root = ref<HTMLElement | null>(null)
useGlass(root, { material: 'regular' })

const vertical = computed(() => props.orientation === 'vertical')
const range = computed(() => props.max - props.min || 1)
const fraction = computed(() => Math.min(1, Math.max(0, (model.value - props.min) / range.value)))
// The icon sits about 31 px from the start edge: the fill covers it from here.
const covered = computed(() => fraction.value >= (vertical.value ? 0.2 : 0.3))

const active = ref(false)
const stretch = ref(1)
let drag: SliderDrag | null = null
// The value at pointer down: `change` fires only when the drag changed it.
let before = 0

// Position along the slider, growing toward the full end.
const along = (e: PointerEvent) => (vertical.value ? -e.clientY : e.clientX)

function down(e: PointerEvent) {
  if (props.disabled || e.button !== 0 || !root.value) return
  capture(e)
  const r = root.value.getBoundingClientRect()
  drag = { from: fraction.value, start: along(e), length: vertical.value ? r.height : r.width }
  before = model.value
  active.value = true
}
function move(e: PointerEvent) {
  if (!drag) return
  const r = sliderDrag(drag, along(e))
  stretch.value = r.stretch
  model.value = snapValue(props.min + r.fraction * range.value, props.min, props.max, props.step)
  wake(300)
}
function up() {
  if (!drag) return
  drag = null
  active.value = false
  stretch.value = 1
  wake(600)
  if (model.value !== before) emit('change', model.value)
}
function key(e: KeyboardEvent) {
  if (props.disabled) return
  const s = props.step || range.value / 20
  const map: Record<string, number> = { ArrowRight: s, ArrowUp: s, ArrowLeft: -s, ArrowDown: -s, PageUp: s * 5, PageDown: -s * 5 }
  let v: number
  if (e.key === 'Home') v = props.min
  else if (e.key === 'End') v = props.max
  else if (e.key in map) v = snapValue(model.value + map[e.key], props.min, props.max, props.step)
  else return
  e.preventDefault()
  if (v === model.value) return
  model.value = v
  emit('change', v)
}

const transform = computed(() => {
  if (stretch.value === 1) return undefined
  const s = stretch.value
  // Longer along the slider, a little thinner across it.
  const across = 1 - (s - 1) * 0.5
  return {
    transform: vertical.value ? `scale(${across}, ${s})` : `scale(${s}, ${across})`,
    transformOrigin: stretchOrigin(fraction.value, vertical.value),
  }
})
</script>

<template>
  <div
    ref="root"
    class="lg-ctlslider lg-glass"
    :class="[`lg-ctlslider--${orientation}`, { 'is-active': active, 'is-covered': covered, 'is-disabled': disabled }]"
    :style="[{ '--lg-f': fraction, '--lg-tint': tint }, transform]"
    role="slider"
    :tabindex="disabled ? -1 : 0"
    :aria-label="label"
    :aria-orientation="orientation"
    :aria-valuemin="min"
    :aria-valuemax="max"
    :aria-valuenow="model"
    :aria-disabled="disabled || undefined"
    @pointerdown="down"
    @pointermove="move"
    @pointerup="up"
    @pointercancel="up"
    @keydown="key"
  >
    <span class="lg-ctlslider__clip"><span class="lg-ctlslider__fill" /></span>
    <span class="lg-ctlslider__icon" aria-hidden="true"><slot /></span>
  </div>
</template>
