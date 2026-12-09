<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref } from 'vue'
import { WINDOW_LABELS, focusBack, tileKey, windowTiles, type TileLayout, type WindowControlLabels, type WindowControlLabelsPatch } from '@bitoflab/liquid-glass-core'
import { useGlass } from '../composables/useGlass'
import { useSurface } from '../composables/context'
import { useAnchored } from '../composables/useAnchored'
import { IconExpand, IconMinus, IconXmark } from '../icons'

defineOptions({ inheritAttrs: false })

/**
 * The window buttons of iPadOS 26: close (red), minimize (yellow), and full
 * screen (green), as small glass circles. Their symbols show while the
 * pointer is over them. A hover or a long press on the green button opens a
 * glass panel of tile layouts; Arrow Down on it does the same.
 * Attributes such as `class` go to the row of buttons.
 */
const props = withDefaults(
  defineProps<{
    /** False: the window is in the background, and the circles are grey. */
    active?: boolean
    /** The tile layouts in the panel. Default: all. An empty list turns the panel off. */
    tiles?: TileLayout[]
    labels?: WindowControlLabelsPatch
    /** How long a hover or a press on the green button must last to open the panel, in ms. */
    delay?: number
  }>(),
  { active: true, delay: 500 },
)
const emit = defineEmits<{
  close: []
  minimize: []
  fullscreen: []
  /** A tile layout was chosen in the panel. */
  tile: [layout: TileLayout]
}>()

const text = computed<WindowControlLabels>(() => ({ ...WINDOW_LABELS, ...props.labels, layouts: { ...WINDOW_LABELS.layouts, ...props.labels?.layouts } }))
const list = computed(() => windowTiles(props.tiles))
const rows = computed(() => [...new Set(list.value.map((t) => t.row))].map((r) => list.value.filter((t) => t.row === r)))

const COLORS = { close: '#ff5f57', minimize: '#febc2e', fullscreen: '#28c840' }
const closeEl = ref<HTMLElement | null>(null)
const minEl = ref<HTMLElement | null>(null)
const fullEl = ref<HTMLElement | null>(null)
const look = (tint: string) => () => (props.active ? { material: 'tinted' as const, tint, refraction: 6, bezel: 6 } : { material: 'regular' as const, refraction: 6, bezel: 6 })
useGlass(closeEl, look(COLORS.close))
useGlass(minEl, look(COLORS.minimize))
useGlass(fullEl, look(COLORS.fullscreen))

const open = ref(false)
const { overlay, inSurface } = useSurface()
const panel = ref<HTMLElement | null>(null)
useGlass(panel, { material: 'thick' })
const { style } = useAnchored(open, fullEl, panel, overlay, () => 'bottom', 10)

let hoverTimer = 0
let leaveTimer = 0
let pressTimer = 0
// Set when a long press opened the panel: the click of that press must not go full screen.
let swallow = false
let byKey = false

function show(keys: boolean) {
  if (!list.value.length) return
  byKey = keys
  open.value = true
}
function hide() {
  open.value = false
}
function clearTimers() {
  clearTimeout(hoverTimer)
  clearTimeout(leaveTimer)
  clearTimeout(pressTimer)
}
onBeforeUnmount(clearTimers)

function enter(e: PointerEvent) {
  if (e.pointerType !== 'mouse') return
  clearTimeout(leaveTimer)
  if (!open.value) hoverTimer = window.setTimeout(() => show(false), props.delay)
}
function leave(e: PointerEvent) {
  if (e.pointerType !== 'mouse') return
  clearTimeout(hoverTimer)
  // Time to move the pointer from the button to the panel.
  if (open.value && !byKey) leaveTimer = window.setTimeout(hide, 300)
}
function down(e: PointerEvent) {
  if (e.button !== 0 || e.pointerType === 'mouse') return
  swallow = false
  pressTimer = window.setTimeout(() => {
    swallow = true
    show(false)
  }, props.delay)
}
function up() {
  clearTimeout(pressTimer)
}
function fullscreen() {
  clearTimers()
  if (swallow) {
    swallow = false
    return
  }
  hide()
  emit('fullscreen')
}
function greenKey(e: KeyboardEvent) {
  if (e.key !== 'ArrowDown' || !list.value.length) return
  e.preventDefault()
  show(true)
  nextTick(focusFirst)
}
function focusFirst() {
  if (byKey) panel.value?.querySelector<HTMLElement>('.lg-winctl__tile')?.focus({ preventScroll: true })
}
function choose(layout: TileLayout) {
  const had = !!panel.value?.contains(document.activeElement)
  hide()
  emit('tile', layout)
  if (had) focusBack(fullEl.value)
}
function panelKey(e: KeyboardEvent) {
  if (e.key === 'Tab') {
    hide()
    focusBack(fullEl.value)
    return
  }
  const t = panel.value && tileKey(panel.value, e.key)
  if (!t) return
  e.preventDefault()
  t.focus()
}
</script>

<template>
  <div v-bind="$attrs" class="lg-winctl" :class="{ 'is-inactive': !active, 'is-open': open }" role="group" :aria-label="text.group">
    <button ref="closeEl" type="button" class="lg-glass lg-winctl__button lg-winctl__button--close" :aria-label="text.close" @click="emit('close')">
      <IconXmark class="lg-winctl__symbol" />
    </button>
    <button ref="minEl" type="button" class="lg-glass lg-winctl__button lg-winctl__button--minimize" :aria-label="text.minimize" @click="emit('minimize')">
      <IconMinus class="lg-winctl__symbol" />
    </button>
    <button
      ref="fullEl"
      type="button"
      class="lg-glass lg-winctl__button lg-winctl__button--fullscreen"
      :aria-label="text.fullscreen"
      :aria-haspopup="list.length ? 'menu' : undefined"
      :aria-expanded="list.length ? open : undefined"
      @click="fullscreen"
      @keydown="greenKey"
      @pointerenter="enter"
      @pointerleave="leave"
      @pointerdown="down"
      @pointerup="up"
      @pointercancel="up"
      @contextmenu.prevent
    >
      <IconExpand class="lg-winctl__symbol" />
    </button>
  </div>
  <Teleport :to="overlay" defer>
    <div class="lg-layer lg-layer--passive" :class="{ 'lg-layer--fixed': !inSurface }">
      <Transition name="lg-grow" @after-enter="focusFirst">
        <div
          v-if="open"
          ref="panel"
          class="lg-glass lg-winctl__panel"
          :style="style"
          role="menu"
          :aria-label="text.tile"
          @keydown="panelKey"
          @pointerenter="clearTimers"
          @pointerleave="leave"
        >
          <div class="lg-winctl__title" aria-hidden="true">{{ text.tile }}</div>
          <div v-for="(row, r) in rows" :key="r" class="lg-winctl__row">
            <button
              v-for="t in row"
              :key="t.layout"
              type="button"
              role="menuitem"
              class="lg-winctl__tile"
              :class="{ 'is-wide': t.wide }"
              :aria-label="t.wide ? undefined : text.layouts[t.layout]"
              :title="t.wide ? undefined : text.layouts[t.layout]"
              @click="choose(t.layout)"
            >
              <span class="lg-winctl__screen">
                <span class="lg-winctl__area" :style="{ left: `${t.left}%`, top: `${t.top}%`, width: `${t.width}%`, height: `${t.height}%` }" />
              </span>
              <span v-if="t.wide" class="lg-winctl__label">{{ text.layouts[t.layout] }}</span>
            </button>
          </div>
        </div>
      </Transition>
    </div>
  </Teleport>
</template>
