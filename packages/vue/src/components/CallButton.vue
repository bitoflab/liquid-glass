<script setup lang="ts">
// A round glass button with a label under it, for GlassCallControls. Not exported.
import { ref } from 'vue'
import type { GlassOptions } from '@bitoflab/liquid-glass-core'
import { useGlass } from '../composables/useGlass'
import { usePress } from '../composables/usePress'

const props = withDefaults(
  defineProps<{
    label: string
    /** On or off. Leave it unset for an action button. */
    on?: boolean
    /** Fills the glass with a colour, such as red for End. */
    tint?: string
  }>(),
  { on: undefined },
)

const circle = ref<HTMLElement | null>(null)
// On, the glass is white, as on iOS.
useGlass(circle, (): GlassOptions => (props.tint ? { material: 'tinted', tint: props.tint } : props.on ? { material: 'tinted', tint: '#ffffff' } : { material: 'regular' }))
const { pressed, on: press } = usePress()
</script>

<template>
  <button
    type="button"
    class="lg-call__control"
    :class="{ 'is-on': on, 'is-tinted': !!tint, 'is-pressed': pressed }"
    :style="tint ? { '--lg-call-tint': tint } : undefined"
    :aria-pressed="on === undefined ? undefined : on"
    v-on="press"
  >
    <span ref="circle" class="lg-call__circle lg-glass lg-interactive" :class="{ 'is-pressed': pressed }" aria-hidden="true"><slot /></span>
    <span class="lg-call__label">{{ label }}</span>
  </button>
</template>
