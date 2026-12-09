<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, useSlots } from 'vue'
import {
  WINDOW_KEYS,
  WINDOW_RAISE_EVENT,
  clampFrame,
  dragBlocked,
  frameDrag,
  raiseWindow,
  sameFrame,
  tileFrame,
  windowKey,
  type TileLayout,
  type WindowControlLabelsPatch,
  type WindowFrame,
  type WindowSize,
} from '@bitoflab/liquid-glass-core'
import { useGlass } from '../composables/useGlass'
import GlassWindowControls from './GlassWindowControls.vue'

/**
 * An app window of iPadOS 26 on a desktop area: a glass frame with the
 * window controls at the top-leading corner, a title bar that moves the
 * window, and a resize handle at the bottom-trailing corner. The window
 * stays inside its positioned parent. A press brings it to the front of
 * the other windows in the same parent.
 *
 * Slots: default (the content), `title` (in place of the title text),
 * `toolbar` (at the trailing end of the title bar).
 */
const props = withDefaults(
  defineProps<{
    title?: string
    /** The accessible name. Default: `title`. */
    label?: string
    /** The smallest width, in px. */
    minWidth?: number
    /** The smallest height, in px. */
    minHeight?: number
    /** The space around a tiled window, in px. */
    gap?: number
    /** False: no resize handle, and Alt+Shift+Arrow does not resize. */
    resizable?: boolean
    /** The tile layouts in the panel of the green button. Default: all. */
    tiles?: TileLayout[]
    /** Texts of the window controls. */
    labels?: WindowControlLabelsPatch
  }>(),
  { minWidth: 240, minHeight: 160, gap: 8, resizable: true },
)
/** The place and the size of the window in its parent, in px. */
const frame = defineModel<WindowFrame>('frame', { default: () => ({ x: 40, y: 40, width: 480, height: 320 }) })
const emit = defineEmits<{
  close: []
  minimize: []
  /** The window moved to a tile layout, or back to its own frame (null). */
  tile: [layout: TileLayout | null]
}>()
const slots = useSlots()

const root = ref<HTMLElement | null>(null)
useGlass(root, { material: 'thick' })

const z = ref(0)
const front = ref(true)
const moving = ref(false)
const dragging = ref<'move' | 'resize' | null>(null)
// The tile layout that the window has now, and its own frame from before.
const layout = ref<TileLayout | null>(null)
let restoreFrame: WindowFrame | null = null

const min = (): WindowSize => ({ width: props.minWidth, height: props.minHeight })
function bounds(): WindowSize {
  const p = root.value?.parentElement
  return p ? { width: p.clientWidth, height: p.clientHeight } : { width: Infinity, height: Infinity }
}
const rtl = () => !!root.value && getComputedStyle(root.value).direction === 'rtl'

function set(next: WindowFrame) {
  if (!sameFrame(next, frame.value)) frame.value = next
}

let motion = 0
/** Moves the window with a spring to `next`. */
function glide(next: WindowFrame) {
  moving.value = true
  clearTimeout(motion)
  motion = window.setTimeout(() => (moving.value = false), 600)
  set(next)
}

/** Moves the window to a tile layout. */
function tile(l: TileLayout) {
  if (!layout.value) restoreFrame = { ...frame.value }
  layout.value = l
  glide(tileFrame(l, bounds(), props.gap))
  emit('tile', l)
}
/** Moves a tiled window back to its own frame. */
function restore() {
  if (!layout.value) return
  layout.value = null
  if (restoreFrame) glide(clampFrame(restoreFrame, bounds(), min()))
  restoreFrame = null
  emit('tile', null)
}
function fullscreen() {
  if (layout.value) restore()
  else tile('fill')
}

/** Brings the window to the front of the other windows in its parent. */
function raise() {
  if (!root.value) return
  z.value = raiseWindow(root.value, z.value)
}
function onRaise(e: Event) {
  front.value = (e as CustomEvent).detail === root.value
}
function press() {
  if (!front.value || !z.value) raise()
}

const drag = frameDrag({
  frame: () => frame.value,
  bounds,
  min,
  rtl,
  onFrame: set,
  onStart: (mode) => {
    dragging.value = mode
    layout.value = null
    restoreFrame = null
  },
  onEnd: () => (dragging.value = null),
})
function barDown(e: PointerEvent) {
  if (!dragBlocked(e.target)) drag.down(e, 'move')
}

function key(e: KeyboardEvent) {
  if (e.shiftKey && !props.resizable) return
  const next = windowKey(e, frame.value, bounds(), min(), rtl())
  if (!next) return
  e.preventDefault()
  layout.value = null
  set(next)
}

// A smaller parent: a tiled window takes its tile again, and other windows move inside.
let parent: HTMLElement | null = null
let ro: ResizeObserver | null = null
function fit() {
  const b = bounds()
  if (!Number.isFinite(b.width)) return
  set(layout.value ? tileFrame(layout.value, b, props.gap) : clampFrame(frame.value, b, min()))
}
onMounted(() => {
  parent = root.value?.parentElement ?? null
  parent?.addEventListener(WINDOW_RAISE_EVENT, onRaise)
  raise()
  fit()
  if (parent) {
    ro = new ResizeObserver(fit)
    ro.observe(parent)
  }
})
onBeforeUnmount(() => {
  parent?.removeEventListener(WINDOW_RAISE_EVENT, onRaise)
  ro?.disconnect()
  clearTimeout(motion)
})

const style = computed(() => ({
  left: `${frame.value.x}px`,
  top: `${frame.value.y}px`,
  width: `${frame.value.width}px`,
  height: `${frame.value.height}px`,
  zIndex: z.value || undefined,
}))
const name = computed(() => props.label ?? props.title)
const keys = computed(() => (props.resizable ? WINDOW_KEYS : WINDOW_KEYS.split(' ').filter((k) => !k.includes('Shift')).join(' ')))
const hasTitle = computed(() => !!(props.title || slots.title))

defineExpose({ tile, restore, raise })
</script>

<template>
  <section
    ref="root"
    class="lg-glass lg-window"
    :class="{ 'is-inactive': !front, 'is-moving': moving, 'is-dragging': dragging === 'move', 'is-resizing': dragging === 'resize', 'is-tiled': !!layout }"
    :style="style"
    :aria-label="name"
    :aria-keyshortcuts="keys"
    tabindex="-1"
    @pointerdown.capture="press"
    @focusin="press"
    @keydown="key"
  >
    <header class="lg-window__bar" @pointerdown="barDown" @pointermove="drag.move" @pointerup="drag.up" @pointercancel="drag.up">
      <GlassWindowControls class="lg-window__controls" :active="front" :tiles="tiles" :labels="labels" @close="emit('close')" @minimize="emit('minimize')" @fullscreen="fullscreen" @tile="tile" />
      <div v-if="hasTitle" class="lg-window__title">
        <slot name="title"><span class="lg-window__title-text">{{ title }}</span></slot>
      </div>
      <div v-if="$slots.toolbar" class="lg-window__toolbar"><slot name="toolbar" /></div>
    </header>
    <div class="lg-window__body"><slot /></div>
    <div
      v-if="resizable"
      class="lg-window__resize"
      aria-hidden="true"
      @pointerdown="drag.down($event, 'resize')"
      @pointermove="drag.move"
      @pointerup="drag.up"
      @pointercancel="drag.up"
    />
  </section>
</template>
