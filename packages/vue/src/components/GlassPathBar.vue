<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch, type Component } from 'vue'
import { PATH_BAR_LABELS, measureRow, pathCollapse, type PathBarLabels } from '@bitoflab/liquid-glass-core'
import { useGlass } from '../composables/useGlass'
import { IconChevronDown, IconChevronRight } from '../icons'
import GlassMenu, { type MenuItem } from './GlassMenu.vue'

export interface PathItem {
  value: string | number
  label: string
  icon?: Component
}

/**
 * The path bar of Files and Finder on glass: a row of folder crumbs with
 * chevrons. The last crumb is the current folder. When the row is too
 * narrow, the middle crumbs go into a … button that opens a menu.
 */
const props = withDefaults(
  defineProps<{
    /** The folders from the root to the current folder. */
    items: PathItem[]
    /** Items of a menu on the last crumb, such as New Folder or Sort By. */
    menu?: MenuItem[]
    /** The accessible name. Default: `labels.path`. */
    label?: string
    labels?: Partial<PathBarLabels>
  }>(),
  {},
)
const emit = defineEmits<{
  /** A crumb before the current folder was chosen, in the row or in the … menu. */
  navigate: [item: PathItem, index: number]
  /** An item of `menu` was chosen. */
  select: [item: MenuItem]
}>()

const text = computed<PathBarLabels>(() => ({ ...PATH_BAR_LABELS, ...props.labels }))
const nav = ref<HTMLElement | null>(null)
const list = ref<HTMLElement | null>(null)
useGlass(nav, { material: 'regular' })

/** The number of crumbs after the first one that are in the … menu. */
const hidden = ref(0)
const last = computed(() => props.items.length - 1)
const collapsed = (i: number) => i > 0 && i <= hidden.value && i < last.value
const moreItems = computed<MenuItem[]>(() =>
  props.items.slice(1, hidden.value + 1).map((item, n) => ({ label: item.label, value: String(n + 1), icon: item.icon })),
)
const moreOpen = ref(false)
const menuOpen = ref(false)

function measure() {
  const row = list.value
  if (!row) return
  const widths = measureRow(row)
  // The row: the first crumb, the … button, then the other crumbs.
  hidden.value = pathCollapse([widths[0], ...widths.slice(2)], widths[1] ?? 0, row.clientWidth)
}
let ro: ResizeObserver | null = null
onMounted(() => {
  measure()
  ro = new ResizeObserver(measure)
  if (nav.value) ro.observe(nav.value)
})
onBeforeUnmount(() => ro?.disconnect())
watch(
  () => props.items.map((i) => i.label).join('\n'),
  () => nextTick(measure),
)

function go(index: number) {
  const item = props.items[index]
  if (item) emit('navigate', item, index)
}
const pickMore = (m: MenuItem) => go(Number(m.value))
</script>

<template>
  <nav ref="nav" class="lg-glass lg-pathbar" :aria-label="label ?? text.path">
    <ol ref="list" class="lg-pathbar__list">
      <template v-for="(item, i) in items" :key="item.value">
        <li class="lg-pathbar__crumb" :class="{ 'is-collapsed': collapsed(i), 'is-current': i === last }" :inert="collapsed(i) || undefined">
          <IconChevronRight v-if="i > 0" class="lg-pathbar__chevron" />
          <GlassMenu v-if="i === last && menu?.length" v-model:open="menuOpen" :items="menu" :label="item.label" @select="emit('select', $event)">
            <template #trigger>
              <button type="button" class="lg-pathbar__item" aria-current="page" aria-haspopup="menu" :aria-expanded="menuOpen" :aria-label="text.menu(item.label)">
                <component :is="item.icon" v-if="item.icon" class="lg-pathbar__icon" />
                <span class="lg-pathbar__label">{{ item.label }}</span>
                <IconChevronDown class="lg-pathbar__menu-chevron" />
              </button>
            </template>
          </GlassMenu>
          <span v-else-if="i === last" class="lg-pathbar__item" aria-current="page">
            <component :is="item.icon" v-if="item.icon" class="lg-pathbar__icon" />
            <span class="lg-pathbar__label">{{ item.label }}</span>
          </span>
          <button v-else type="button" class="lg-pathbar__item" @click="go(i)">
            <component :is="item.icon" v-if="item.icon" class="lg-pathbar__icon" />
            <span class="lg-pathbar__label">{{ item.label }}</span>
          </button>
        </li>
        <!-- The … button stays in the row while it is hidden, so that the row can measure it. -->
        <li v-if="i === 0 && items.length > 2" class="lg-pathbar__crumb lg-pathbar__crumb--more" :class="{ 'is-collapsed': !hidden }" :inert="!hidden || undefined">
          <IconChevronRight class="lg-pathbar__chevron" />
          <GlassMenu v-model:open="moreOpen" :items="moreItems" :label="text.more(hidden)" @select="pickMore">
            <template #trigger>
              <button type="button" class="lg-pathbar__item lg-pathbar__more" aria-haspopup="menu" :aria-expanded="moreOpen" :aria-label="text.more(hidden)">
                <span class="lg-pathbar__label" aria-hidden="true">…</span>
              </button>
            </template>
          </GlassMenu>
        </li>
      </template>
    </ol>
  </nav>
</template>
