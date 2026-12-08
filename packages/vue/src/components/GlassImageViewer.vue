<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, provide, ref, watch } from 'vue'
import { Surface, focusOverlay, holdPageScroll, isTextEntry, keysFor, viewerGestures, viewerMotion, viewTransformCss, type GlassTheme, type ViewTransform, type ViewerGestures } from '@bitoflab/liquid-glass-core'
import { SURFACE_KEY, useSurface } from '../composables/context'
import { useGlass } from '../composables/useGlass'
import { IconXmark } from '../icons'

defineOptions({ inheritAttrs: false })

/**
 * A full-screen image viewer, as Quick Look and the Photos viewer on iOS.
 * Pinch, the wheel or a double tap zooms; a drag pans the zoomed picture.
 * A tap hides the bars and turns the background black (immersive mode).
 * A drag down while not zoomed, or Escape, closes it.
 * With a `source` element (the thumbnail) the picture moves out of it and back.
 *
 * The glass bars bend the picture, also while it zooms and pans.
 * The picture must be same-origin or CORS (`crossorigin`); otherwise the bars keep the CSS glass look.
 *
 * Slots: `title` (in place of the title text), `top` (top trailing), `leading` and `trailing` (the bottom bar),
 * default (dialogs, alerts and menus that open from the viewer: they show over it and bend the picture).
 * Attributes such as `class` go to the viewer.
 */
const props = withDefaults(
  defineProps<{
    src: string
    alt?: string
    title?: string
    /** The element the picture moves out of, such as the thumbnail that opened it. */
    source?: HTMLElement | null
    /** The largest zoom. */
    maxScale?: number
    dismissible?: boolean
    crossorigin?: '' | 'anonymous' | 'use-credentials'
  }>(),
  { alt: '', title: undefined, source: null, maxScale: 4, dismissible: true, crossorigin: undefined },
)
const open = defineModel<boolean>('open', { default: false })
/** True while the bars are hidden and the background is black. */
const immersive = defineModel<boolean>('immersive', { default: false })
const emit = defineEmits<{ zoom: [scale: number] }>()

const { overlay, inSurface, theme } = useSurface()
const viewer = ref<HTMLElement | null>(null)
const stage = ref<HTMLElement | null>(null)
const backdrop = ref<HTMLElement | null>(null)
const img = ref<HTMLImageElement | null>(null)
const top = ref<HTMLElement | null>(null)
const bottom = ref<HTMLElement | null>(null)
const closeBtn = ref<HTMLElement | null>(null)
useGlass(closeBtn, { material: 'regular' })

// Glass in the viewer bends the picture, with the theme of the page.
// Menus, alerts and popovers opened in the viewer go to its own overlay layer: their glass bends the picture.
const inner = ref<HTMLElement | null>(null)
provide(SURFACE_KEY, { overlay: inner, theme, scroller: ref(null) })

// ————— Zoom, pan, tap and drag down —————

const view = ref<ViewTransform>({ scale: 1, x: 0, y: 0 })
const animate = ref(false)
const dy = ref(0)
const dragging = ref(false)
const zoomed = computed(() => view.value.scale > 1.01)
const imgStyle = computed(() => {
  const t = dragging.value ? { scale: 1 - Math.min(dy.value, 600) / 1500, x: 0, y: dy.value } : view.value
  return { transform: viewTransformCss(t), transition: animate.value && !dragging.value ? undefined : 'none' }
})
const fade = computed(() => (dragging.value ? { opacity: String(Math.max(0, 1 - dy.value / 400)) } : undefined))

let surface: Surface | null = null
let gestures: ViewerGestures | null = null
watch(
  viewer,
  (el) => {
    surface?.destroy()
    gestures?.destroy()
    surface = null
    gestures = null
    view.value = { scale: 1, x: 0, y: 0 }
    if (!el || !stage.value) return
    surface = new Surface(el, stage.value, { theme: (): GlassTheme => theme.value, frost: () => undefined })
    gestures = viewerGestures(stage.value, {
      maxScale: () => props.maxScale,
      picture: () => (img.value?.naturalWidth ? { w: img.value.naturalWidth, h: img.value.naturalHeight } : null),
      change: (t, a) => {
        animate.value = a
        if (t.scale !== view.value.scale) emit('zoom', t.scale)
        view.value = t
      },
      tap: () => (immersive.value = !immersive.value),
      dismiss: (d, end) => {
        if (!props.dismissible) return
        if (end && d > 110) {
          // Close from where the drag left the picture.
          view.value = { scale: 1 - Math.min(d, 600) / 1500, x: 0, y: d }
          open.value = false
          return
        }
        dragging.value = !end
        dy.value = end ? 0 : d
      },
    })
  },
  { flush: 'post' },
)
watch(theme, () => surface?.invalidate(0))

function onEnter(el: Element, done: () => void) {
  focusOverlay(el as HTMLElement)
  const run = () => viewerMotion(img.value!, [backdrop.value, top.value, bottom.value], props.source, true).then(done)
  // The motion needs the picture size: wait for it a little.
  if (img.value?.complete || !img.value) return void (img.value ? run() : done())
  let started = false
  const go = () => !started && (started = true) && run()
  img.value.addEventListener('load', go, { once: true })
  setTimeout(go, 250)
}
function onLeave(_el: Element, done: () => void) {
  if (!img.value) return done()
  viewerMotion(img.value, [backdrop.value, top.value, bottom.value], props.source, false, view.value).then(done)
}

/** Zooms to `scale` around the centre of the viewer. */
function zoomTo(scale: number) {
  gestures?.zoomTo(scale)
}
/** Zooms out to fit. */
function reset() {
  gestures?.set({ scale: 1, x: 0, y: 0 })
}
defineExpose({ zoomTo, reset })

// ————— Focus, keys, page scroll —————

let back: HTMLElement | null = null
let release: (() => void) | null = null
function keys(e: KeyboardEvent) {
  // A dialog or a menu over the viewer keeps its own keys.
  if (!keysFor(viewer.value)) return
  if (e.key === 'Escape') {
    if (zoomed.value) reset()
    else if (props.dismissible) open.value = false
    return
  }
  // Typing in a field is not a zoom key.
  if (isTextEntry(document.activeElement)) return
  if (e.key === '+' || e.key === '=') zoomTo(view.value.scale * 1.5)
  else if (e.key === '-') zoomTo(view.value.scale / 1.5)
  else if (e.key === '0') reset()
}
watch(
  open,
  (v) => {
    release?.()
    release = null
    if (v) {
      immersive.value = false
      back = document.activeElement as HTMLElement | null
      document.addEventListener('keydown', keys)
      release = holdPageScroll(() => [viewer.value])
    } else {
      document.removeEventListener('keydown', keys)
      nextTick(() => back?.focus?.({ preventScroll: true }))
    }
  },
  { immediate: true },
)
onBeforeUnmount(() => {
  document.removeEventListener('keydown', keys)
  release?.()
  surface?.destroy()
  gestures?.destroy()
})
</script>

<template>
  <Teleport :to="overlay" defer>
    <div class="lg-layer" :class="{ 'lg-layer--fixed': !inSurface }">
      <Transition :css="false" @enter="onEnter" @leave="onLeave">
        <section
          v-if="open"
          ref="viewer"
          v-bind="$attrs"
          class="lg-viewer"
          :class="{ 'is-immersive': immersive, 'is-dragging': dragging, 'is-zoomed': zoomed }"
          role="dialog"
          aria-modal="true"
          :aria-label="title || alt || undefined"
          tabindex="-1"
        >
          <div ref="stage" class="lg-viewer__stage" :class="{ 'is-immersive': immersive }">
            <div ref="backdrop" class="lg-viewer__backdrop" :style="fade" />
            <img ref="img" class="lg-viewer__img" :src="src" :alt="alt" :crossorigin="crossorigin" draggable="false" data-glass-live :style="imgStyle" />
          </div>
          <div ref="top" class="lg-viewer__bar lg-viewer__bar--top" :inert="immersive || dragging">
            <button ref="closeBtn" type="button" class="lg-glass lg-viewer__close" aria-label="Close" @click="open = false"><IconXmark /></button>
            <div class="lg-viewer__title"><slot name="title">{{ title }}</slot></div>
            <div class="lg-viewer__end"><slot name="top" /></div>
          </div>
          <div v-if="$slots.leading || $slots.trailing" ref="bottom" class="lg-viewer__bar lg-viewer__bar--bottom" :inert="immersive || dragging">
            <div class="lg-viewer__start"><slot name="leading" /></div>
            <div class="lg-viewer__end"><slot name="trailing" /></div>
          </div>
          <slot />
          <div ref="inner" class="lg-surface__overlay" />
        </section>
      </Transition>
    </div>
  </Teleport>
</template>
