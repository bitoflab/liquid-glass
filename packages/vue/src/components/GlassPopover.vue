<script setup lang="ts">
import { ref } from 'vue'
import { useGlass } from '../composables/useGlass'
import { useSurface } from '../composables/context'
import { useAnchored } from '../composables/useAnchored'
import type { Placement } from '@bitoflab/liquid-glass-core'

const props = withDefaults(defineProps<{ placement?: Placement; label?: string; arrow?: boolean }>(), { placement: 'auto', arrow: true })
const open = defineModel<boolean>('open', { default: false })

const { overlay, inSurface } = useSurface()
const trigger = ref<HTMLElement | null>(null)
const panel = ref<HTMLElement | null>(null)
const ARROW = 11
const { style, side, pointX } = useAnchored(open, trigger, panel, overlay, () => props.placement, props.arrow ? ARROW + 6 : 8)
// The arrow points at the trigger: on top of the panel when it opens below.
useGlass(panel, () => ({
  material: 'thick',
  blur: 10,
  tail: props.arrow ? { side: side.value === 'bottom' ? 'top' : 'bottom', x: pointX.value, size: ARROW } : null,
}))
const toggle = () => (open.value = !open.value)
</script>

<template>
  <span ref="trigger" class="lg-anchor" @click="toggle">
    <slot name="trigger" :open="open" :toggle="toggle" />
  </span>
  <Teleport :to="overlay" defer>
    <div class="lg-layer lg-layer--passive" :class="{ 'lg-layer--fixed': !inSurface }">
      <Transition name="lg-grow">
        <div
          v-if="open"
          ref="panel"
          class="lg-glass lg-popover"
          :class="[`is-${side}`, { 'has-arrow': arrow }]"
          :style="{ ...style, '--lg-arrow-x': `${pointX}px` }"
          role="dialog"
          :aria-label="label"
        >
          <slot />
        </div>
      </Transition>
    </div>
  </Teleport>
</template>
