<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { BACK_TOP_LABELS, attachStatusBarTap, scrollTarget, scrollToTop, tabBarLift, trackScrollPast, wake, type BackTopLabels } from '@bitoflab/liquid-glass-core'
import { useGlass } from '../composables/useGlass'
import { usePress } from '../composables/usePress'
import { useSurface } from '../composables/context'
import { IconArrowUp } from '../icons'

/**
 * A round glass button that scrolls the content back to the top. It shows
 * (with a scale and a fade) after the content scrolls down by `offset` px.
 * It sits at the bottom-trailing corner, above a GlassTabBar when the
 * surface has one.
 *
 * Put it in the `chrome` slot of a GlassSurface. Outside a surface, it sits
 * on the viewport and follows the scroll of the page.
 */
const props = withDefaults(
  defineProps<{
    /** The element that scrolls, or a CSS selector. Default: the GlassSurface content, else the window. */
    target?: HTMLElement | string | null
    /** The scroll distance, in px, after which the button shows. */
    offset?: number
    /** The distance from the trailing edge. A number is in px. */
    right?: number | string
    /** The distance from the bottom edge. A number is in px. A tab bar moves the button up. */
    bottom?: number | string
    /** Jump to the top, with no smooth scroll. */
    immediate?: boolean
    /** A tap on the top edge of the surface (the status bar) also scrolls to the top. */
    statusBarTap?: boolean
    labels?: Partial<BackTopLabels>
  }>(),
  { offset: 200, right: 16, bottom: 24, immediate: false, statusBarTap: false },
)
const emit = defineEmits<{
  /** The button was pressed. The scroll to the top starts after it. */
  click: [event: MouseEvent]
}>()

const text = computed<BackTopLabels>(() => ({ ...BACK_TOP_LABELS, ...props.labels }))
const el = ref<HTMLElement | null>(null)
useGlass(el, { material: 'regular' })
const { pressed, on } = usePress()
const { scroller, inSurface } = useSurface()

const past = ref(false)
// A keyboard user keeps the button while it has the focus.
const keyFocus = ref(false)
const visible = computed(() => past.value || keyFocus.value)
const lift = ref(0)
const px = (v: number | string) => (typeof v === 'number' ? `${v}px` : v)

const source = () => scrollTarget(props.target, scroller.value)
function top() {
  scrollToTop(source(), props.immediate)
}
function click(e: MouseEvent) {
  emit('click', e)
  top()
}

let stops: (() => void)[] = []
let bar: HTMLElement | null = null
const ro = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(() => place())
function place() {
  if (!el.value) return
  const found = tabBarLift(el.value)
  lift.value = found.lift
  if (found.tabBar === bar) return
  if (bar) ro?.unobserve(bar)
  bar = found.tabBar
  if (bar) ro?.observe(bar)
}
function track() {
  stops.forEach((s) => s())
  stops = []
  if (!el.value) return
  stops.push(trackScrollPast(source(), () => props.offset, (p) => (past.value = p)))
  if (props.statusBarTap) {
    const area = el.value.closest<HTMLElement>('.lg-surface') ?? document.documentElement
    stops.push(attachStatusBarTap(area, top))
  }
}
onMounted(() => {
  track()
  place()
  addEventListener('resize', place)
})
watch([() => props.target, () => props.statusBarTap, scroller], () => nextTick(track))
watch(visible, (v) => {
  // The tab bar can come or go while the button is hidden.
  if (v) place()
  wake(500)
})
onBeforeUnmount(() => {
  stops.forEach((s) => s())
  ro?.disconnect()
  removeEventListener('resize', place)
})
</script>

<template>
  <button
    ref="el"
    type="button"
    class="lg-glass lg-backtop lg-interactive"
    :class="{ 'is-visible': visible, 'is-fixed': !inSurface, 'has-tabbar': lift > 0, 'is-pressed': pressed }"
    :style="{ '--lg-backtop-right': px(right), '--lg-backtop-bottom': px(bottom), '--lg-backtop-lift': lift ? `${lift}px` : undefined }"
    :aria-label="text.label"
    v-on="on"
    @click="click"
    @focus="keyFocus = el?.matches(':focus-visible') ?? false"
    @blur="keyFocus = false"
  >
    <slot><IconArrowUp /></slot>
  </button>
</template>
