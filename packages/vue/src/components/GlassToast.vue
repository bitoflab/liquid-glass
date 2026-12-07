<script setup lang="ts">
import { onBeforeUnmount, ref, watch } from 'vue'
import { useGlass } from '../composables/useGlass'
import { useSurface } from '../composables/context'

/**
 * A short message in a small glass capsule that goes away by itself.
 * UIKit has no public toast; this follows the system HUDs, such as the
 * AirPods and Silent mode banners. `v-model:open` shows it.
 *
 * Slots: default (the message), `icon`, `action` (a small button).
 */
const props = withDefaults(
  defineProps<{
    message?: string
    /** Time on screen, in ms. 0 keeps it until it is closed. */
    duration?: number
    position?: 'top' | 'bottom' | 'center'
  }>(),
  { duration: 2400, position: 'top' },
)
const open = defineModel<boolean>('open', { default: false })

const { overlay, inSurface } = useSurface()
const box = ref<HTMLElement | null>(null)
useGlass(box, { material: 'regular' })

let timer = 0
const pause = () => clearTimeout(timer)
function arm() {
  clearTimeout(timer)
  if (open.value && props.duration > 0) timer = window.setTimeout(() => (open.value = false), props.duration)
}
// Showing it again while it is open starts the time again.
watch([open, () => props.message, () => props.duration], arm, { immediate: true })
onBeforeUnmount(() => clearTimeout(timer))
</script>

<template>
  <Teleport :to="overlay" defer>
    <div class="lg-layer lg-layer--passive lg-toast-layer" :class="[`is-${position}`, { 'lg-layer--fixed': !inSurface }]">
      <div role="status" aria-live="polite" class="lg-toast-live">
        <Transition name="lg-toast">
          <div
            v-if="open"
            ref="box"
            class="lg-glass lg-toast"
            @pointerenter="pause"
            @pointerleave="arm"
            @focusin="pause"
            @focusout="arm"
          >
            <span v-if="$slots.icon" class="lg-toast__icon" aria-hidden="true"><slot name="icon" /></span>
            <span class="lg-toast__message"><slot>{{ message }}</slot></span>
            <span v-if="$slots.action" class="lg-toast__action"><slot name="action" /></span>
          </div>
        </Transition>
      </div>
    </div>
  </Teleport>
</template>
