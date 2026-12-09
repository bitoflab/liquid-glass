import type { InjectionKey } from 'vue'

/** Set by GlassGrid for its GlassGridItem children. */
export interface GridContext {
  /** `tiles`: each item is a glass tile. */
  variant: () => 'plain' | 'tiles' | 'panel'
}

export const GRID_KEY: InjectionKey<GridContext> = Symbol('glass-grid')
