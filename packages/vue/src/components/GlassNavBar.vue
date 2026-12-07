<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { trackLargeTitle } from '@bitoflab/liquid-glass-core'
import { useSurface } from '../composables/context'
import { useScrollEdges } from '../composables/useScrollEdges'

/**
 * Top bar. Not glass itself (as on iOS 26 and 27): the buttons in it are.
 * Content that scrolls under it fades into a soft blur (the scroll edge effect).
 *
 * A `large` title collapses as on iOS: it moves up with the content and goes
 * under the button row, and then the small title fades in. This works when the
 * bar floats above the content that scrolls: in the `chrome` slot of a
 * scrolling GlassSurface, or fixed or sticky above the page.
 */
const props = withDefaults(
  defineProps<{
    title?: string
    large?: boolean
    edge?: boolean
    /** Collapses the large title when the content scrolls. */
    collapse?: boolean
  }>(),
  { large: false, edge: true, collapse: true },
)

const { scroller } = useSurface()
const bar = ref<HTMLElement | null>(null)
const big = ref<HTMLElement | null>(null)
const tracking = ref(false)
const scrolled = ref(false)
const collapsed = ref(false)
const active = computed(() => props.large && props.collapse)

let stop: (() => void) | null = null

function detach() {
  stop?.()
  stop = null
  tracking.value = scrolled.value = collapsed.value = false
}

function attach() {
  detach()
  if (!active.value || !bar.value || !big.value) return
  stop = trackLargeTitle(bar.value, big.value, scroller.value ?? window, (s) => {
    scrolled.value = s.scrolled
    collapsed.value = s.collapsed
  })
  tracking.value = !!stop
}

onMounted(attach)
// The surface sets its scroller after this bar mounts.
watch([active, scroller], () => nextTick(attach))
onBeforeUnmount(detach)

// Without the collapsing title, the edge follows the scroll on its own.
const edges = useScrollEdges(bar, () => props.edge && !active.value)
const auto = computed(() => edges.tracking.value)
</script>

<template>
  <header
    ref="bar"
    class="lg-navbar"
    :class="{
      'lg-navbar--large': large,
      'lg-edge-top': edge,
      'lg-edge-auto': auto,
      'is-under': auto && edges.top.value,
      'is-tracking': tracking,
      'is-scrolled': scrolled,
      'is-collapsed': collapsed,
    }"
  >
    <div class="lg-navbar__row">
      <div class="lg-navbar__leading"><slot name="leading" /></div>
      <div v-if="!large || tracking" class="lg-navbar__title" :aria-hidden="large && !collapsed ? 'true' : undefined">
        <slot name="title">{{ title }}</slot>
      </div>
      <div class="lg-navbar__trailing"><slot name="trailing" /></div>
    </div>
    <div v-if="large" class="lg-navbar__large">
      <h1 ref="big" class="lg-navbar__large-title"><slot name="title">{{ title }}</slot></h1>
    </div>
    <slot />
  </header>
</template>
