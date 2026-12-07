import { onBeforeUnmount, onMounted, ref, toValue, type MaybeRefOrGetter, type Ref } from 'vue'

/**
 * True while `el` is narrower than `width` px, as a compact size class.
 * Watches the element's size.
 */
export function useNarrow(el: Ref<HTMLElement | null>, width: MaybeRefOrGetter<number>) {
  const narrow = ref(false)
  let ro: ResizeObserver | null = null
  const measure = () => {
    if (el.value) narrow.value = el.value.clientWidth < toValue(width)
  }
  onMounted(() => {
    measure()
    ro = new ResizeObserver(measure)
    if (el.value) ro.observe(el.value)
  })
  onBeforeUnmount(() => ro?.disconnect())
  return narrow
}
