<script setup lang="ts">
import { computed, ref } from 'vue'
import { useGlass } from '../composables/useGlass'
import { capture } from '@bitoflab/liquid-glass-core'

const props = withDefaults(
  defineProps<{ min?: number; max?: number; step?: number; disabled?: boolean; label?: string; tint?: string }>(),
  { min: 0, max: 1, step: 0, disabled: false },
)
const model = defineModel<number>({ default: 0 })

const root = ref<HTMLElement | null>(null)
const thumb = ref<HTMLElement | null>(null)
useGlass(thumb, { material: 'clear', magnify: 1.15, refraction: 9, bezel: 9 })
const active = ref(false)

const range = computed(() => props.max - props.min || 1)
const fraction = computed(() => Math.min(1, Math.max(0, (model.value - props.min) / range.value)))

function snap(v: number) {
  const clamped = Math.min(props.max, Math.max(props.min, v))
  if (!props.step) return clamped
  return Math.round((clamped - props.min) / props.step) * props.step + props.min
}
function fromPointer(e: PointerEvent) {
  const r = root.value!.getBoundingClientRect()
  const usable = r.width - 38
  model.value = snap(props.min + ((e.clientX - r.left - 19) / usable) * range.value)
}
function down(e: PointerEvent) {
  if (props.disabled || e.button !== 0) return
  capture(e)
  active.value = true
  fromPointer(e)
}
function move(e: PointerEvent) {
  if (active.value) fromPointer(e)
}
function key(e: KeyboardEvent) {
  const s = props.step || range.value / 20
  const map: Record<string, number> = { ArrowRight: s, ArrowUp: s, ArrowLeft: -s, ArrowDown: -s, PageUp: s * 5, PageDown: -s * 5 }
  if (e.key === 'Home') model.value = props.min
  else if (e.key === 'End') model.value = props.max
  else if (e.key in map) model.value = snap(model.value + map[e.key])
  else return
  e.preventDefault()
}
</script>

<template>
  <div
    ref="root"
    class="lg-slider"
    :class="{ 'is-active': active, 'is-disabled': disabled }"
    role="slider"
    :tabindex="disabled ? -1 : 0"
    :aria-label="label"
    :aria-valuemin="min"
    :aria-valuemax="max"
    :aria-valuenow="model"
    :aria-disabled="disabled || undefined"
    :style="{ '--lg-f': fraction, '--lg-tint': tint }"
    @pointerdown="down"
    @pointermove="move"
    @pointerup="active = false"
    @pointercancel="active = false"
    @keydown="key"
  >
    <span class="lg-slider__track"><span class="lg-slider__fill" /></span>
    <span ref="thumb" class="lg-slider__thumb lg-lens"><span class="lg-lens__cover" /></span>
  </div>
</template>
