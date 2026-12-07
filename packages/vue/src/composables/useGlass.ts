import { inject, onBeforeUnmount, provide, toValue, watch, type MaybeRefOrGetter, type Ref } from 'vue'
import { attachGlass, joinGroup, wake, type GlassHandle, type GlassOptions } from '@bitoflab/liquid-glass-core'
import { MERGE_KEY } from './context'

/**
 * Turns the element in `target` into glass. Follows the element when it is
 * replaced (v-if) and redraws when the options change.
 *
 * Inside a GlassGroup the element joins the group instead: the group draws
 * one merged glass for all its members. Glass inside a member does not join.
 */
export function useGlass(target: Ref<HTMLElement | null | undefined>, options: MaybeRefOrGetter<GlassOptions> = {}) {
  const merging = inject(MERGE_KEY, false)
  provide(MERGE_KEY, false)
  let handle: GlassHandle | null = null
  let leave: (() => void) | null = null
  const drop = () => {
    handle?.destroy()
    handle = null
    leave?.()
    leave = null
  }
  watch(
    target,
    (el) => {
      drop()
      if (!el) return
      if (merging) leave = joinGroup(el, () => toValue(options))
      else handle = attachGlass(el, () => toValue(options))
    },
    { flush: 'post', immediate: true },
  )
  watch(() => toValue(options), () => wake(300), { deep: true })
  onBeforeUnmount(drop)
  return {
    /** Call after the element moved to another place in the DOM. */
    refresh: () => (handle ? handle.refresh() : wake(300)),
  }
}

export { scrimDim } from '@bitoflab/liquid-glass-core'
