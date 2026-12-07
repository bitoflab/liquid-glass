<script setup lang="ts">
import { onBeforeUnmount, onMounted, provide, ref, TransitionGroup } from 'vue'
import { attachGlass, morphEnter, morphLeave, type GlassHandle, type GlassMaterial } from '@bitoflab/liquid-glass-core'
import { MERGE_KEY } from '../composables/context'

/**
 * A container whose glass merges, like iOS GlassEffectContainer.
 * Glass components inside it (buttons, panels, button groups) draw no glass
 * of their own: the group draws one shape for all of them. Members closer
 * than `spacing` melt together. A member that appears (v-if, v-for) grows
 * out of its nearest neighbour; a member that leaves flows back into it.
 * Give each direct child a `key`. At most 8 members are drawn.
 */
const props = withDefaults(
  defineProps<{
    /** Members closer than this, in CSS px, melt together. */
    spacing?: number
    material?: GlassMaterial
    tint?: string
    as?: string
  }>(),
  { spacing: 24, material: 'regular', as: 'div' },
)

provide(MERGE_KEY, true)

const el = ref<HTMLElement | null>(null)
let handle: GlassHandle | null = null
onMounted(() => {
  if (el.value) handle = attachGlass(el.value, () => ({ material: props.material, tint: props.tint }), { merge: () => props.spacing })
})
onBeforeUnmount(() => handle?.destroy())
</script>

<template>
  <component :is="as" ref="el" class="lg-merge-group">
    <TransitionGroup name="lg-merge" :css="false" @enter="morphEnter" @leave="morphLeave">
      <slot />
    </TransitionGroup>
  </component>
</template>
