<script setup lang="ts">
import { Fragment, nextTick, onBeforeUnmount, onMounted, onUpdated, reactive, ref, useId, useSlots, watch, type FunctionalComponent, type Ref, type VNode } from 'vue'
import { allowTabChange, attachTabTrack, centerTab, rovingKey, tabValue, trackStuck, type TabTrack } from '@bitoflab/liquid-glass-core'
import { useGlass } from '../composables/useGlass'
import GlassBadge from './GlassBadge.vue'
import GlassTab from './GlassTab.vue'

/**
 * A header of tabs and the panels under it. Put one GlassTab in the default
 * slot for each tab.
 *
 * - `variant="segmented"`: the titles share a glass capsule, as a segmented
 *   control. Use it for a few tabs.
 * - `variant="line"`: a row of titles that scrolls sideways, with a glass
 *   capsule behind the active title. Use it for many tabs.
 *
 * `v-model` is the `name` of the active tab, or its index when the tab has no
 * name. Arrow Left / Right, Home and End choose a tab and skip disabled tabs.
 */
const props = withDefaults(
  defineProps<{
    variant?: 'segmented' | 'line'
    /** A horizontal swipe on the panels moves to the next or the previous tab. */
    swipeable?: boolean
    /** The panels slide when the tab changes. */
    animated?: boolean
    /** A panel renders the first time that it shows. */
    lazy?: boolean
    /** The header stays at the top of the scroll box while the content scrolls. */
    sticky?: boolean
    /** The distance of the sticky header from the top of the scroll box, in px. */
    offsetTop?: number
    /**
     * Runs before the tab changes, with the new value. Return false, or a
     * promise of false, to cancel the change.
     */
    beforeChange?: (name: string | number) => unknown
    /** The accessible name of the row of tabs. */
    label?: string
  }>(),
  { variant: 'segmented', swipeable: false, animated: false, lazy: false, sticky: false, offsetTop: 0 },
)
const model = defineModel<string | number>()
const emit = defineEmits<{
  /** The active tab changed. */
  change: [name: string | number, title: string]
  /** A tab title was clicked, also a disabled one. */
  'click-tab': [tab: { name: string | number; title: string; disabled: boolean; event: MouseEvent }]
}>()

interface TabInfo {
  value: string | number
  title: string
  badge?: number | string
  dot: boolean
  disabled: boolean
  titleSlot?: () => VNode[]
  vnode: VNode
}

const slots = useSlots()
const id = useId()
const header = ref<HTMLElement | null>(null)
const nav = ref<HTMLElement | null>(null)
const track = ref<HTMLElement | null>(null)
const indicator = ref<HTMLElement | null>(null)
// Refs inside the v-for of the template are arrays: set them with functions.
const bind = (r: Ref<HTMLElement | null>) => (el: unknown) => (r.value = (el as HTMLElement | null) ?? null)
const refs = { header: bind(header), nav: bind(nav), track: bind(track), indicator: bind(indicator) }
useGlass(indicator, () => (props.variant === 'segmented' ? { material: 'clear', magnify: 1.1, refraction: 10, bezel: 10 } : { material: 'regular' }))

/** Renders the `#title` slot of a GlassTab. */
const TitleSlot: FunctionalComponent<{ fn: () => VNode[] }> = (p) => p.fn()
TitleSlot.props = ['fn']

// The tabs and the active index of the last render. Event handlers read them.
let tabs: TabInfo[] = []
let active = 0
const flag = (v: unknown) => v !== undefined && v !== null && v !== false
function flatten(nodes: VNode[] | undefined, out: VNode[] = []): VNode[] {
  for (const n of nodes ?? []) {
    if (n.type === Fragment && Array.isArray(n.children)) flatten(n.children as VNode[], out)
    else if (n.type === GlassTab) out.push(n)
  }
  return out
}
/** Reads the GlassTab children. The template calls it once per render. */
function collect() {
  tabs = flatten(slots.default?.() as VNode[] | undefined).map((vnode, i) => {
    const p = (vnode.props ?? {}) as Record<string, unknown>
    const s = vnode.children as Record<string, unknown> | null
    return {
      value: tabValue(p.name as string | number | undefined, i),
      title: (p.title as string | undefined) ?? '',
      badge: p.badge as number | string | undefined,
      dot: flag(p.dot),
      disabled: flag(p.disabled),
      titleSlot: typeof s?.title === 'function' ? (s.title as () => VNode[]) : undefined,
      vnode,
    }
  })
  const i = tabs.findIndex((t) => t.value === model.value)
  active = i >= 0 ? i : Math.max(0, tabs.findIndex((t) => !t.disabled))
  return { list: tabs, current: active }
}

/** The values of the panels that showed once, for `lazy`. */
const seen = reactive(new Set<string | number>())
watch(model, (v) => v !== undefined && seen.add(v), { immediate: true })

let pending = 0
/** Makes tab `i` active, after `beforeChange`. Resolves false when it does not change. */
async function select(i: number): Promise<boolean> {
  const t = tabs[i]
  if (!t || t.disabled) return false
  if (i === active) return true
  const ticket = ++pending
  if (!(await allowTabChange(props.beforeChange, t.value))) return false
  // A newer choice came while the hook ran.
  if (ticket !== pending) return false
  if (tabs[active]) seen.add(tabs[active].value)
  model.value = t.value
  emit('change', t.value, t.title)
  return true
}

function press(t: TabInfo, i: number, event: MouseEvent) {
  emit('click-tab', { name: t.value, title: t.title, disabled: t.disabled, event })
  void select(i)
}

const buttons = () => [...(nav.value?.querySelectorAll<HTMLElement>(':scope > .lg-tabs__tab') ?? [])]
async function key(e: KeyboardEvent) {
  const rtl = getComputedStyle(nav.value!).direction === 'rtl'
  const i = rovingKey(tabs.length, active, e.key, { rtl, skip: (j) => tabs[j].disabled })
  if (i < 0) return
  e.preventDefault()
  const ok = await select(i)
  await nextTick()
  buttons()[ok ? i : active]?.focus()
}

// The indicator follows the active title.
const box = ref({ left: 0, width: 0 })
function measure() {
  const b = buttons()[active]
  if (!b) return
  if (b.offsetLeft !== box.value.left || b.offsetWidth !== box.value.width) box.value = { left: b.offsetLeft, width: b.offsetWidth }
}

let ctl: TabTrack | null = null
let ro: ResizeObserver | null = null
/** Shows the active tab: the panel, the title in the row and the indicator. */
function show(animate: boolean) {
  measure()
  if (nav.value && props.variant === 'line') centerTab(nav.value, buttons()[active], animate)
  ctl?.go(active, animate && props.animated)
}
onMounted(() => {
  ctl = attachTabTrack(track.value!, { active: () => active, onSwipe: select })
  ro = new ResizeObserver(measure)
  ro.observe(nav.value!)
  show(false)
})
onUpdated(measure)
onBeforeUnmount(() => {
  ctl?.destroy()
  ro?.disconnect()
})
watch(model, () => show(true), { flush: 'post' })
watch(() => props.variant, () => nextTick(() => show(false)))

const stuck = ref(false)
let unstick: (() => void) | null = null
watch(
  [header, () => props.sticky, () => props.offsetTop],
  ([el, on, top]) => {
    unstick?.()
    unstick = null
    stuck.value = false
    if (el && on) unstick = trackStuck(el, top, (s) => (stuck.value = s))
  },
  { flush: 'post', immediate: true },
)
onBeforeUnmount(() => unstick?.())
</script>

<template>
  <div
    class="lg-tabs"
    :class="[`lg-tabs--${variant}`, { 'is-sliding': animated || swipeable, 'is-swipeable': swipeable, 'is-sticky': sticky }]"
  >
    <!-- One pass over the GlassTab children per render. -->
    <template v-for="{ list, current } in [collect()]" :key="0">
      <div :ref="refs.header" class="lg-tabs__header" :class="{ 'is-stuck': stuck }" :style="sticky ? { top: `${offsetTop}px` } : undefined">
        <div :ref="refs.nav" class="lg-tabs__nav" :class="{ 'lg-segmented': variant === 'segmented' }" role="tablist" :aria-label="label" @keydown="key">
          <span
            :ref="refs.indicator"
            class="lg-tabs__indicator"
            :class="variant === 'segmented' ? 'lg-segmented__indicator lg-lens' : 'lg-glass'"
            :style="{ width: `${box.width}px`, transform: `translateX(${box.left}px)` }"
            aria-hidden="true"
          >
            <span v-if="variant === 'segmented'" class="lg-lens__cover" />
          </span>
          <button
            v-for="(t, i) in list"
            :id="`${id}-tab-${i}`"
            :key="t.value"
            type="button"
            role="tab"
            class="lg-tabs__tab"
            :class="{ 'lg-segmented__item': variant === 'segmented', 'is-selected': i === current, 'is-disabled': t.disabled }"
            :aria-selected="i === current"
            :aria-controls="`${id}-panel-${i}`"
            :aria-disabled="t.disabled || undefined"
            :tabindex="i === current ? 0 : -1"
            @click="press(t, i, $event)"
          >
            <GlassBadge :value="t.badge" :dot="t.dot">
              <span class="lg-tabs__title"><TitleSlot v-if="t.titleSlot" :fn="t.titleSlot" /><template v-else>{{ t.title }}</template></span>
            </GlassBadge>
          </button>
        </div>
      </div>
      <div :ref="refs.track" class="lg-tabs__track">
        <div
          v-for="(t, i) in list"
          :id="`${id}-panel-${i}`"
          :key="t.value"
          class="lg-tabs__panel"
          :class="{ 'is-active': i === current }"
          role="tabpanel"
          :aria-labelledby="`${id}-tab-${i}`"
          :tabindex="i === current ? 0 : undefined"
          :hidden="!(animated || swipeable) && i !== current"
          :inert="(animated || swipeable) && i !== current"
        >
          <component :is="t.vnode" v-if="!lazy || i === current || seen.has(t.value)" />
        </div>
      </div>
    </template>
  </div>
</template>
