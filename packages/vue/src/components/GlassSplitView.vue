<script setup lang="ts">
import { computed, nextTick, ref, useSlots, watch } from 'vue'
import { SPLIT_VIEW_LABELS, splitStep, type SplitColumn, type SplitViewLabels } from '@bitoflab/liquid-glass-core'
import { useNarrow } from '../composables/useNarrow'
import { IconChevronLeft, IconSidebar } from '../icons'
import GlassButton from './GlassButton.vue'
import GlassSidebar, { type SidebarItem, type SidebarSection } from './GlassSidebar.vue'

/**
 * The iPad split view, as SwiftUI `NavigationSplitView`: a sidebar, an
 * optional content column and a detail column. The sidebar is a
 * `GlassSidebar` that floats as an inset glass panel. A button shows and
 * hides it. When the split view is narrower than `collapseWidth`, the
 * columns become a stack with a back button, as on iPhone.
 *
 * Slots: `sidebar` (in the sidebar, after the sections), `content`, `detail`.
 */
const props = withDefaults(
  defineProps<{
    /** The title of the sidebar. */
    title?: string
    /** The sections of items in the sidebar. */
    sections?: SidebarSection[]
    /** The width of the sidebar, in px. */
    sidebarWidth?: number
    /** The width of the content column, in px. */
    contentWidth?: number
    /** Below this width, in px, the columns become a stack. */
    collapseWidth?: number
    /** The accessible name of the sidebar. Default: `title`. */
    label?: string
    labels?: Partial<SplitViewLabels>
  }>(),
  { sections: () => [], sidebarWidth: 320, contentWidth: 320, collapseWidth: 700 },
)
/** The sidebar shows (`visible`) or not (`hidden`). Only on a wide split view. */
const sidebar = defineModel<'visible' | 'hidden'>('sidebar', { default: 'visible' })
/** The column that shows on a narrow split view. */
const column = defineModel<SplitColumn>('column', { default: 'sidebar' })
const selection = defineModel<string | number>('selection')
const emit = defineEmits<{ select: [item: SidebarItem] }>()
const slots = useSlots()

const text = computed<SplitViewLabels>(() => ({ ...SPLIT_VIEW_LABELS, ...props.labels }))
const root = ref<HTMLElement | null>(null)
const narrow = useNarrow(root, () => props.collapseWidth)
const hasContent = computed(() => !!slots.content)
// The column that shows on a narrow split view. A content column that is not there shows the detail.
const shown = computed<SplitColumn>(() => (column.value === 'content' && !hasContent.value ? 'detail' : column.value))
const open = computed({
  get: () => narrow.value || sidebar.value === 'visible',
  set: (v) => {
    if (!narrow.value) sidebar.value = v ? 'visible' : 'hidden'
  },
})
// The column with the button at its top-leading corner: back when narrow, Show Sidebar when the sidebar is hidden.
const lead = computed<SplitColumn | null>(() => {
  if (narrow.value) return shown.value === 'sidebar' ? null : shown.value
  return sidebar.value === 'hidden' ? (hasContent.value ? 'content' : 'detail') : null
})
const back = ref(false)

function choose(item: SidebarItem) {
  emit('select', item)
  if (narrow.value) go(splitStep('sidebar', 1, hasContent.value))
}
function go(next: SplitColumn) {
  back.value = next === 'sidebar' || (next === 'content' && shown.value === 'detail')
  column.value = next
}
const goBack = () => go(splitStep(shown.value, -1, hasContent.value))

// On a narrow split view, the focus goes with the stack: to the back button, or into the column.
watch(shown, () => {
  if (!narrow.value || !root.value?.contains(document.activeElement)) return
  nextTick(() => {
    const el = root.value
    const target = el?.querySelector<HTMLElement>('.lg-splitview__lead') ?? el?.querySelector<HTMLElement>('.lg-splitview__column.is-current [aria-current="page"]') ?? el?.querySelector<HTMLElement>('.lg-splitview__column.is-current')
    target?.focus({ preventScroll: true })
  })
})

const cls = (name: SplitColumn) => ({ 'is-current': shown.value === name, 'has-lead': lead.value === name })
</script>

<template>
  <div
    ref="root"
    class="lg-splitview"
    :class="{ 'is-narrow': narrow, 'is-sidebar-hidden': !open, 'has-content': hasContent, 'is-back': back }"
    :style="{ '--lg-splitview-sidebar': `${sidebarWidth}px`, '--lg-splitview-content': `${contentWidth}px` }"
  >
    <GlassButton v-if="lead && narrow" class="lg-splitview__lead" shape="circle" :label="text.back" @click="goBack"><IconChevronLeft /></GlassButton>
    <GlassButton v-else-if="lead" class="lg-splitview__lead" shape="circle" :label="text.show" @click="sidebar = 'visible'"><IconSidebar /></GlassButton>
    <div class="lg-splitview__column lg-splitview__sidebar" :class="cls('sidebar')" tabindex="-1">
      <GlassSidebar
        v-model:open="open"
        v-model:selection="selection"
        :title="title"
        :sections="sections"
        :width="sidebarWidth"
        :collapse-width="0"
        :toggle="!narrow"
        :label="label"
        @select="choose"
      >
        <slot name="sidebar" />
      </GlassSidebar>
    </div>
    <div v-if="hasContent" class="lg-splitview__column lg-splitview__content" :class="cls('content')" tabindex="-1"><slot name="content" /></div>
    <div class="lg-splitview__column lg-splitview__detail" :class="cls('detail')" tabindex="-1"><slot name="detail" /></div>
  </div>
</template>
