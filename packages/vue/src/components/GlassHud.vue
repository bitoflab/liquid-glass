<script setup lang="ts">
import { onBeforeUnmount, ref, watch } from 'vue'
import { hudTimer } from '@bitoflab/liquid-glass-core'
import { useGlass } from '../composables/useGlass'
import { useSurface } from '../composables/context'
import GlassControlSlider from './GlassControlSlider.vue'

/**
 * A system HUD, such as the volume indicator: a glass bar over the top edge
 * (`placement="top"`) or the leading edge (`placement="leading"`) of the
 * surface. It shows when its value changes, and hides `duration` ms after the
 * last change. A drag on the bar or the arrow keys change the value; the HUD
 * stays while the pointer is down or the focus is in it.
 *
 * Without a `v-model` value, it is a pill with the icon and `label`, such as
 * Silent Mode. Show it with `v-model:open` or the exposed `show()`.
 *
 * Slots: default (the icon).
 */
const props = withDefaults(
  defineProps<{
    placement?: 'top' | 'leading'
    /** How long it stays after the last change, in ms. */
    duration?: number
    /** The text of the pill, and the accessible name. */
    label?: string
    min?: number
    max?: number
    step?: number
    /** The fill colour of the bar. Any CSS colour. */
    tint?: string
  }>(),
  { placement: 'top', duration: 1500, min: 0, max: 1, step: 0 },
)
/** The value of the bar. Leave it out for a pill without a bar. */
const model = defineModel<number | undefined>({ default: undefined })
const open = defineModel<boolean>('open', { default: false })

const { overlay, inSurface } = useSurface()
const pill = ref<HTMLElement | null>(null)
useGlass(pill, { material: 'regular' })

const timer = hudTimer(
  () => (open.value = false),
  () => props.duration,
)
function show() {
  open.value = true
  timer.poke()
}
// A new value shows the HUD.
watch(model, () => {
  if (model.value !== undefined) show()
})
watch(
  open,
  (v) => {
    if (v) timer.poke()
    else timer.stop()
  },
  { immediate: true },
)

// It stays while the pointer is down on it or the focus is in it.
function release() {
  removeEventListener('pointerup', release)
  removeEventListener('pointercancel', release)
  timer.hold(false)
}
function down() {
  timer.hold(true)
  addEventListener('pointerup', release)
  addEventListener('pointercancel', release)
}
onBeforeUnmount(() => {
  release()
  timer.stop()
})
defineExpose({ show })
</script>

<template>
  <Teleport :to="overlay" defer>
    <div class="lg-layer lg-layer--passive" :class="{ 'lg-layer--fixed': !inSurface }">
      <Transition name="lg-hud">
        <div
          v-if="open"
          class="lg-hud"
          :class="`lg-hud--${placement}`"
          @pointerdown="down"
          @focusin="timer.hold(true)"
          @focusout="timer.hold(false)"
        >
          <GlassControlSlider
            v-if="model !== undefined"
            v-model="model"
            :orientation="placement === 'top' ? 'horizontal' : 'vertical'"
            :min="min"
            :max="max"
            :step="step"
            :tint="tint"
            :label="label"
          >
            <slot />
          </GlassControlSlider>
          <div v-else ref="pill" class="lg-glass lg-hud__pill" role="status">
            <span v-if="$slots.default" class="lg-hud__icon" aria-hidden="true"><slot /></span>
            {{ label }}
          </div>
        </div>
      </Transition>
    </div>
  </Teleport>
</template>
