<script setup lang="ts">
import { onBeforeUnmount, ref, watch, type Component } from 'vue'
import { useGlass } from '../composables/useGlass'
import { useNarrow } from '../composables/useNarrow'
import { IconSidebar } from '../icons'
import GlassButton from './GlassButton.vue'

export interface SidebarItem {
  value: string | number
  label: string
  icon?: Component
  /** A count or short text at the end of the row. */
  badge?: string | number
}
export interface SidebarSection {
  title?: string
  items: SidebarItem[]
}

/**
 * The sidebar of a split view, as SwiftUI `NavigationSplitView` on iPad: a
 * glass panel that floats over the leading edge of the content.
 *
 * It fills its positioned parent, such as the `chrome` slot of a GlassSurface.
 * When the parent is narrower than `collapseWidth`, the sidebar covers the
 * content over a dimmed page, and a choice closes it.
 *
 * Slots: `header` (in place of the title), default (after the sections).
 */
const props = withDefaults(
  defineProps<{
    title?: string
    sections?: SidebarSection[]
    /** Panel width, in px. */
    width?: number
    /** Below this parent width, in px, the sidebar is an overlay. */
    collapseWidth?: number
    /** A button in the header that hides the sidebar. */
    toggle?: boolean
    label?: string
  }>(),
  { sections: () => [], width: 320, collapseWidth: 700, toggle: true },
)
const open = defineModel<boolean>('open', { default: true })
const selection = defineModel<string | number>('selection')
const emit = defineEmits<{ select: [item: SidebarItem] }>()

const host = ref<HTMLElement | null>(null)
const panel = ref<HTMLElement | null>(null)
useGlass(panel, { material: 'thick' })
const compact = useNarrow(host, () => props.collapseWidth)

function choose(item: SidebarItem) {
  selection.value = item.value
  emit('select', item)
  if (compact.value) open.value = false
}
function esc(e: KeyboardEvent) {
  if (e.key === 'Escape') open.value = false
}
// Escape closes it while it covers the content.
watch(
  () => open.value && compact.value,
  (v) => (v ? document.addEventListener('keydown', esc) : document.removeEventListener('keydown', esc)),
  { immediate: true },
)
onBeforeUnmount(() => document.removeEventListener('keydown', esc))
</script>

<template>
  <div ref="host" class="lg-sidebar-host">
    <Transition name="lg-fade">
      <div v-if="open && compact" class="lg-scrim" @click="open = false" />
    </Transition>
    <Transition name="lg-sidebar">
      <aside
        v-if="open"
        ref="panel"
        class="lg-glass lg-sidebar"
        :class="{ 'is-compact': compact }"
        :style="{ '--lg-sidebar-width': `${width}px` }"
        :aria-label="label ?? title"
      >
        <header class="lg-sidebar__header">
          <div class="lg-sidebar__title">
            <slot name="header">{{ title }}</slot>
          </div>
          <GlassButton v-if="toggle" class="lg-sidebar__toggle" shape="circle" label="Hide sidebar" @click="open = false"><IconSidebar /></GlassButton>
        </header>
        <nav class="lg-sidebar__body">
          <section v-for="(s, si) in sections" :key="s.title ?? si" class="lg-sidebar__section">
            <h3 v-if="s.title" class="lg-sidebar__section-title">{{ s.title }}</h3>
            <button
              v-for="item in s.items"
              :key="item.value"
              type="button"
              class="lg-sidebar__item"
              :class="{ 'is-selected': item.value === selection }"
              :aria-current="item.value === selection ? 'page' : undefined"
              @click="choose(item)"
            >
              <component :is="item.icon" v-if="item.icon" class="lg-sidebar__icon" />
              <span class="lg-sidebar__label">{{ item.label }}</span>
              <span v-if="item.badge != null" class="lg-sidebar__badge">{{ item.badge }}</span>
            </button>
          </section>
          <slot />
        </nav>
      </aside>
    </Transition>
  </div>
</template>
