<script setup lang="ts">
import { onBeforeUnmount, ref, watch } from 'vue'
import { useGlass } from '../composables/useGlass'
import { useNarrow } from '../composables/useNarrow'
import GlassSheet from './GlassSheet.vue'

type Detent = 'medium' | 'large'

/**
 * An inspector, as SwiftUI `inspector`: a glass column on the trailing edge
 * with details or settings for the content. When its positioned parent is
 * narrower than `collapseWidth`, it shows as a sheet, as on iPhone.
 *
 * Slots: default (the content), `header` (in place of the title).
 */
const props = withDefaults(
  defineProps<{
    title?: string
    /** Column width, in px. */
    width?: number
    /** Below this parent width, in px, the inspector is a sheet. */
    collapseWidth?: number
    /** The sheet heights when it is a sheet. */
    detents?: Detent[]
    label?: string
  }>(),
  { width: 320, collapseWidth: 700, detents: () => ['medium', 'large'] },
)
const open = defineModel<boolean>('open', { default: false })

const host = ref<HTMLElement | null>(null)
const panel = ref<HTMLElement | null>(null)
useGlass(panel, { material: 'thick' })
const compact = useNarrow(host, () => props.collapseWidth)

function esc(e: KeyboardEvent) {
  if (e.key === 'Escape') open.value = false
}
watch(
  () => open.value && !compact.value,
  (v) => (v ? document.addEventListener('keydown', esc) : document.removeEventListener('keydown', esc)),
  { immediate: true },
)
onBeforeUnmount(() => document.removeEventListener('keydown', esc))
</script>

<template>
  <div ref="host" class="lg-inspector-host">
    <GlassSheet v-if="compact" v-model:open="open" :detents="detents" :label="label ?? title">
      <template v-if="title || $slots.header" #header>
        <div class="lg-inspector__header lg-inspector__header--sheet"><slot name="header">{{ title }}</slot></div>
      </template>
      <slot />
    </GlassSheet>
    <Transition v-else name="lg-inspector">
      <aside v-if="open" ref="panel" class="lg-glass lg-inspector" :style="{ '--lg-inspector-width': `${width}px` }" :aria-label="label ?? title">
        <div v-if="title || $slots.header" class="lg-inspector__header"><slot name="header">{{ title }}</slot></div>
        <div class="lg-inspector__body"><slot /></div>
      </aside>
    </Transition>
  </div>
</template>
