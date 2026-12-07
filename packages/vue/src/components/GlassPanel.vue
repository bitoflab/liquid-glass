<script setup lang="ts">
import { ref } from 'vue'
import { useGlass } from '../composables/useGlass'
import { usePress } from '../composables/usePress'
import type { GlassMaterial } from '@bitoflab/liquid-glass-core'

const props = withDefaults(
  defineProps<{
    material?: GlassMaterial
    tint?: string
    blur?: number
    refraction?: number
    magnify?: number
    /** Swells under the pointer and on press, as iOS glass does. */
    interactive?: boolean
    as?: string
  }>(),
  { material: 'regular', interactive: false, as: 'div' },
)

const el = ref<HTMLElement | null>(null)
useGlass(el, () => ({ material: props.material, tint: props.tint, blur: props.blur, refraction: props.refraction, magnify: props.magnify }))
const { pressed, on } = usePress()
</script>

<template>
  <component
    :is="as"
    ref="el"
    class="lg-glass"
    :class="[`lg-m-${material}`, { 'lg-interactive': interactive, 'is-pressed': interactive && pressed }]"
    v-on="interactive ? on : {}"
  >
    <slot />
  </component>
</template>
