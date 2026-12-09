<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, shallowRef, watch } from 'vue'
import {
  HOME_SCREEN_LABELS,
  attachHomeGestures,
  createFlip,
  homeCell,
  homeFind,
  homeKeyTarget,
  homeMove,
  homeRemove,
  isHomeFolder,
  pageAt,
  scrollToPage,
  trackPages,
  type HomeApp,
  type HomeItem,
  type HomeScreenLabels,
  type HomeSpot,
} from '@bitoflab/liquid-glass-core'
import { IconMinus } from '../icons'
import GlassAppIcon from './GlassAppIcon.vue'
import GlassButton from './GlassButton.vue'
import GlassDock from './GlassDock.vue'
import GlassFolder from './GlassFolder.vue'
import GlassPageControl from './GlassPageControl.vue'

/**
 * The Home Screen: pages of GlassAppIcon and GlassFolder items in a grid of
 * 4 columns and 6 rows, GlassPageControl dots, and a GlassDock at the bottom.
 * A swipe, a mouse drag or the wheel turns the pages, and they snap.
 *
 * A long press starts edit mode: the icons jiggle, a minus badge removes an
 * icon, and a drag moves an icon to another place or page. Done ends edit
 * mode. With the keyboard, the context menu key starts edit mode, the arrow
 * keys move the focused icon, Delete removes it, and Escape ends edit mode.
 *
 * Slots: icon (`{ item }`: the picture of an item without `src`).
 */
const props = withDefaults(
  defineProps<{
    /** The apps of the Dock. */
    dock?: HomeItem[]
    labels?: Partial<HomeScreenLabels>
  }>(),
  { dock: () => [] },
)
/** The pages: each page is a list of apps and folders. A folder has `apps`. */
const pages = defineModel<HomeItem[][]>('pages', { default: () => [] })
/** The page in view, from 0. */
const page = defineModel<number>('page', { default: 0 })
/** Edit mode: the icons jiggle and can move. */
const editing = defineModel<boolean>('editing', { default: false })
const emit = defineEmits<{
  /** An app was pressed, on a page, in a folder or in the Dock. */
  launch: [app: HomeApp]
  /** The minus badge, or Delete, removed an item. `v-model:pages` no longer has it. */
  remove: [item: HomeItem]
}>()

const text = computed<HomeScreenLabels>(() => ({ ...HOME_SCREEN_LABELS, ...props.labels }))
const root = ref<HTMLElement | null>(null)
const track = ref<HTMLElement | null>(null)

// ————— The pages on screen —————
// During a drag the pages show the drop result. In edit mode an empty page
// at the end takes icons that move to a new page.
const drag = shallowRef<{ id: HomeItem['id']; from: HomeSpot; preview: HomeItem[][] } | null>(null)
const view = computed(() => drag.value?.preview ?? pages.value)
const shown = computed(() => {
  const v = view.value.length ? view.value : [[]]
  return editing.value && v[v.length - 1].length ? [...v, []] : v
})
const status = ref('')

// ————— Page tracking —————
let stopPages: (() => void) | undefined
onMounted(() => {
  const t = track.value
  if (!t) return
  stopPages = trackPages(
    t,
    (i) => i !== page.value && (page.value = i),
    () => {},
  )
  nextTick(() => scrollToPage(t, page.value, false))
})
watch(page, (i) => track.value && i !== pageAt(track.value) && scrollToPage(track.value, i), { flush: 'post' })
// The page in view stays in range when pages go away.
watch(
  () => shown.value.length,
  (n) => page.value > n - 1 && (page.value = Math.max(0, n - 1)),
  { flush: 'post' },
)

// ————— Folders: open one at a time, never in edit mode —————
const openFolder = ref<HomeItem['id'] | null>(null)
function setFolder(id: HomeItem['id'], open: boolean) {
  if (open && editing.value) return
  openFolder.value = open ? id : openFolder.value === id ? null : openFolder.value
}
function launch(app: HomeApp) {
  if (editing.value) return
  openFolder.value = null
  emit('launch', app)
}

// ————— Edit mode —————
watch(editing, (on) => {
  if (on) {
    openFolder.value = null
    status.value = text.value.editing
  } else status.value = ''
})
function remove(at: HomeSpot) {
  const item = pages.value[at.page]?.[at.index]
  if (!item) return
  const next = homeRemove(pages.value, at)
  pages.value = next
  emit('remove', item)
  status.value = text.value.removed(item.label)
  // The focus goes to the item that takes the place, or to the one before.
  nextTick(() => {
    const p = Math.min(at.page, next.length - 1)
    const list = next[p] ?? []
    const other = list[Math.min(at.index, list.length - 1)]
    if (other) focusItem(other.id)
    else root.value?.focus({ preventScroll: true })
  })
}
function focusItem(id: HomeItem['id']) {
  const el = root.value?.querySelector<HTMLElement>(`.lg-home__cell[data-flip="${CSS.escape(String(id))}"] .lg-home__item > .lg-appicon`)
  el?.focus({ preventScroll: true })
}

// ————— Motion: the other icons glide to their new places —————
const flip = createFlip(() => track.value)
function animated(change: () => void) {
  flip.record()
  change()
  nextTick(() => flip.play())
}

// ————— Gestures —————
let gestures: ReturnType<typeof attachHomeGestures> | undefined
onMounted(() => {
  if (!root.value) return
  gestures = attachHomeGestures(root.value, {
    track: () => track.value,
    editing: () => editing.value,
    onEdit: () => (editing.value = true),
    onDragStart: (from) => {
      const item = pages.value[from.page]?.[from.index]
      if (item) drag.value = { id: item.id, from, preview: pages.value }
    },
    onDragOver: (to) => {
      const d = drag.value
      if (!d) return
      animated(() => (drag.value = { ...d, preview: homeMove(pages.value, d.from, to, false) }))
    },
    onDrop: () => {
      const d = drag.value
      if (!d) return
      const at = homeFind(d.preview, d.id)
      const moved = !!at && (at.page !== d.from.page || at.index !== d.from.index)
      animated(() => {
        drag.value = null
        if (at && moved) pages.value = homeMove(pages.value, d.from, at)
      })
      // The moved icon keeps the focus that the press gave it.
      if (moved) nextTick(() => focusItem(d.id))
    },
    onEndEdit: () => (editing.value = false),
  })
})
onBeforeUnmount(() => {
  gestures?.destroy()
  stopPages?.()
})

// ————— Keyboard —————
function keydown(e: KeyboardEvent) {
  if (!editing.value || e.altKey || e.ctrlKey || e.metaKey) return
  if (e.key === 'Escape') {
    e.preventDefault()
    editing.value = false
    return
  }
  const cell = (e.target as Element).closest<HTMLElement>('.lg-home__cell')
  if (!cell || (e.target as Element).closest('.lg-home__remove')) return
  const at = { page: Number(cell.dataset.homePage), index: Number(cell.dataset.homeIndex) }
  const item = pages.value[at.page]?.[at.index]
  if (!item) return
  if (e.key === 'Delete' || e.key === 'Backspace') {
    e.preventDefault()
    remove(at)
    return
  }
  const to = homeKeyTarget(pages.value, at, e.key)
  if (!e.key.startsWith('Arrow')) return
  e.preventDefault()
  if (!to) return
  const next = homeMove(pages.value, at, to)
  animated(() => (pages.value = next))
  const now = homeFind(next, item.id)
  if (!now) return
  const { row, column } = homeCell(now.index)
  status.value = text.value.moved(item.label, now.page + 1, row, column)
  page.value = now.page
  nextTick(() => focusItem(item.id))
}
</script>

<template>
  <div ref="root" class="lg-home" :class="{ 'is-editing': editing, 'is-dragging': !!drag }" role="region" :aria-label="text.region" tabindex="-1" @keydown="keydown">
    <div v-if="editing" class="lg-home__bar">
      <GlassButton class="lg-home__done" @click="editing = false">{{ text.done }}</GlassButton>
    </div>
    <div ref="track" class="lg-home__pages">
      <div v-for="(list, p) in shown" :key="p" class="lg-home__page" role="group" :aria-label="text.page(p + 1, shown.length)">
        <div class="lg-home__grid">
          <div
            v-for="(item, i) in list"
            :key="item.id"
            class="lg-home__cell"
            :class="{ 'is-dragging': drag?.id === item.id }"
            :data-home-page="p"
            :data-home-index="i"
            :data-flip="String(item.id)"
          >
            <div class="lg-home__item">
              <GlassFolder v-if="isHomeFolder(item)" :label="item.label" :badge="item.badge" :open="openFolder === item.id" @update:open="setFolder(item.id, $event)">
                <GlassAppIcon v-for="app in item.apps" :key="app.id" :label="app.label" :src="app.src" :badge="app.badge" :appearance="app.appearance" @click="launch(app)">
                  <slot name="icon" :item="app" />
                </GlassAppIcon>
              </GlassFolder>
              <GlassAppIcon v-else :label="item.label" :src="item.src" :badge="item.badge" :appearance="item.appearance" @click="launch(item)">
                <slot name="icon" :item="item" />
              </GlassAppIcon>
              <button v-if="editing" type="button" class="lg-home__remove" :aria-label="text.remove(item.label)" @click="remove({ page: p, index: i })">
                <IconMinus />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
    <GlassPageControl v-if="shown.length > 1" v-model="page" class="lg-home__dots" :count="shown.length" :label="text.pages" />
    <GlassDock v-if="dock.length" class="lg-home__dock">
      <template v-for="item in dock" :key="item.id">
        <GlassFolder v-if="isHomeFolder(item)" :label="item.label" :badge="item.badge" :open="openFolder === item.id" @update:open="setFolder(item.id, $event)">
          <GlassAppIcon v-for="app in item.apps" :key="app.id" :label="app.label" :src="app.src" :badge="app.badge" :appearance="app.appearance" @click="launch(app)">
            <slot name="icon" :item="app" />
          </GlassAppIcon>
        </GlassFolder>
        <GlassAppIcon v-else :label="item.label" :src="item.src" :badge="item.badge" :appearance="item.appearance" @click="launch(item)">
          <slot name="icon" :item="item" />
        </GlassAppIcon>
      </template>
    </GlassDock>
    <span class="lg-home__status" role="status">{{ status }}</span>
  </div>
</template>
