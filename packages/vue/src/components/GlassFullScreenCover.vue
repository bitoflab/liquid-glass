<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, provide, ref, watch } from 'vue'
import { Surface, coverMotion, dragToDismiss, focusOverlay, holdPageScroll, keysFor, type GlassTheme } from '@bitoflab/liquid-glass-core'
import { SURFACE_KEY, useSurface } from '../composables/context'
import { useGlass } from '../composables/useGlass'
import { IconXmark } from '../icons'

defineOptions({ inheritAttrs: false })

/**
 * A full-screen cover, as SwiftUI `fullScreenCover`: a page over the whole
 * surface. It slides up from the bottom edge. With a `source` element it
 * zooms out of that element, as the iOS zoom transition does, and shrinks
 * back into it when it closes.
 *
 * A drag down, or Escape, closes it (`dismissible`). The drag starts
 * anywhere on the cover while its content is scrolled to the top.
 * `closable` adds a glass close button at the top left.
 *
 * The cover is a glass surface: glass in it bends the cover's content.
 * Attributes such as `class` go to the cover.
 */
const props = withDefaults(
  defineProps<{
    /** The element it zooms out of, such as the card that opened it. */
    source?: HTMLElement | null
    dismissible?: boolean
    closable?: boolean
    label?: string
  }>(),
  { source: null, dismissible: true, closable: false },
)
const open = defineModel<boolean>('open', { default: false })

const { overlay, inSurface, theme } = useSurface()
const cover = ref<HTMLElement | null>(null)
const body = ref<HTMLElement | null>(null)
const closeBtn = ref<HTMLElement | null>(null)
useGlass(closeBtn, { material: 'regular' })

// Glass in the cover bends the cover's content, with the theme of the page. Menus, alerts and
// popovers opened in the cover go to its own overlay layer, so they bend the cover too.
const inner = ref<HTMLElement | null>(null)
provide(SURFACE_KEY, { overlay: inner, theme, scroller: body })

function onEnter(el: Element, done: () => void) {
  coverMotion(el as HTMLElement, props.source, true).finished.then(done, done)
  focusOverlay(el as HTMLElement)
}
function onLeave(el: Element, done: () => void) {
  coverMotion(el as HTMLElement, props.source, false).finished.then(done, done)
}

// ————— The cover's surface, and drag down to close —————

const dy = ref(0)
const dragging = ref(false)
let surface: Surface | null = null
let undrag: (() => void) | null = null
watch(
  cover,
  (el) => {
    surface?.destroy()
    undrag?.()
    surface = null
    undrag = null
    if (!el || !body.value) return
    surface = new Surface(el, body.value, { theme: (): GlassTheme => theme.value, frost: () => undefined })
    undrag = dragToDismiss(el, body.value, {
      enabled: () => props.dismissible,
      move: (d) => {
        dragging.value = true
        dy.value = d
      },
      end: (d) => {
        dragging.value = false
        dy.value = 0
        if (d > 120) open.value = false
      },
    })
  },
  { flush: 'post' },
)
watch(theme, () => surface?.invalidate(0))
const style = computed(() => (dy.value ? { transform: `translateY(${dy.value}px) scale(${1 - Math.min(dy.value, 400) / 2000})`, borderRadius: '40px', transition: 'none' } : undefined))

// ————— Focus, Escape, page scroll —————

let back: HTMLElement | null = null
let release: (() => void) | null = null
function esc(e: KeyboardEvent) {
  // A dialog or a menu over the cover keeps its own Escape.
  if (e.key === 'Escape' && props.dismissible && keysFor(cover.value)) open.value = false
}
watch(
  open,
  (v) => {
    release?.()
    release = null
    if (v) {
      back = document.activeElement as HTMLElement | null
      document.addEventListener('keydown', esc)
      release = holdPageScroll(() => [cover.value])
    } else {
      document.removeEventListener('keydown', esc)
      nextTick(() => back?.focus?.({ preventScroll: true }))
    }
  },
  { immediate: true },
)
onBeforeUnmount(() => {
  document.removeEventListener('keydown', esc)
  release?.()
  surface?.destroy()
  undrag?.()
})
</script>

<template>
  <Teleport :to="overlay" defer>
    <div class="lg-layer" :class="{ 'lg-layer--fixed': !inSurface }">
      <Transition :css="false" @enter="onEnter" @leave="onLeave">
        <section v-if="open" ref="cover" v-bind="$attrs" class="lg-cover" :class="{ 'is-dragging': dragging }" :style="style" role="dialog" aria-modal="true" :aria-label="label" tabindex="-1">
          <button v-if="closable" ref="closeBtn" type="button" class="lg-glass lg-cover__close" aria-label="Close" @click="open = false"><IconXmark /></button>
          <div ref="body" class="lg-cover__body"><slot /></div>
          <div ref="inner" class="lg-surface__overlay" />
        </section>
      </Transition>
    </div>
  </Teleport>
</template>
