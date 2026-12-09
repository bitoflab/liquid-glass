import { nextTick, onBeforeUnmount, ref, watch, type Ref } from 'vue'
import { FIT_HEIGHT, anchor, focusBack, panelSize, type Placement } from '@bitoflab/liquid-glass-core'

/**
 * Keeps a floating panel next to its trigger while `open` is true, and closes
 * it on Escape or a press outside both. A press in an element of `keep` also
 * keeps it open.
 */
export function useAnchored(
  open: Ref<boolean | undefined>,
  trigger: Ref<HTMLElement | null>,
  panel: Ref<HTMLElement | null>,
  container: Ref<HTMLElement | string>,
  placement: () => Placement,
  gap = 8,
  keep: () => (Element | null | undefined)[] = () => [],
) {
  const style = ref<Record<string, string>>({ left: '0px', top: '0px', visibility: 'hidden' })
  const side = ref<'top' | 'bottom'>('bottom')
  /** Where the trigger's centre is, from the panel's left edge (for an arrow). */
  const pointX = ref(0)

  function place() {
    const t = trigger.value
    const p = panel.value
    if (!t || !p) return
    const c = typeof container.value === 'string' ? document.body : container.value
    const { width, height, fit } = panelSize(p)
    const r = anchor(t, c, { width, height }, placement(), gap, undefined, fit)
    side.value = r.side
    pointX.value = r.originX
    style.value = { left: `${r.left}px`, top: `${r.top}px`, transformOrigin: `${r.originX}px ${r.originY}px`, ...(fit ? { [FIT_HEIGHT]: `${r.maxHeight}px` } : {}) }
  }
  /** A scroll in the panel (a menu that scrolls) does not move the panel. */
  function scrolled(e: Event) {
    if (!panel.value?.contains(e.target as Node)) place()
  }

  function outside(e: PointerEvent) {
    const n = e.target as Node
    if (panel.value?.contains(n) || trigger.value?.contains(n) || keep().some((k) => k?.contains(n))) return
    open.value = false
  }
  function esc(e: KeyboardEvent) {
    if (e.key === 'Escape') {
      open.value = false
      focusBack(trigger.value)
    }
  }
  function on() {
    document.addEventListener('pointerdown', outside, true)
    document.addEventListener('keydown', esc)
    addEventListener('resize', place)
    addEventListener('scroll', scrolled, true)
  }
  function off() {
    document.removeEventListener('pointerdown', outside, true)
    document.removeEventListener('keydown', esc)
    removeEventListener('resize', place)
    removeEventListener('scroll', scrolled, true)
  }
  watch(open, (v) => {
    if (v) {
      style.value = { left: '0px', top: '0px', visibility: 'hidden' }
      nextTick(() => {
        place()
        on()
      })
    } else off()
  // Also when it mounts open.
  }, { immediate: true })
  onBeforeUnmount(off)
  return { style, side, pointX, place }
}
