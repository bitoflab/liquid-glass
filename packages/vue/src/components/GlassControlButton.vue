<script setup lang="ts">
import { computed, onBeforeUnmount, ref, useSlots } from 'vue'
import { holdGesture, type GlassOptions } from '@bitoflab/liquid-glass-core'
import { useGlass } from '../composables/useGlass'
import { usePress } from '../composables/usePress'

const props = withDefaults(
  defineProps<{
    /** `circle`: a 1×1 round button. `tile`: a 2×1 capsule with an icon circle, a title and a subtitle. */
    shape?: 'circle' | 'tile'
    /** The fill when the button is on. Any CSS colour. */
    tint?: string
    title?: string
    subtitle?: string
    /** Accessible name. A circle has no visible text, so it needs one. */
    label?: string
    disabled?: boolean
  }>(),
  { shape: 'circle', tint: '#0a84ff', disabled: false },
)
/** On or off. Leave unbound for an action button: it then has no on state. */
const on = defineModel<boolean | undefined>({ default: undefined })
const emit = defineEmits<{
  /** A long press: open the expanded module. */
  expand: []
}>()
const slots = useSlots()

const el = ref<HTMLElement | null>(null)
// A circle that is on is tinted glass. A tile stays clear: its icon circle takes the tint.
useGlass(el, (): GlassOptions => (props.shape === 'circle' && on.value ? { material: 'tinted', tint: props.tint } : { material: 'regular' }))

const { pressed, on: press } = usePress()
const hold = holdGesture(() => emit('expand'))
onBeforeUnmount(hold.end)
const toggle = computed(() => on.value !== undefined)
const text = computed(() => props.shape === 'tile' && (props.title || props.subtitle || slots.title || slots.subtitle))

function click(e: MouseEvent) {
  // The click after a long press belongs to the expand.
  if (hold.consumed()) {
    e.stopImmediatePropagation()
    return
  }
  if (toggle.value && !props.disabled) on.value = !on.value
}
</script>

<template>
  <button
    ref="el"
    type="button"
    class="lg-ctl lg-glass lg-interactive"
    :class="[`lg-ctl--${shape}`, { 'is-on': on, 'is-pressed': pressed && !disabled }]"
    :style="{ '--lg-tint': tint }"
    :disabled="disabled"
    :aria-pressed="toggle ? !!on : undefined"
    :aria-label="label"
    v-on="press"
    @pointerdown="hold.down"
    @pointermove="hold.move"
    @pointerup="hold.end"
    @pointercancel="hold.end"
    @pointerleave="hold.end"
    @contextmenu.prevent
    @click.capture="click"
  >
    <span class="lg-ctl__icon" aria-hidden="true"><slot /></span>
    <span v-if="text" class="lg-ctl__text">
      <span class="lg-ctl__title"><slot name="title">{{ title }}</slot></span>
      <span v-if="subtitle || $slots.subtitle" class="lg-ctl__subtitle"><slot name="subtitle">{{ subtitle }}</slot></span>
    </span>
  </button>
</template>
