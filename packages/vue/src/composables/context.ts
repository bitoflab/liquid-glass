import { computed, inject, type ComputedRef, type InjectionKey, type Ref } from 'vue'
import type { GlassTheme } from '@bitoflab/liquid-glass-core'

export interface SurfaceContext {
  /** Teleport target for sheets, alerts, menus and popovers. */
  overlay: Ref<HTMLElement | null>
  theme: ComputedRef<GlassTheme>
  /** The element that scrolls the content, or null when the page scrolls. */
  scroller: Ref<HTMLElement | null>
}

export const SURFACE_KEY: InjectionKey<SurfaceContext> = Symbol('glass-surface')

export function useSurface() {
  const ctx = inject(SURFACE_KEY, null)
  return {
    overlay: computed(() => ctx?.overlay.value ?? 'body'),
    inSurface: !!ctx,
    theme: computed<GlassTheme>(() => ctx?.theme.value ?? 'light'),
    scroller: computed(() => ctx?.scroller.value ?? null),
  }
}

/** Set by GlassGroup: glass inside it joins the group, which draws one merged shape. */
export const MERGE_KEY: InjectionKey<boolean> = Symbol('glass-merge')

/** Set by GlassButtonGroup: its buttons draw no glass of their own (one capsule holds them all). */
export const GROUP_KEY: InjectionKey<boolean> = Symbol('glass-group')
