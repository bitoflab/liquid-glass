import { ref } from 'vue'

/**
 * `pressed` is true from pointer down until up, cancel or leave.
 * Bind `on` with `v-on="on"`: its keys are plain event names, as v-on object syntax needs.
 */
export function usePress() {
  const pressed = ref(false)
  const on = {
    pointerdown: (e: PointerEvent) => {
      if (e.button === 0) pressed.value = true
    },
    pointerup: () => (pressed.value = false),
    pointercancel: () => (pressed.value = false),
    pointerleave: () => (pressed.value = false),
  }
  return { pressed, on }
}

export { capture } from '@bitoflab/liquid-glass-core'
