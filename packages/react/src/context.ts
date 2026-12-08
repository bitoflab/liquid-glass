import { createContext, useContext } from 'react'
import type { GlassTheme } from '@bitoflab/liquid-glass-core'

export interface SurfaceContextValue {
  /** Portal target for sheets, alerts, menus and popovers. */
  overlay: HTMLElement | null
  theme: GlassTheme
  /** The element that scrolls the content, or null when the page scrolls. */
  scroller: HTMLElement | null
}

export const SurfaceContext = createContext<SurfaceContextValue | null>(null)

export function useSurface() {
  const ctx = useContext(SurfaceContext)
  return {
    /** Where overlays go. Null until the surface has mounted; then `document.body` outside a surface. */
    overlay: ctx ? ctx.overlay : typeof document === 'undefined' ? null : document.body,
    inSurface: !!ctx,
    theme: ctx?.theme ?? 'light',
    scroller: ctx?.scroller ?? null,
  }
}

/** Set by GlassGroup: glass inside it joins the group, which draws one merged shape. */
export const MergeContext = createContext(false)

/** Set by GlassButtonGroup: its buttons draw no glass of their own (one capsule holds them all). */
export const ButtonGroupContext = createContext(false)

/** Set by GlassList: true while the list is in edit mode. */
export const ListEditContext = createContext(false)

/** Set by GlassWidgetStack: its widgets are pages, with no glass of their own. */
export const WidgetStackContext = createContext(false)

/**
 * Where a GlassAppIcon is: `dock` hides its name; `mini` draws only a small
 * copy of the picture, inside a closed GlassFolder.
 */
export const AppIconContext = createContext<'dock' | 'mini' | null>(null)
