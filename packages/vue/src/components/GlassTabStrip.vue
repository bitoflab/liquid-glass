<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, watch, type Component } from 'vue'
import {
  TABSTRIP_LABELS,
  attachTabReorder,
  isApple,
  moveItem,
  rovingKey,
  tabAfterClose,
  wake,
  type TabReorderController,
  type TabStripLabels,
} from '@bitoflab/liquid-glass-core'
import { useGlass } from '../composables/useGlass'
import { IconPlus, IconXmark } from '../icons'

/** One tab of a GlassTabStrip. */
export interface TabStripItem {
  id: string | number
  title: string
  /** A picture URL, such as the favicon of a site. */
  favicon?: string
  /** An icon component, in place of a favicon. */
  icon?: Component
  /** False hides the close button. Default: true. */
  closable?: boolean
}

/**
 * A row of tabs that scrolls sideways, as the Safari tab bar on iPad and Mac.
 * The selected tab is glass. A drag moves a tab to a new place. The + button
 * fires `add`: add a tab to `tabs` there. With `v-model:tabs`, a close or a
 * move changes the list; without it, the list does not change.
 *
 * Keys: Arrow Left / Right, Home and End select a tab. Delete, or Ctrl+W
 * (⌘W on Apple devices), closes the focused tab.
 */
const props = withDefaults(
  defineProps<{
    /**
     * The tabs. With `v-model:tabs`, a close or a move changes this list.
     * Without it, change the list in `close` and `move`.
     */
    tabs?: TabStripItem[]
    /** The accessible name of the row of tabs. */
    label?: string
    /** Shows the + button. */
    addable?: boolean
    /** Lets a drag move the tabs. */
    reorderable?: boolean
    labels?: Partial<TabStripLabels>
  }>(),
  { tabs: () => [], addable: true, reorderable: true },
)
/** The id of the selected tab. */
const model = defineModel<string | number | null>({ default: null })
const emit = defineEmits<{
  'update:tabs': [tabs: TabStripItem[]]
  /** The + button was pressed. */
  add: []
  /** A tab closes. With `v-model:tabs`, the tab leaves `tabs` after this event. */
  close: [tab: TabStripItem]
  /** A tab moved from index `from` to index `to` (its index after the move). */
  move: [from: number, to: number]
}>()

const text = computed<TabStripLabels>(() => ({ ...TABSTRIP_LABELS, ...props.labels }))
const list = ref<HTMLElement | null>(null)
const addEl = ref<HTMLElement | null>(null)
useGlass(addEl, { material: 'regular' })

// Only the selected tab is glass. The glass follows the selection.
const selectedEl = ref<HTMLElement | null>(null)
useGlass(selectedEl, { material: 'regular' })
const index = computed(() => props.tabs.findIndex((t) => t.id === model.value))
const tabStop = computed(() => (index.value >= 0 ? index.value : 0))
function findSelected() {
  selectedEl.value = list.value?.querySelector<HTMLElement>('.lg-tabstrip__tab.is-selected') ?? null
}
watch(
  [() => model.value, () => props.tabs.map((t) => t.id).join('\u0000')],
  () => {
    nextTick(() => {
      findSelected()
      wake(500)
      list.value?.querySelector<HTMLElement>('.lg-tabstrip__tab.is-selected')?.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' })
    })
  },
  { flush: 'post', immediate: true },
)

const tabButtons = () => [...(list.value?.querySelectorAll<HTMLElement>('[role="tab"]') ?? [])]
function select(i: number) {
  const t = props.tabs[i]
  if (t) model.value = t.id
}
function close(t: TabStripItem) {
  emit('close', t)
  emit(
    'update:tabs',
    props.tabs.filter((x) => x.id !== t.id),
  )
}
// When the selected tab leaves the list, the next tab takes its place.
watch(
  () => props.tabs.map((t) => t.id),
  (ids, prev) => {
    const sel = model.value
    if (sel == null || ids.includes(sel) || !prev?.includes(sel)) return
    model.value = tabAfterClose(
      prev.filter((id) => id === sel || ids.includes(id)),
      sel,
      sel,
    )
  },
)

let reorder: TabReorderController | null = null
watch(
  [list, () => props.reorderable],
  ([el, on]) => {
    reorder?.destroy()
    reorder = null
    if (el && on)
      reorder = attachTabReorder(el, {
        ignore: '.lg-tabstrip__close',
        onMove: (from, to) => {
          emit('move', from, to)
          emit('update:tabs', moveItem(props.tabs, from, to))
        },
      })
  },
  { flush: 'post', immediate: true },
)
onBeforeUnmount(() => reorder?.destroy())

function key(e: KeyboardEvent) {
  const buttons = tabButtons()
  const from = buttons.indexOf(document.activeElement as HTMLElement)
  if (from < 0) return
  const mod = isApple() ? e.metaKey : e.ctrlKey
  if (e.key === 'Delete' || (mod && e.key.toLowerCase() === 'w')) {
    const t = props.tabs[from]
    if (!t || t.closable === false) return
    e.preventDefault()
    close(t)
    // The focus goes to the tab that is selected now.
    nextTick(() => tabButtons()[Math.max(0, Math.min(from, props.tabs.length - 1))]?.focus())
    return
  }
  const rtl = getComputedStyle(list.value!).direction === 'rtl'
  const i = rovingKey(buttons.length, from, e.key, { rtl, wrap: false })
  if (i < 0) return
  e.preventDefault()
  select(i)
  nextTick(() => tabButtons()[i]?.focus())
}
</script>

<template>
  <div class="lg-tabstrip">
    <div ref="list" class="lg-tabstrip__tabs" role="tablist" :aria-label="label" @keydown="key">
      <div
        v-for="(t, i) in tabs"
        :key="t.id"
        class="lg-tabstrip__tab"
        :class="{ 'is-selected': i === index, 'lg-glass': i === index, 'has-close': t.closable !== false }"
      >
        <button
          type="button"
          role="tab"
          class="lg-tabstrip__select"
          :aria-selected="i === index"
          :tabindex="i === tabStop ? 0 : -1"
          :title="t.title || text.untitled"
          @click="select(i)"
        >
          <img v-if="t.favicon" class="lg-tabstrip__favicon" :src="t.favicon" alt="" />
          <component :is="t.icon" v-else-if="t.icon" class="lg-tabstrip__icon" />
          <span class="lg-tabstrip__title">{{ t.title || text.untitled }}</span>
        </button>
        <button
          v-if="t.closable !== false"
          type="button"
          class="lg-tabstrip__close"
          tabindex="-1"
          :aria-label="text.close(t.title || text.untitled)"
          @click="close(t)"
        >
          <IconXmark />
        </button>
      </div>
    </div>
    <button v-if="addable" ref="addEl" type="button" class="lg-glass lg-tabstrip__add lg-interactive" :aria-label="text.add" @click="emit('add')">
      <IconPlus />
    </button>
  </div>
</template>
