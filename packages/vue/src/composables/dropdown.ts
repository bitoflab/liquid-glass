import type { InjectionKey, Ref } from 'vue'

/** Set by GlassDropdownMenu for its GlassDropdownItem children. */
export interface DropdownContext {
  /** The bar: the panels open under it, or over it. */
  bar: Ref<HTMLElement | null>
  /** The id of the item with the open panel, or null. */
  active: Ref<string | null>
  /** True while one panel replaces another: the panels change at once, with no motion. */
  switching: Ref<boolean>
  direction: () => 'down' | 'up'
  scrim: () => boolean
  closeOnClickOutside: () => boolean
  /** The colour of the open title and of the chosen option. */
  tint: () => string | undefined
  /** Opens (`show` true) or closes the panel of item `id`. One panel is open at a time. */
  toggle: (id: string, show: boolean) => void
}

export const DROPDOWN_KEY: InjectionKey<DropdownContext> = Symbol('glass-dropdown')
