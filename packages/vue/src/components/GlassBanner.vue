<script setup lang="ts">
import { computed, onBeforeUnmount, ref, useSlots, watch } from 'vue'
import { capture } from '@bitoflab/liquid-glass-core'
import { useGlass } from '../composables/useGlass'
import { useSurface } from '../composables/context'

/**
 * A notification banner at the top, as iOS shows one while an app is open.
 * It goes away by itself. A swipe up closes it. A swipe down expands it and
 * shows the `actions` slot. A tap fires `press` and closes it.
 *
 * Slots: default (the message), `icon` (an app icon), `actions`.
 */
const props = withDefaults(
  defineProps<{
    title?: string
    subtitle?: string
    message?: string
    /** Short time text at the top right, such as "now". */
    time?: string
    /** Time on screen, in ms. 0 keeps it until it is closed. */
    duration?: number
  }>(),
  { time: 'now', duration: 5000 },
)
const open = defineModel<boolean>('open', { default: false })
const emit = defineEmits<{ press: [] }>()
const slots = useSlots()

const { overlay, inSurface } = useSurface()
const box = ref<HTMLElement | null>(null)
useGlass(box, { material: 'regular' })
const expanded = ref(false)

let timer = 0
const pause = () => clearTimeout(timer)
function arm() {
  clearTimeout(timer)
  if (open.value && !expanded.value && props.duration > 0) timer = window.setTimeout(() => (open.value = false), props.duration)
}
watch([open, () => props.message, () => props.title, () => props.duration], arm, { immediate: true })
watch(open, (v) => !v && (expanded.value = false))
onBeforeUnmount(() => clearTimeout(timer))

// A drag up follows the finger; a drag down resists.
const dy = ref(0)
const dragging = ref(false)
let startY = 0
function down(e: PointerEvent) {
  if (e.button !== 0 || (e.target as Element).closest('.lg-banner__actions')) return
  capture(e)
  dragging.value = true
  startY = e.clientY
  dy.value = 0
  pause()
}
function move(e: PointerEvent) {
  if (!dragging.value) return
  const d = e.clientY - startY
  dy.value = d < 0 ? d : d / 3
}
function up() {
  if (!dragging.value) return
  dragging.value = false
  const d = dy.value
  dy.value = 0
  if (d < -30) open.value = false
  else if (d > 12 && slots.actions) expanded.value = true
  else if (Math.abs(d) < 4) press()
  arm()
}
function press() {
  emit('press')
  open.value = false
}
function key(e: KeyboardEvent) {
  if (e.key === 'Enter' || e.key === ' ') {
    e.preventDefault()
    press()
  } else if (e.key === 'Escape') open.value = false
  else if (e.key === 'ArrowDown' && slots.actions) expanded.value = true
}
const style = computed(() => (dragging.value && dy.value ? { transform: `translateY(${dy.value}px)`, transition: 'none' } : undefined))
</script>

<template>
  <Teleport :to="overlay" defer>
    <div class="lg-layer lg-layer--passive lg-banner-layer" :class="{ 'lg-layer--fixed': !inSurface }">
      <div role="status" aria-live="polite" class="lg-banner-live">
        <Transition name="lg-banner">
          <div
            v-if="open"
            ref="box"
            class="lg-glass lg-banner"
            :class="{ 'is-expanded': expanded }"
            :style="style"
            tabindex="0"
            @pointerdown="down"
            @pointermove="move"
            @pointerup="up"
            @pointercancel="up"
            @pointerenter="pause"
            @pointerleave="!dragging && arm()"
            @keydown="key"
          >
            <div class="lg-banner__main">
              <span v-if="$slots.icon" class="lg-banner__icon" aria-hidden="true"><slot name="icon" /></span>
              <div class="lg-banner__text">
                <div class="lg-banner__head">
                  <span class="lg-banner__title">{{ title }}</span>
                  <span v-if="time" class="lg-banner__time">{{ time }}</span>
                </div>
                <div v-if="subtitle" class="lg-banner__subtitle">{{ subtitle }}</div>
                <div class="lg-banner__message"><slot>{{ message }}</slot></div>
              </div>
            </div>
            <div v-if="expanded && $slots.actions" class="lg-banner__actions"><slot name="actions" /></div>
          </div>
        </Transition>
      </div>
    </div>
  </Teleport>
</template>
