<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { anchor, contentBox, trackSelection } from '@bitoflab/liquid-glass-core'
import { useGlass } from '../composables/useGlass'
import { useSurface } from '../composables/context'
import { IconChevronLeft, IconChevronRight } from '../icons'

export interface EditMenuItem {
  label: string
  value?: string
  disabled?: boolean
}

/**
 * The edit menu (Cut, Copy, Paste…): a row of actions in a glass capsule over
 * selected text, as UIKit `UIEditMenuInteraction`. More actions than
 * `perPage` go on more pages, with arrow buttons at the ends.
 *
 * The default slot is the content. `trigger` sets what opens the menu:
 * - `selection`: a text selection in the content (not inside a text field).
 * - `contextmenu`: a right click or a long press on the content.
 * - `manual`: only `v-model:open`.
 */
const props = withDefaults(
  defineProps<{
    items: (EditMenuItem | string)[]
    perPage?: number
    trigger?: 'selection' | 'contextmenu' | 'manual'
    label?: string
  }>(),
  { perPage: 4, trigger: 'selection', label: 'Edit menu' },
)
const open = defineModel<boolean>('open', { default: false })
/** The item, and the selected text at the time. */
const emit = defineEmits<{ select: [item: EditMenuItem, text: string] }>()

const { overlay, inSurface } = useSurface()
const content = ref<HTMLElement | null>(null)
const panel = ref<HTMLElement | null>(null)
useGlass(panel, { material: 'thick' })

const list = computed(() => props.items.map((i) => (typeof i === 'string' ? { label: i } : i)))
const pages = computed(() => {
  const n = Math.max(1, props.perPage)
  const out: EditMenuItem[][] = []
  for (let i = 0; i < list.value.length; i += n) out.push(list.value.slice(i, i + n))
  return out.length ? out : [[]]
})
const page = ref(0)
/** The box the menu points at, in viewport coordinates. Null: the content. */
let box: DOMRectReadOnly | null = null
const style = ref<Record<string, string>>({ visibility: 'hidden' })

function place() {
  const p = panel.value
  if (!p || !content.value) return
  const t = box ?? contentBox(content.value)
  const c = typeof overlay.value === 'string' ? document.body : overlay.value
  const top = c === document.body ? 0 : c.getBoundingClientRect().top
  // Above the selection when there is room, as on iOS.
  const side = t.top - top >= p.offsetHeight + 20 ? 'top' : 'bottom'
  const r = anchor(t, c, { width: p.offsetWidth, height: p.offsetHeight }, side, 10)
  style.value = { left: `${r.left}px`, top: `${r.top}px`, transformOrigin: `${r.originX}px ${r.originY}px` }
}
function show(at: DOMRectReadOnly | null) {
  box = at
  page.value = 0
  if (open.value) nextTick(place)
  else open.value = true
}

// Declare the listeners before the watch below: it runs at once (immediate) and calls off().
function outside(e: PointerEvent) {
  if (!panel.value?.contains(e.target as Node)) open.value = false
}
function esc(e: KeyboardEvent) {
  if (e.key === 'Escape') open.value = false
}
const close = () => (open.value = false)
function on() {
  document.addEventListener('pointerdown', outside, true)
  document.addEventListener('keydown', esc)
  addEventListener('resize', close)
  addEventListener('scroll', close, true)
}
function off() {
  document.removeEventListener('pointerdown', outside, true)
  document.removeEventListener('keydown', esc)
  removeEventListener('resize', close)
  removeEventListener('scroll', close, true)
}

watch(
  open,
  (v) => {
    if (v) {
      style.value = { left: '0px', top: '0px', visibility: 'hidden' }
      nextTick(place)
      on()
    } else {
      box = null
      off()
    }
  },
  { immediate: true },
)
watch(page, () => nextTick(place))

let stop: (() => void) | null = null
onMounted(() => {
  if (props.trigger === 'selection' && content.value) stop = trackSelection(content.value, (b) => (b ? show(b) : (open.value = false)))
})
onBeforeUnmount(() => {
  stop?.()
  off()
})

function context(e: MouseEvent) {
  if (props.trigger !== 'contextmenu') return
  e.preventDefault()
  show(new DOMRect(e.clientX, e.clientY, 0, 0))
}
function choose(item: EditMenuItem) {
  if (item.disabled) return
  emit('select', item, document.getSelection()?.toString() ?? '')
  open.value = false
}
function key(e: KeyboardEvent) {
  const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
  if (!d || !panel.value) return
  e.preventDefault()
  const all = [...panel.value.querySelectorAll<HTMLElement>('button:not([disabled])')]
  const i = all.indexOf(document.activeElement as HTMLElement)
  all[(i + d + all.length) % all.length]?.focus()
}
</script>

<template>
  <div ref="content" class="lg-editmenu-source" @contextmenu="context"><slot /></div>
  <Teleport :to="overlay" defer>
    <div class="lg-layer lg-layer--passive" :class="{ 'lg-layer--fixed': !inSurface }">
      <Transition name="lg-grow">
        <!-- mousedown.prevent: a press on the menu keeps the text selected. -->
        <div v-if="open" ref="panel" class="lg-glass lg-editmenu" :style="style" role="menu" :aria-label="label" @mousedown.prevent @keydown="key">
          <button v-if="page > 0" type="button" class="lg-editmenu__page" aria-label="Previous actions" @click="page--"><IconChevronLeft /></button>
          <template v-for="(item, i) in pages[page]" :key="item.label">
            <span v-if="i > 0" class="lg-editmenu__divider" aria-hidden="true" />
            <button type="button" role="menuitem" class="lg-editmenu__item" :disabled="item.disabled" @click="choose(item)">{{ item.label }}</button>
          </template>
          <button v-if="page < pages.length - 1" type="button" class="lg-editmenu__page" aria-label="More actions" @click="page++"><IconChevronRight /></button>
        </div>
      </Transition>
    </div>
  </Teleport>
</template>
