<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import {
  ariaShortcut,
  attachGlass,
  formatShortcut,
  matchMenuShortcut,
  placeMenu,
  rovingKey,
  wake,
  type GlassHandle,
} from '@bitoflab/liquid-glass-core'
import { useGlass } from '../composables/useGlass'
import { useSurface } from '../composables/context'
import { IconCheck, IconChevronRight } from '../icons'
import type { MenuItem } from './GlassMenu.vue'

defineOptions({ inheritAttrs: false })

/** An item of a GlassMenuBar menu: a GlassMenu item with a shortcut and a submenu. */
export interface MenuBarItem extends Omit<MenuItem, 'items' | 'row' | 'color'> {
  /** The key combination, such as "mod+shift+n". The menu shows it as ⇧⌘N (Ctrl+Shift+N off Apple devices). */
  shortcut?: string
  /** A submenu. It opens beside the item. */
  items?: MenuBarItem[]
}
/** One menu of a GlassMenuBar: its title and its items. */
export interface MenuBarMenu {
  label: string
  items: MenuBarItem[]
}

/**
 * The iPadOS 26 menu bar: a glass row of menu titles. The first menu is the
 * app menu, and its title is bold. A click on a title opens its menu under
 * it. While a menu is open, a hover over another title opens that menu.
 *
 * Keys: Arrow Left / Right move between the titles and the menus. Arrow
 * Down, Enter or Space opens a menu. Arrow Right opens a submenu, and Arrow
 * Left or Escape closes it. Escape closes the menu.
 * Attributes such as `class` go to the bar.
 */
const props = withDefaults(
  defineProps<{
    menus: MenuBarMenu[]
    /** The accessible name of the bar. */
    label?: string
    /** The shortcuts of the items fire `select` while the page has the focus. */
    shortcuts?: boolean
  }>(),
  { shortcuts: false },
)
const emit = defineEmits<{
  /** An item was chosen. `menu` is the top menu that holds it. */
  select: [item: MenuBarItem, menu: MenuBarMenu]
}>()

const { overlay, inSurface } = useSurface()
const root = ref<HTMLElement | null>(null)
useGlass(root, { material: 'regular' })

/** The open menu, or null. */
const open = ref<number | null>(null)
/** The item with an open submenu, for each level. */
const path = ref<number[]>([])
/** The title that takes the Tab key. */
const active = ref(0)

interface Level {
  key: string
  label: string
  items: MenuBarItem[]
  checks: boolean
}
const levels = computed<Level[]>(() => {
  const m = open.value === null ? null : props.menus[open.value]
  if (!m) return []
  const out: Level[] = []
  let items = m.items
  let label = m.label
  for (let k = 0; ; k++) {
    out.push({ key: `${open.value}:${path.value.slice(0, k).join('.')}`, label, items, checks: items.some((i) => i.checked !== undefined) })
    const at = path.value[k]
    const sub = at === undefined ? undefined : items[at]
    if (!sub?.items?.length || sub.disabled) break
    items = sub.items
    label = sub.label
  }
  return out
})
const hasSub = (item: MenuBarItem) => !!item.items?.length

// ————— Glass and placement —————

const panels = ref<HTMLElement[]>([])
let handles: GlassHandle[] = []
const titles = () => [...(root.value?.querySelectorAll<HTMLElement>('.lg-menubar__title') ?? [])]
const panelAt = (k: number) => panels.value.find((p) => p.isConnected && p.dataset.level === String(k)) ?? null
type FocusWish = { level: number; at: 'panel' | 'first' | 'last' | number } | null
let wish: FocusWish = null

/** Puts each menu under its title, and each submenu beside its item. */
function place() {
  const t = open.value === null ? null : titles()[open.value]
  if (!t) return
  const rtl = getComputedStyle(root.value!).direction === 'rtl'
  for (let k = 0; k < levels.value.length; k++) {
    const p = panelAt(k)
    const layer = p?.parentElement
    if (!p || !layer) continue
    const c = layer.getBoundingClientRect()
    const size = { width: p.offsetWidth, height: p.offsetHeight }
    const parent = k ? panelAt(k - 1) : null
    const item = parent?.querySelector<HTMLElement>(`[data-index="${path.value[k - 1]}"]`)
    const r = k && parent && item ? placeMenu(item.getBoundingClientRect(), c, size, 'beside', parent.getBoundingClientRect(), { rtl }) : placeMenu(t.getBoundingClientRect(), c, size, 'below', undefined, { rtl })
    p.style.left = `${r.left}px`
    p.style.top = `${r.top}px`
    p.style.transformOrigin = `${r.originX}px ${r.originY}px`
    p.setAttribute('data-placed', '')
  }
}
function focusWish() {
  const w = wish
  wish = null
  const p = w && panelAt(w.level)
  if (!w || !p) return
  const items = [...p.querySelectorAll<HTMLElement>('.lg-menu__item:not(:disabled)')]
  const el = w.at === 'panel' ? p : w.at === 'first' ? items[0] : w.at === 'last' ? items[items.length - 1] : p.querySelector<HTMLElement>(`[data-index="${w.at}"]`)
  ;(el ?? p).focus({ preventScroll: true })
}
watch(
  () => [...panels.value],
  (els) => {
    handles.forEach((h) => h.destroy())
    handles = els.map((el) => attachGlass(el, () => ({ material: 'thick' })))
  },
  { flush: 'post', immediate: true },
)
watch(
  () => levels.value.map((l) => l.key).join('|'),
  () => {
    place()
    focusWish()
    wake(400)
  },
  { flush: 'post' },
)

// ————— Opening and closing —————

function show(i: number, focus: 'panel' | 'first' | 'last' | 'title') {
  active.value = i
  if (open.value !== i) path.value = []
  open.value = i
  if (focus === 'title') titles()[i]?.focus({ preventScroll: true })
  else wish = { level: 0, at: focus }
  // The same menu again: the panels do not change, so focus now.
  nextTick(focusWish)
}
function closeAll(focusTitle: boolean) {
  if (open.value === null) return
  const i = open.value
  open.value = null
  path.value = []
  if (focusTitle) titles()[i]?.focus({ preventScroll: true })
}
function outside(e: PointerEvent) {
  const n = e.target as Node
  if (root.value?.contains(n) || panels.value.some((p) => p.isConnected && p.contains(n))) return
  closeAll(false)
}
watch(open, (v, old) => {
  if (v !== null && old === null) {
    document.addEventListener('pointerdown', outside, true)
    addEventListener('resize', place)
    addEventListener('scroll', place, true)
  } else if (v === null) off()
})
function off() {
  document.removeEventListener('pointerdown', outside, true)
  removeEventListener('resize', place)
  removeEventListener('scroll', place, true)
}

// ————— Titles —————

function titleClick(i: number) {
  if (open.value === i) closeAll(false)
  else show(i, 'panel')
}
function titleEnter(e: PointerEvent, i: number) {
  if (e.pointerType === 'mouse' && open.value !== null && open.value !== i) show(i, 'panel')
}
function titleKey(e: KeyboardEvent, i: number) {
  const rtl = getComputedStyle(root.value!).direction === 'rtl'
  const j = rovingKey(props.menus.length, i, e.key, { rtl })
  if (j >= 0) {
    e.preventDefault()
    if (open.value !== null) show(j, 'title')
    else {
      active.value = j
      titles()[j]?.focus()
    }
    return
  }
  if (e.key === 'ArrowDown' || e.key === 'Enter' || e.key === ' ') {
    e.preventDefault()
    show(i, 'first')
  } else if (e.key === 'ArrowUp') {
    e.preventDefault()
    show(i, 'last')
  } else if (e.key === 'Escape' && open.value !== null) {
    e.preventDefault()
    closeAll(true)
  }
}

// ————— Menus —————

function openSub(k: number, n: number, focus: boolean) {
  const next = [...path.value.slice(0, k), n]
  if (focus) wish = { level: k + 1, at: 'first' }
  if (next.join('.') === path.value.join('.')) nextTick(focusWish)
  else path.value = next
}
function itemClick(e: MouseEvent, k: number, n: number) {
  const item = levels.value[k]?.items[n]
  if (!item || item.disabled) return
  // A click from Enter or Space has no pointer position (detail 0).
  if (hasSub(item)) return openSub(k, n, e.detail === 0)
  const menu = props.menus[open.value!]
  closeAll(true)
  emit('select', item, menu)
}
function itemEnter(e: PointerEvent, k: number, n: number) {
  if (e.pointerType !== 'mouse') return
  const item = levels.value[k]?.items[n]
  const el = e.currentTarget as HTMLElement
  if (!item || item.disabled) return
  el.focus({ preventScroll: true })
  if (hasSub(item)) openSub(k, n, false)
  else if (path.value.length > k) path.value = path.value.slice(0, k)
}
function menuKey(e: KeyboardEvent, k: number) {
  const p = panelAt(k)
  if (!p) return
  const items = [...p.querySelectorAll<HTMLElement>('.lg-menu__item:not(:disabled)')]
  const at = items.indexOf(document.activeElement as HTMLElement)
  const rtl = getComputedStyle(root.value!).direction === 'rtl'
  const forward = rtl ? 'ArrowLeft' : 'ArrowRight'
  const back = rtl ? 'ArrowRight' : 'ArrowLeft'
  const j = rovingKey(items.length, at, e.key, { axis: 'y' })
  if (j >= 0) {
    e.preventDefault()
    items[j].focus()
    return
  }
  const n = at >= 0 ? Number(items[at].dataset.index) : -1
  const item = n >= 0 ? levels.value[k].items[n] : undefined
  if (e.key === forward) {
    e.preventDefault()
    if (item && hasSub(item)) openSub(k, n, true)
    else show(rovingKey(props.menus.length, open.value!, 'ArrowRight'), 'first')
  } else if (e.key === back || e.key === 'Escape') {
    e.preventDefault()
    e.stopPropagation()
    if (k > 0) {
      wish = { level: k - 1, at: path.value[k - 1] }
      path.value = path.value.slice(0, k - 1)
    } else if (e.key === 'Escape') closeAll(true)
    else show(rovingKey(props.menus.length, open.value!, 'ArrowLeft'), 'first')
  } else if (e.key === 'Tab') closeAll(true)
}

// ————— Shortcuts —————

function findShortcut(e: KeyboardEvent, items: MenuBarItem[]): MenuBarItem | null {
  for (const item of items) {
    if (item.disabled) continue
    if (item.shortcut && matchMenuShortcut(e, item.shortcut)) return item
    const sub = item.items && findShortcut(e, item.items)
    if (sub) return sub
  }
  return null
}
function shortcutKey(e: KeyboardEvent) {
  if (!props.shortcuts || e.defaultPrevented) return
  for (const menu of props.menus) {
    const item = findShortcut(e, menu.items)
    if (!item) continue
    e.preventDefault()
    closeAll(false)
    emit('select', item, menu)
    return
  }
}
onMounted(() => document.addEventListener('keydown', shortcutKey))
onBeforeUnmount(() => {
  off()
  document.removeEventListener('keydown', shortcutKey)
  handles.forEach((h) => h.destroy())
})
</script>

<template>
  <div v-bind="$attrs" ref="root" class="lg-glass lg-menubar" role="menubar" :aria-label="label">
    <button
      v-for="(m, i) in menus"
      :key="i"
      type="button"
      role="menuitem"
      class="lg-menubar__title"
      :class="{ 'is-app': i === 0, 'is-open': open === i }"
      aria-haspopup="menu"
      :aria-expanded="open === i"
      :tabindex="i === active ? 0 : -1"
      @click="titleClick(i)"
      @pointerenter="titleEnter($event, i)"
      @keydown="titleKey($event, i)"
    >
      {{ m.label }}
    </button>
  </div>
  <Teleport :to="overlay" defer>
    <div class="lg-layer lg-layer--passive" :class="{ 'lg-layer--fixed': !inSurface }">
      <div
        v-for="(level, k) in levels"
        :key="level.key"
        ref="panels"
        class="lg-glass lg-menu lg-menubar__menu"
        role="menu"
        :aria-label="level.label"
        tabindex="-1"
        :data-level="k"
        @keydown="menuKey($event, k)"
      >
        <template v-for="(item, n) in level.items" :key="n">
          <hr v-if="item.divider" class="lg-menu__divider" />
          <button
            type="button"
            :role="item.checked !== undefined ? 'menuitemcheckbox' : 'menuitem'"
            class="lg-menu__item lg-menubar__item"
            :class="{ 'is-destructive': item.role === 'destructive', 'is-expanded': hasSub(item) && path[k] === n }"
            :aria-checked="item.checked !== undefined ? !!item.checked : undefined"
            :aria-haspopup="hasSub(item) ? 'menu' : undefined"
            :aria-expanded="hasSub(item) ? path[k] === n : undefined"
            :aria-keyshortcuts="item.shortcut ? ariaShortcut(item.shortcut) : undefined"
            :disabled="item.disabled"
            :data-index="n"
            @click="itemClick($event, k, n)"
            @pointerenter="itemEnter($event, k, n)"
          >
            <span v-if="level.checks" class="lg-menu__check"><IconCheck v-if="item.checked" /></span>
            <component :is="item.icon" v-if="item.icon" class="lg-menu__icon" />
            <span class="lg-menu__label">{{ item.label }}</span>
            <span v-if="item.shortcut" class="lg-menubar__shortcut" aria-hidden="true">{{ formatShortcut(item.shortcut) }}</span>
            <IconChevronRight v-if="hasSub(item)" class="lg-menubar__chevron" />
          </button>
        </template>
      </div>
    </div>
  </Teleport>
</template>
