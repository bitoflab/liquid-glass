<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch, type Component } from 'vue'
import { useGlass } from '../composables/useGlass'
import { capture, trackScrollDown, wake } from '@bitoflab/liquid-glass-core'
import { useSurface } from '../composables/context'

export interface TabItem {
  value: string | number
  label: string
  icon?: Component
}

/**
 * The iOS 26 and 27 tab bar: a floating glass capsule. The selection can be dragged.
 *
 * Slots: `icon` ({ item, selected }), `accessory` (a separate glass button
 * next to the bar, such as Search), `bottom-accessory` ({ placement }: a glass
 * bar above the tab bar, such as a mini player).
 *
 * With `minimize="onScrollDown"` the bar shrinks to one round button when the
 * content scrolls down, and the bottom accessory moves into the same row
 * (`placement` is then `inline`). Scrolling up or a tap on the button expands it.
 */
const props = withDefaults(
  defineProps<{
    items: TabItem[]
    label?: string
    /** When the bar shrinks to one button. */
    minimize?: 'never' | 'onScrollDown'
  }>(),
  { minimize: 'never' },
)
const model = defineModel<string | number>()
const minimized = defineModel<boolean>('minimized', { default: false })
const slots = defineSlots<{
  icon?: (p: { item: TabItem; selected: boolean }) => unknown
  accessory?: () => unknown
  'bottom-accessory'?: (p: { placement: 'expanded' | 'inline' }) => unknown
}>()

const root = ref<HTMLElement | null>(null)
const main = ref<HTMLElement | null>(null)
const bar = ref<HTMLElement | null>(null)
const bottom = ref<HTMLElement | null>(null)
const indicator = ref<HTMLElement | null>(null)
const tabs = ref<HTMLElement[]>([])
useGlass(bar, { material: 'regular' })
// The selection pill becomes a lens while it is dragged.
useGlass(indicator, { material: 'clear', magnify: 1.08, refraction: 14, bezel: 14 })
useGlass(bottom, { material: 'regular' })

const index = computed(() => Math.max(0, props.items.findIndex((i) => i.value === model.value)))
const box = ref({ left: 0, width: 0 })
const active = ref(false)
const dragLeft = ref<number | null>(null)

// Tab positions relative to the bar (tabs sit in their own positioned row).
function rectOf(i: number) {
  const t = tabs.value[i]
  const m = main.value
  if (!t || !m) return { left: 0, width: 0 }
  return { left: t.getBoundingClientRect().left - m.getBoundingClientRect().left, width: t.offsetWidth }
}
function measure() {
  if (tabs.value[index.value]) box.value = rectOf(index.value)
}
watch(index, () => nextTick(measure))
let ro: ResizeObserver | null = null
onMounted(() => {
  measure()
  ro = new ResizeObserver(measure)
  if (main.value) ro.observe(main.value)
})
onBeforeUnmount(() => ro?.disconnect())

// Minimize on scroll down, as `tabBarMinimizeBehavior(.onScrollDown)`.
const { scroller } = useSurface()
let stopScroll: (() => void) | null = null
function track() {
  stopScroll?.()
  stopScroll = null
  if (props.minimize !== 'onScrollDown' || !root.value) return
  stopScroll = trackScrollDown(root.value, scroller.value ?? window, (down) => (minimized.value = down), () => minimized.value)
}
onMounted(track)
watch([() => props.minimize, scroller], () => nextTick(track))
onBeforeUnmount(() => stopScroll?.())

// The bar and the accessory change size: a short spring hides the jump.
watch(minimized, () => {
  const before = [main.value, bottom.value].map((el) => el?.getBoundingClientRect())
  nextTick(() => {
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches
    ;[main.value, bottom.value].forEach((el, i) => {
      const a = before[i]
      if (still || !el || !a || !a.width) return
      const b = el.getBoundingClientRect()
      if (!b.width) return
      const dx = a.left + a.width / 2 - (b.left + b.width / 2)
      const dy = a.top + a.height / 2 - (b.top + b.height / 2)
      el.animate(
        [{ transform: `translate(${dx}px, ${dy}px) scale(${a.width / b.width}, ${a.height / b.height})` }, { transform: 'none' }],
        { duration: 450, easing: 'cubic-bezier(0.3, 1.3, 0.5, 1)' },
      )
    })
    wake(500)
    measure()
  })
})

let startX = 0
let startLeft = 0
let moved = false
function hitIndex(clientX: number) {
  return tabs.value.findIndex((t) => {
    const r = t.getBoundingClientRect()
    return clientX >= r.left && clientX <= r.right
  })
}
function down(e: PointerEvent) {
  if (e.button !== 0 || minimized.value) return
  capture(e)
  active.value = true
  moved = false
  startX = e.clientX
  startLeft = box.value.left
}
function move(e: PointerEvent) {
  if (!active.value) return
  const dx = e.clientX - startX
  if (Math.abs(dx) > 4) moved = true
  if (!moved) return
  const max = main.value!.clientWidth - box.value.width - 4
  dragLeft.value = Math.max(4, Math.min(max, startLeft + dx))
}
function up(e: PointerEvent) {
  if (!active.value) return
  let target = hitIndex(e.clientX)
  if (moved && dragLeft.value !== null) {
    const centre = dragLeft.value + box.value.width / 2
    const dist = (i: number) => Math.abs(rectOf(i).left + rectOf(i).width / 2 - centre)
    target = tabs.value.reduce((best, _t, i) => (dist(i) < dist(best) ? i : best), 0)
  }
  if (target >= 0) model.value = props.items[target].value
  active.value = false
  dragLeft.value = null
}
function cancel() {
  active.value = false
  dragLeft.value = null
}
// A tap on the minimized bar expands it.
function expand() {
  if (minimized.value) minimized.value = false
}
function key(e: KeyboardEvent) {
  if (minimized.value) return
  const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
  if (!d) return
  e.preventDefault()
  const next = Math.max(0, Math.min(props.items.length - 1, index.value + d))
  model.value = props.items[next].value
  nextTick(() => tabs.value[next]?.focus())
}
</script>

<template>
  <nav
    ref="root"
    class="lg-tabbar"
    :class="{ 'is-minimized': minimized, 'has-bottom-accessory': slots['bottom-accessory'] }"
    :aria-label="label"
  >
    <div v-if="slots['bottom-accessory']" ref="bottom" class="lg-glass lg-tabbar__bottom-accessory">
      <slot name="bottom-accessory" :placement="minimized ? 'inline' : 'expanded'" />
    </div>
    <div
      ref="main"
      class="lg-tabbar__main"
      @click="expand"
      @pointerdown="down"
      @pointermove="move"
      @pointerup="up"
      @pointercancel="cancel"
    >
      <div ref="bar" class="lg-glass lg-tabbar__bg" />
      <span
        ref="indicator"
        class="lg-tabbar__indicator lg-lens"
        :class="{ 'is-lens': dragLeft !== null }"
        :style="{ width: `${box.width}px`, transform: `translateX(${dragLeft ?? box.left}px) scale(${dragLeft !== null ? 1.16 : 1})` }"
        aria-hidden="true"
      />
      <div class="lg-tabbar__tabs" role="tablist" @keydown="key">
        <button
          v-for="(item, i) in items"
          :key="item.value"
          ref="tabs"
          type="button"
          role="tab"
          class="lg-tabbar__tab"
          :class="{ 'is-selected': i === index }"
          :aria-selected="i === index"
          :aria-expanded="minimized && i === index ? 'false' : undefined"
          :tabindex="i === index ? 0 : -1"
        >
          <slot name="icon" :item="item" :selected="i === index">
            <component :is="item.icon" v-if="item.icon" class="lg-tabbar__icon" />
          </slot>
          <span class="lg-tabbar__label">{{ item.label }}</span>
        </button>
      </div>
    </div>
    <div v-if="$slots.accessory" class="lg-tabbar__accessory"><slot name="accessory" /></div>
  </nav>
</template>
