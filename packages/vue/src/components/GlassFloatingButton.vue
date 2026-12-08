<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { trackScrollDown, wake } from '@bitoflab/liquid-glass-core'
import { useGlass } from '../composables/useGlass'
import { usePress } from '../composables/usePress'
import { useSurface } from '../composables/context'

/**
 * A floating glass button with an icon and a label, such as New Reminder or
 * Compose. With `minimize="onScrollDown"` it shrinks to a circle with only
 * the icon while the content scrolls down, and grows again on a scroll up.
 *
 * The button is not positioned: place it over the content, for example in the
 * `chrome` slot of a GlassSurface. Slots: `icon`, default (the label).
 */
const props = withDefaults(
  defineProps<{
    /** The text of the button. The default slot replaces it. */
    label?: string
    /** `prominent`: glass filled with the tint. */
    variant?: 'glass' | 'prominent'
    tint?: string
    minimize?: 'never' | 'onScrollDown'
    disabled?: boolean
  }>(),
  { variant: 'glass', tint: '#0a84ff', minimize: 'never', disabled: false },
)
/** Only the icon shows, after a scroll down. */
const minimized = defineModel<boolean>('minimized', { default: false })

const el = ref<HTMLElement | null>(null)
useGlass(el, () => (props.variant === 'prominent' ? { material: 'tinted', tint: props.tint } : { material: 'regular' }))
const { pressed, on } = usePress()

const { scroller } = useSurface()
let stop: (() => void) | null = null
function track() {
  stop?.()
  stop = null
  if (props.minimize !== 'onScrollDown' || !el.value) return
  stop = trackScrollDown(el.value, scroller.value ?? window, (down) => (minimized.value = down), () => minimized.value)
}
onMounted(track)
watch([() => props.minimize, scroller], () => nextTick(track))
onBeforeUnmount(() => stop?.())
// The button changes width: keep the glass drawing.
watch(minimized, () => wake(500))
</script>

<template>
  <button
    ref="el"
    type="button"
    class="lg-glass lg-fab lg-interactive"
    :class="[`lg-fab--${variant}`, { 'is-minimized': minimized, 'is-pressed': pressed && !disabled }]"
    :style="variant === 'prominent' ? { '--lg-tint': tint } : undefined"
    :disabled="disabled"
    v-on="on"
  >
    <span class="lg-fab__icon" aria-hidden="true"><slot name="icon" /></span>
    <span class="lg-fab__label"><span><slot>{{ label }}</slot></span></span>
  </button>
</template>
