<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import {
  CROPPER_LABELS,
  CROP_ASPECTS,
  CROP_HANDLES,
  aspectOrientation,
  clampCrop,
  cropFits,
  cropFrame,
  cropGesture,
  cropHandleKey,
  cropImageTransform,
  cropRatio,
  cropToCanvas,
  cropTurnMotion,
  fitCrop,
  flipCrop,
  frameCrop,
  largestCrop,
  orientedSize,
  panCrop,
  quarterTurn,
  resizeCropFrame,
  sameCrop,
  turnAspect,
  turnCropLeft,
  zoomCrop,
  type CropBox,
  type CropCanvasOptions,
  type CropHandle,
  type CropperLabels,
  type CropRect,
  type CropSize,
  type CropView,
} from '@bitoflab/liquid-glass-core'
import { IconAspectRatio, IconFlipHorizontal, IconRotateLeft } from '../icons'
import GlassButton from './GlassButton.vue'
import GlassDial from './GlassDial.vue'
import GlassMenu, { type MenuItem } from './GlassMenu.vue'

/**
 * The crop tool of Photos: the picture under a crop frame with corner and
 * edge handles, a dimmed area outside the frame, a straighten dial, rotate
 * and flip buttons, and an aspect ratio menu. The picture moves and zooms
 * under the frame (drag, wheel, pinch).
 */
const props = withDefaults(
  defineProps<{
    src: string
    alt?: string
    /** The `crossorigin` of the picture. Set it for `toCanvas()` with a picture from another origin. */
    crossorigin?: '' | 'anonymous' | 'use-credentials'
    /** The aspect ratios of the menu, in landscape form. */
    aspects?: string[]
    labels?: Partial<CropperLabels>
    disabled?: boolean
  }>(),
  { aspects: () => CROP_ASPECTS, disabled: false },
)
/** The crop in px of the picture after the quarter turns and the mirror. Null: the largest crop. */
const crop = defineModel<CropRect | null>('crop', { default: null })
/** The straighten angle in degrees, from -45 to 45. */
const angle = defineModel<number>('angle', { default: 0 })
/** `original`, `free`, `square` or `w:h`, such as `16:9` or `9:16`. */
const aspect = defineModel<string>('aspect', { default: 'free' })
/** The quarter turns in degrees, clockwise: 0, 90, 180 or 270. */
const rotation = defineModel<number>('rotation', { default: 0 })
/** Mirrored left to right. */
const flip = defineModel<boolean>('flip', { default: false })

const text = computed<CropperLabels>(() => ({ ...CROPPER_LABELS, ...props.labels }))
const stage = ref<HTMLElement | null>(null)
const content = ref<HTMLElement | null>(null)
const img = ref<HTMLImageElement | null>(null)
const natural = ref<CropSize | null>(null)
const area = ref<CropBox>({ left: 0, top: 0, width: 0, height: 0 })
/** The frame while a handle drags, and the view that stays still under it. */
const drag = ref<{ handle: CropHandle; view: CropView; start: CropBox; box: CropBox; x: number; y: number } | null>(null)
const adjusting = ref(false)
const settling = ref(false)

const size = computed(() => (natural.value ? orientedSize(natural.value, rotation.value) : null))
const ratio = computed(() => (size.value ? cropRatio(aspect.value, size.value) : null))
/** The crop on show: the model, or the largest crop until the model has one. */
const shown = computed(() => crop.value ?? (size.value ? largestCrop(size.value, angle.value, ratio.value) : null))
const view = computed(() => drag.value?.view ?? (shown.value && area.value.width ? fitCrop(shown.value, area.value) : null))
const frame = computed(() => drag.value?.box ?? (shown.value && view.value ? cropFrame(shown.value, view.value, angle.value) : null))
const imageStyle = computed(() => {
  if (!natural.value || !view.value) return { visibility: 'hidden' as const }
  return { width: `${natural.value.w}px`, height: `${natural.value.h}px`, transform: cropImageTransform(view.value, angle.value, rotation.value, flip.value, natural.value) }
})
const frameStyle = computed(() => {
  const f = frame.value
  return f ? { left: `${f.left}px`, top: `${f.top}px`, width: `${f.width}px`, height: `${f.height}px` } : { visibility: 'hidden' as const }
})
const changed = computed(() => {
  if (angle.value || quarterTurn(rotation.value) || flip.value) return true
  if (!natural.value || !crop.value) return false
  return !sameCrop(crop.value, largestCrop(natural.value, 0, cropRatio(aspect.value, natural.value)), 1)
})

// The crop before the straighten angle changed it. Back at a smaller angle, the crop grows back.
let base: CropRect | null = null
let mine: CropRect | null = null
function setCrop(next: CropRect, keepBase = false) {
  if (!keepBase) base = null
  mine = next
  crop.value = next
}
// A crop from the parent (not an echo of ours) starts a new base.
watch(crop, (c) => !sameCrop(c, mine, 1e-6) && (base = null))

function onLoad() {
  const el = img.value
  if (!el?.naturalWidth) return
  natural.value = { w: el.naturalWidth, h: el.naturalHeight }
  const s = size.value!
  if (!crop.value) setCrop(largestCrop(s, angle.value, ratio.value))
  else if (!cropFits(crop.value, s, angle.value)) setCrop(clampCrop(crop.value, s, angle.value))
}
watch(
  () => props.src,
  () => {
    natural.value = null
  },
)
watch(angle, (a) => {
  if (!size.value || !shown.value) return
  if (!base) base = shown.value
  setCrop(clampCrop(base, size.value, a), true)
})

let settleTimer = 0
function settle() {
  settling.value = true
  clearTimeout(settleTimer)
  settleTimer = window.setTimeout(() => (settling.value = false), 420)
}

/** The area for the frame: the stage, less room for the handles. */
function measure() {
  const el = stage.value
  if (!el) return
  const pad = Math.min(24, el.clientWidth / 10)
  area.value = { left: pad, top: pad, width: Math.max(1, el.clientWidth - 2 * pad), height: Math.max(1, el.clientHeight - 2 * pad) }
}

const MIN = 56
function fits(view: CropView) {
  return (b: CropBox) => !!size.value && cropFits(frameCrop(b, view, angle.value), size.value, angle.value)
}
function handleDown(e: PointerEvent, h: CropHandle) {
  if (props.disabled || e.button !== 0 || !view.value || !frame.value) return
  e.stopPropagation()
  ;(e.currentTarget as Element).setPointerCapture?.(e.pointerId)
  drag.value = { handle: h, view: view.value, start: frame.value, box: frame.value, x: e.clientX, y: e.clientY }
  adjusting.value = true
}
function handleMove(e: PointerEvent) {
  const d = drag.value
  if (!d) return
  d.box = resizeCropFrame(d.start, d.handle, e.clientX - d.x, e.clientY - d.y, ratio.value, area.value, MIN, fits(d.view))
}
function handleUp() {
  const d = drag.value
  if (!d) return
  drag.value = null
  adjusting.value = false
  setCrop(frameCrop(d.box, d.view, angle.value))
  settle()
}
let keyTimer = 0
let keyView: CropView | null = null
function handleKey(e: KeyboardEvent, h: CropHandle) {
  const k = cropHandleKey(e.key, e.shiftKey)
  if (props.disabled || !k || !view.value || !frame.value || !shown.value) return
  e.preventDefault()
  // The view stays still while the keys repeat; then the frame fills the area again.
  keyView ??= view.value
  const start = cropFrame(shown.value, keyView, angle.value)
  const box = resizeCropFrame(start, h, k.dx, k.dy, ratio.value, area.value, MIN, fits(keyView))
  const v = keyView
  drag.value = { handle: h, view: v, start: box, box, x: 0, y: 0 }
  setCrop(frameCrop(box, v, angle.value))
  clearTimeout(keyTimer)
  keyTimer = window.setTimeout(() => {
    keyView = null
    drag.value = null
    settle()
  }, 700)
}

let stop: (() => void) | null = null
let ro: ResizeObserver | null = null
onMounted(() => {
  measure()
  ro = new ResizeObserver(measure)
  if (stage.value) ro.observe(stage.value)
  if (img.value?.complete) onLoad()
  if (!stage.value) return
  stop = cropGesture(stage.value, {
    skip: (e) => props.disabled || !!(e.target as Element).closest?.('.lg-cropper__handle'),
    start: () => (adjusting.value = true),
    pan(dx, dy) {
      if (!shown.value || !view.value || !size.value) return
      setCrop(panCrop(shown.value, dx, dy, view.value.k, angle.value, size.value))
    },
    zoom(f, at) {
      if (props.disabled || !shown.value || !view.value || !size.value) return
      setCrop(zoomCrop(shown.value, f, at, view.value, angle.value, size.value, Math.min(size.value.w, size.value.h) / 10))
    },
    end: () => (adjusting.value = false),
  })
})
onBeforeUnmount(() => {
  stop?.()
  ro?.disconnect()
  clearTimeout(settleTimer)
  clearTimeout(keyTimer)
})

function rotateLeft() {
  if (!size.value || !shown.value) return
  const before = frame.value
  const next = turnCropLeft(shown.value, size.value)
  rotation.value = (quarterTurn(rotation.value) + 270) % 360
  aspect.value = turnAspect(aspect.value)
  setCrop(next)
  const after = cropFrame(next, fitCrop(next, area.value), angle.value)
  cropTurnMotion(content.value, 'rotate', before ? before.width / after.height : 1)
}
function flipIt() {
  if (!size.value || !shown.value) return
  const next = flipCrop(shown.value, size.value)
  flip.value = !flip.value
  rotation.value = (360 - quarterTurn(rotation.value)) % 360
  base = null
  mine = next
  crop.value = next
  angle.value = angle.value ? -angle.value : 0
  cropTurnMotion(content.value, 'flip')
}

function aspectText(a: string) {
  const t = text.value
  return a === 'original' ? t.original : a === 'free' ? t.free : a === 'square' ? t.square : a
}
const orientation = computed(() => aspectOrientation(aspect.value))
const menu = computed<MenuItem[]>(() => {
  const o = orientation.value
  const items: MenuItem[] = [
    { label: text.value.portrait, value: 'portrait', checked: o === 'portrait', disabled: !o },
    { label: text.value.landscape, value: 'landscape', checked: o === 'landscape', disabled: !o },
  ]
  props.aspects.forEach((a, i) => {
    const v = o === 'portrait' ? turnAspect(a) : a
    items.push({ label: aspectText(v), value: v, checked: v === aspect.value, divider: i === 0 })
  })
  return items
})
function choose(item: MenuItem) {
  const v = item.value ?? item.label
  let next = v
  if (v === 'portrait' || v === 'landscape') next = orientation.value === v ? aspect.value : turnAspect(aspect.value)
  if (next === aspect.value) return
  aspect.value = next
  const s = size.value
  const r = s ? cropRatio(next, s) : null
  if (!s || !shown.value || r == null) return
  setCrop(largestCrop(s, angle.value, r, { x: shown.value.x + shown.value.width / 2, y: shown.value.y + shown.value.height / 2 }))
  settle()
}

/** Back to the whole picture: no angle, no turns, no mirror. The aspect stays. */
function reset() {
  angle.value = 0
  rotation.value = 0
  flip.value = false
  if (!natural.value) return (crop.value = null)
  setCrop(largestCrop(natural.value, 0, cropRatio(aspect.value, natural.value)))
  settle()
}
/** The cropped picture in a canvas. Null before the picture loads. */
function toCanvas(options?: CropCanvasOptions): HTMLCanvasElement | null {
  if (!img.value || !natural.value || !shown.value) return null
  return cropToCanvas(img.value, { crop: shown.value, angle: angle.value, rotation: rotation.value, flip: flip.value }, options)
}
const deg = (v: number) => `${v}°`

defineExpose({ reset, toCanvas })
</script>

<template>
  <div class="lg-cropper" :class="{ 'is-disabled': disabled }" role="group" :aria-label="text.label">
    <div class="lg-cropper__bar">
      <GlassButton shape="circle" :label="text.flip" :disabled="disabled" @click="flipIt"><IconFlipHorizontal /></GlassButton>
      <GlassButton shape="circle" :label="text.rotate" :disabled="disabled" @click="rotateLeft"><IconRotateLeft /></GlassButton>
      <span class="lg-cropper__spacer" />
      <button type="button" class="lg-cropper__reset" :disabled="disabled || !changed" @click="reset">{{ text.reset }}</button>
      <span class="lg-cropper__spacer" />
      <GlassMenu :items="menu" :label="text.aspect" @select="choose">
        <template #trigger>
          <GlassButton shape="circle" :label="text.aspect" :disabled="disabled"><IconAspectRatio /></GlassButton>
        </template>
      </GlassMenu>
    </div>
    <div ref="stage" class="lg-cropper__stage" :class="{ 'is-adjusting': adjusting, 'is-settling': settling }">
      <div ref="content" class="lg-cropper__content">
        <img ref="img" class="lg-cropper__image" :src="src" :alt="alt ?? ''" :crossorigin="crossorigin" :style="imageStyle" draggable="false" @load="onLoad" />
        <div class="lg-cropper__frame" :style="frameStyle">
          <span class="lg-cropper__grid" aria-hidden="true" />
          <button
            v-for="h in CROP_HANDLES"
            :key="h"
            type="button"
            class="lg-cropper__handle"
            :class="`lg-cropper__handle--${h}`"
            :aria-label="text.handle(h)"
            :disabled="disabled"
            @pointerdown="handleDown($event, h)"
            @pointermove="handleMove"
            @pointerup="handleUp"
            @pointercancel="handleUp"
            @keydown="handleKey($event, h)"
          />
        </div>
      </div>
    </div>
    <GlassDial v-model="angle" class="lg-cropper__dial" :label="text.straighten" :min="-45" :max="45" :major="15" :marks="deg" :format="deg" :disabled="disabled" />
  </div>
</template>
