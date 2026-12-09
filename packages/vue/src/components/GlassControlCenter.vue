<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch, type Component } from 'vue'
import {
  CONNECTIVITY,
  CONNECTIVITY_TOGGLES,
  CONTROL_CENTER_LABELS,
  dragPasses,
  focusBack,
  focusOverlay,
  holdGesture,
  holdPageScroll,
  keysFor,
  scrollToVerticalPage,
  toggleConnectivity,
  verticalDrag,
  verticalPageAt,
  wake,
  type Connectivity,
  type ConnectivityKey,
  type ControlCenterLabels,
} from '@bitoflab/liquid-glass-core'
import { useGlass } from '../composables/useGlass'
import { useSurface } from '../composables/context'
import { IconAirplane, IconBluetooth, IconRadio, IconWifi } from '../icons'
import GlassPageControl from './GlassPageControl.vue'

defineOptions({ inheritAttrs: false })

/**
 * The iOS 26 Control Center: modules on a grid of 4 columns over a dimmed,
 * blurred page. Put GlassControlButton, GlassControlSlider, a compact
 * GlassNowPlaying or any element with `data-size` in the default slot.
 * The built-in Connectivity module comes first on the first page.
 *
 * With `pages` above 1, the pages scroll up and down, and page dots show at
 * the trailing edge. The default slot gets `{ page }`, from 0.
 *
 * A drag down from the top edge of the parent element opens it. A drag up,
 * a press on the empty backdrop or Escape closes it. Attributes such as
 * `class` go to the Control Center element.
 */
const props = withDefaults(
  defineProps<{
    /** The number of pages. */
    pages?: number
    /** The height in px of the band at the top of the parent where a drag down opens Control Center. 0 turns it off. */
    edge?: number
    labels?: Partial<ControlCenterLabels>
  }>(),
  { pages: 1, edge: 32 },
)
const open = defineModel<boolean>('open', { default: false })
/** The page that shows, from 0. */
const page = defineModel<number>('page', { default: 0 })
/** The Connectivity toggles. `null` removes the module. */
const connectivity = defineModel<Connectivity | null>('connectivity', { default: () => ({ ...CONNECTIVITY }) })

const ICON: Record<string, Component> = { airplane: IconAirplane, radio: IconRadio, wifi: IconWifi, bluetooth: IconBluetooth }
const text = computed<ControlCenterLabels>(() => ({ ...CONTROL_CENTER_LABELS, ...props.labels }))
const count = computed(() => Math.max(1, Math.floor(props.pages)))

const { overlay, inSurface, theme } = useSurface()
const anchor = ref<HTMLElement | null>(null)
const root = ref<HTMLElement | null>(null)
const backdrop = ref<HTMLElement | null>(null)
const pagesEl = ref<HTMLElement | null>(null)
const platter = ref<HTMLElement | null>(null)
const panel = ref<HTMLElement | null>(null)
const setPlatter = (el: unknown) => (platter.value = (el as HTMLElement | null) ?? null)

// The backdrop is glass that blurs and dims the page. The modules are glass inside it, so they see the dimmed page too.
useGlass(backdrop, () => ({ material: 'regular', blur: 18, refraction: 0, bezel: 0, dim: theme.value === 'dark' ? 'rgba(0, 0, 0, 0.42)' : 'rgba(0, 0, 0, 0.26)' }))
useGlass(platter, { material: 'regular' })
useGlass(panel, { material: 'regular' })

// ————— Open and close drags —————

const dragging = ref(false)
/** 0 (closed) to 1 (open) during a drag, and during the close that follows it. */
const progress = ref<number | null>(null)
const shown = computed(() => open.value || dragging.value)
const region = () => anchor.value?.parentElement ?? null
const length = () => (root.value?.clientHeight || region()?.clientHeight || 600) * 0.45

function settle(stayOpen: boolean) {
  dragging.value = false
  if (stayOpen) progress.value = null
  // Else the progress stays for the close transition. `after-leave` clears it.
  open.value = stayOpen
  wake(800)
}
let unEdge: (() => void) | null = null
onMounted(() => {
  unEdge = verticalDrag(document, {
    direction: 'down',
    can: (_t, x, y) => {
      const p = region()
      if (open.value || props.edge <= 0 || !p) return false
      const r = p.getBoundingClientRect()
      return x >= r.left && x <= r.right && y >= r.top && y <= r.top + props.edge
    },
    move: (d) => {
      dragging.value = true
      progress.value = Math.min(1, d / length())
      wake(300)
    },
    end: (d, v) => settle(dragPasses(d, v, length())),
  })
})
// A drag up closes. It starts on the backdrop or a module, but not on a slider or a field,
// and only on the last page: a drag up on another page scrolls to the next page.
const CONTROL = 'input,textarea,select,[contenteditable]:not([contenteditable="false"]),[role="slider"],.lg-ctlslider'
const atEnd = () => {
  const el = pagesEl.value
  return !el || el.scrollTop + el.clientHeight >= el.scrollHeight - 2
}
let unClose: (() => void) | null = null
watch(
  root,
  (el) => {
    unClose?.()
    unClose = null
    if (!el) return
    unClose = verticalDrag(el, {
      direction: 'up',
      can: (t) => open.value && !expanded.value && atEnd() && !(t instanceof Element && t.closest(CONTROL)),
      move: (d) => {
        dragging.value = true
        progress.value = Math.max(0, 1 - d / length())
        wake(300)
      },
      end: (d, v) => settle(!dragPasses(d, v, length())),
    })
  },
  { flush: 'post' },
)
const style = computed(() => (progress.value === null ? undefined : { '--lg-cc-p': progress.value }))

// ————— A press on the empty backdrop —————

const MODULE = '.lg-cc__grid > *, .lg-cc__dots, .lg-cc__expanded'
let downOut = false
function backdropDown(e: PointerEvent) {
  downOut = !(e.target as Element).closest(MODULE)
}
function backdropClick(e: MouseEvent) {
  // Only a press that starts and ends outside the modules: not the end of a long press.
  if (!downOut || (e.target as Element).closest(MODULE)) return
  if (expanded.value) collapse()
  else open.value = false
}

// ————— Pages —————

let heading = -1
function onScroll() {
  const el = pagesEl.value
  if (!el) return
  wake(300)
  const i = verticalPageAt(el)
  // A smooth scroll to a page passes the pages between: report only its end.
  if (heading >= 0) {
    if (i !== heading) return
    heading = -1
  }
  if (i !== page.value) page.value = i
}
watch(page, (i) => {
  const el = pagesEl.value
  if (!el || verticalPageAt(el) === i) return
  heading = i
  scrollToVerticalPage(el, i)
})
watch(pagesEl, (el) => el && (el.scrollTop = Math.min(page.value, count.value - 1) * el.clientHeight), { flush: 'post' })

// ————— Connectivity —————

const expanded = ref(false)
const hold = holdGesture(() => expand())
onBeforeUnmount(hold.end)
function flip(key: ConnectivityKey) {
  if (connectivity.value) connectivity.value = toggleConnectivity(connectivity.value, key)
}
function press(e: MouseEvent, key: ConnectivityKey) {
  // The click after a long press belongs to the expand.
  if (hold.consumed()) {
    e.stopPropagation()
    return
  }
  flip(key)
}
function expand() {
  if (expanded.value || !connectivity.value) return
  expanded.value = true
  wake(700)
  nextTick(() => panel.value?.querySelector<HTMLElement>('button')?.focus({ preventScroll: true }))
}
function collapse() {
  const had = panel.value?.contains(document.activeElement)
  expanded.value = false
  wake(700)
  if (had) nextTick(() => platter.value?.querySelector<HTMLElement>('button')?.focus({ preventScroll: true }))
}

// ————— Focus, Escape, page scroll —————

let back: HTMLElement | null = null
let release: (() => void) | null = null
function esc(e: KeyboardEvent) {
  // A menu or a dialog over Control Center keeps its own Escape.
  if (e.key !== 'Escape' || !keysFor(root.value)) return
  e.preventDefault()
  if (expanded.value) collapse()
  else open.value = false
}
watch(
  open,
  (v) => {
    release?.()
    release = null
    wake(700)
    if (v) {
      const a = document.activeElement as HTMLElement | null
      if (!root.value?.contains(a)) back = a
      document.addEventListener('keydown', esc)
      release = holdPageScroll(() => [root.value])
      nextTick(() => root.value && focusOverlay(root.value))
      return
    }
    document.removeEventListener('keydown', esc)
    expanded.value = false
    const el = back
    back = null
    // Give the focus back only when it is in the closing Control Center, or nowhere.
    const a = document.activeElement
    if (el?.isConnected && el !== document.body && (!a || a === document.body || root.value?.contains(a))) focusBack(el)
  },
  { immediate: true },
)
// Control Center that mounts open: focus it once it is in the overlay layer.
watch(root, (el) => el && open.value && focusOverlay(el), { flush: 'post' })
onBeforeUnmount(() => {
  document.removeEventListener('keydown', esc)
  release?.()
  unEdge?.()
  unClose?.()
})
</script>

<template>
  <span ref="anchor" class="lg-cc__anchor" hidden />
  <Teleport :to="overlay" defer>
    <div class="lg-layer" :class="{ 'lg-layer--fixed': !inSurface }">
      <Transition name="lg-cc" @after-leave="progress = null">
        <section
          v-if="shown"
          ref="root"
          v-bind="$attrs"
          class="lg-cc"
          :class="{ 'is-dragging': dragging, 'is-expanded': expanded }"
          :style="style"
          role="dialog"
          aria-modal="true"
          :aria-label="text.label"
          tabindex="-1"
        >
          <div ref="backdrop" class="lg-cc__backdrop lg-glass" @pointerdown="backdropDown" @click="backdropClick">
            <div class="lg-cc__body">
              <div ref="pagesEl" class="lg-cc__pages" @scroll.passive="onScroll" @wheel.passive="heading = -1" @touchstart.passive="heading = -1">
                <div v-for="i in count" :key="i" class="lg-cc__page">
                  <div class="lg-cc__grid">
                    <div
                      v-if="i === 1 && connectivity"
                      :ref="setPlatter"
                      class="lg-cc__connectivity lg-glass"
                      data-size="2x2"
                      role="group"
                      :aria-label="text.connectivity"
                      @pointerdown="hold.down"
                      @pointermove="hold.move"
                      @pointerup="hold.end"
                      @pointercancel="hold.end"
                      @pointerleave="hold.end"
                      @contextmenu.prevent="expand"
                    >
                      <button
                        v-for="t in CONNECTIVITY_TOGGLES"
                        :key="t.key"
                        type="button"
                        class="lg-cc__toggle"
                        :class="{ 'is-on': connectivity[t.key] }"
                        :style="{ '--lg-tint': t.tint }"
                        :aria-pressed="connectivity[t.key]"
                        :aria-label="text[t.key]"
                        @click="press($event, t.key)"
                      >
                        <component :is="ICON[t.icon]" />
                      </button>
                    </div>
                    <slot :page="i - 1" />
                  </div>
                </div>
              </div>
              <GlassPageControl v-if="count > 1" v-model="page" class="lg-cc__dots" :count="count" :background="false" :label="text.pages" />
              <Transition name="lg-cc-expand">
                <div v-if="expanded && connectivity" ref="panel" class="lg-cc__expanded lg-glass" role="group" :aria-label="text.connectivity">
                  <div v-for="t in CONNECTIVITY_TOGGLES" :key="t.key" class="lg-cc__cell">
                    <button
                      type="button"
                      class="lg-cc__toggle"
                      :class="{ 'is-on': connectivity[t.key] }"
                      :style="{ '--lg-tint': t.tint }"
                      :aria-pressed="connectivity[t.key]"
                      :aria-label="text[t.key]"
                      @click="flip(t.key)"
                    >
                      <component :is="ICON[t.icon]" />
                    </button>
                    <span class="lg-cc__name" aria-hidden="true">{{ text[t.key] }}</span>
                    <span class="lg-cc__state" aria-hidden="true">{{ connectivity[t.key] ? text.on : text.off }}</span>
                  </div>
                </div>
              </Transition>
            </div>
          </div>
        </section>
      </Transition>
    </div>
  </Teleport>
</template>
