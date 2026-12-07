import { nextTick, onBeforeUnmount, onMounted, ref, toValue, watch, type MaybeRefOrGetter, type Ref } from 'vue'
import { trackScrollEdges } from '@bitoflab/liquid-glass-core'
import { useSurface } from './context'

/**
 * Tells whether content is under the top or bottom edge of the bar in `el`.
 * The scroller is the surface's, or the page. `tracking` is false when the bar
 * scrolls with the content.
 */
export function useScrollEdges(el: Ref<HTMLElement | null>, enabled: MaybeRefOrGetter<boolean> = true) {
  const { scroller } = useSurface()
  const tracking = ref(false)
  const top = ref(false)
  const bottom = ref(false)
  let stop: (() => void) | null = null

  function detach() {
    stop?.()
    stop = null
    tracking.value = top.value = bottom.value = false
  }
  function attach() {
    detach()
    if (!toValue(enabled) || !el.value) return
    stop = trackScrollEdges(el.value, scroller.value ?? window, (e) => {
      top.value = e.top
      bottom.value = e.bottom
    })
    tracking.value = !!stop
  }

  onMounted(attach)
  // The surface sets its scroller after the bar mounts.
  watch([() => toValue(enabled), scroller], () => nextTick(attach))
  onBeforeUnmount(detach)
  return { tracking, top, bottom }
}
