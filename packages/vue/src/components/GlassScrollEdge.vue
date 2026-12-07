<script setup lang="ts">
import { computed, ref } from 'vue'
import { useScrollEdges } from '../composables/useScrollEdges'

/**
 * The scroll edge effect for a bar of your own: content that scrolls under it
 * fades into a soft blur. The effect shows only while content is under the
 * edge. GlassNavBar and GlassToolbar have it built in.
 *
 * Put it where it stays in place while the content scrolls: in the `chrome`
 * slot of a scrolling GlassSurface, or fixed or sticky on the page.
 */
const props = withDefaults(
  defineProps<{
    /** The edge of the scroll area that the bar sits on. */
    edge?: 'top' | 'bottom'
    /** Shows the effect at all times. */
    always?: boolean
    as?: string
  }>(),
  { edge: 'top', always: false, as: 'div' },
)

const el = ref<HTMLElement | null>(null)
const { tracking, top, bottom } = useScrollEdges(el, () => !props.always)
const under = computed(() => props.always || !tracking.value || (props.edge === 'top' ? top.value : bottom.value))
</script>

<template>
  <component :is="as" ref="el" class="lg-scroll-edge lg-edge-auto" :class="[`lg-edge-${edge}`, { 'is-under': under }]">
    <slot />
  </component>
</template>
