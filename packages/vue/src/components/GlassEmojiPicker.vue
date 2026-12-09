<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch, type Component } from 'vue'
import {
  EMOJI_CATEGORIES,
  EMOJI_FREQUENT,
  addRecent,
  baseEmoji,
  deleteEmoji,
  emojiGridKey,
  emojiItem,
  emojiLabels,
  emojiSectionAt,
  holdGesture,
  insertText,
  keyboardField,
  scrollToEmojiSection,
  searchEmoji,
  watchFieldFocus,
  withTone,
  type EmojiCategoryId,
  type EmojiItem,
  type EmojiLabelsPatch,
  type FieldTarget,
} from '@bitoflab/liquid-glass-core'
import { useGlass } from '../composables/useGlass'
import { IconBasketball, IconBear, IconCar, IconClear, IconClock, IconDeleteLeft, IconFaceSmile, IconFlag, IconForkKnife, IconLightbulb, IconMusic, IconSearch } from '../icons'

/**
 * The emoji keyboard of iOS 26 on glass: a search field, a grid of emoji by
 * category, and a category bar that follows the scroll. A long press on an
 * emoji with skin tones opens a pop-up with the tones. Right-click and the
 * context menu key open it too.
 *
 * With `target`, a press types the emoji into the focused field, and the
 * caret stays in the field, as with GlassKeyboard.
 */
const props = withDefaults(
  defineProps<{
    /** The field to type into: a field, a CSS selector, or an element that holds fields. Without it, the picker only fires events. */
    target?: FieldTarget
    /** The scroll direction of the grid. `horizontal` is the iOS keyboard. */
    orientation?: 'horizontal' | 'vertical'
    /** The number of emoji that `v-model:recent` keeps. */
    recentLimit?: number
    /** Shows the search field. */
    search?: boolean
    /** Shows the ABC key and the delete key at the ends of the category bar. */
    keys?: boolean
    labels?: EmojiLabelsPatch
  }>(),
  { target: undefined, orientation: 'horizontal', recentLimit: 30, search: true, keys: true },
)
/** The recent emoji, newest first. Each choice adds to it. The Frequently Used category shows it. */
const recent = defineModel<string[]>('recent', { default: () => [] })
const emit = defineEmits<{
  /** An emoji was chosen, in its skin tone. */
  select: [emoji: string]
  /** The delete key was pressed. */
  delete: []
  /** The ABC key was pressed: show the letters again. */
  switcher: []
}>()

const ICONS: Record<EmojiCategoryId, Component> = {
  frequent: IconClock,
  people: IconFaceSmile,
  nature: IconBear,
  food: IconForkKnife,
  activity: IconBasketball,
  travel: IconCar,
  objects: IconLightbulb,
  symbols: IconMusic,
  flags: IconFlag,
}
const CATEGORY_IDS: EmojiCategoryId[] = ['frequent', ...EMOJI_CATEGORIES.map((c) => c.id)]

const text = computed(() => emojiLabels(props.labels))
const root = ref<HTMLElement | null>(null)
const scroller = ref<HTMLElement | null>(null)
useGlass(root, { material: 'thick' })

// ————— Sections —————
const query = ref('')
/** The skin tone that the user chose last, for each emoji. */
const chosen = ref<Record<string, string>>({})
interface Section {
  id: EmojiCategoryId | 'results'
  label: string
  items: EmojiItem[]
}
const results = computed(() => searchEmoji(query.value))
const searching = computed(() => query.value.trim() !== '')
const sections = computed<Section[]>(() => {
  if (searching.value) return results.value.length ? [{ id: 'results', label: text.value.results, items: results.value }] : []
  const frequent = (recent.value.length ? recent.value : EMOJI_FREQUENT).map(emojiItem)
  return [{ id: 'frequent', label: text.value.categories.frequent, items: frequent }, ...EMOJI_CATEGORIES.map((c) => ({ id: c.id, label: text.value.categories[c.id], items: c.items }))]
})
/** The emoji that a button shows: in Frequently Used as it was chosen, elsewhere in the last chosen tone. */
const shown = (s: Section, item: EmojiItem) => (s.id === 'frequent' ? item.value : (chosen.value[item.value] ?? item.value))
const keyOf = (s: Section, item: EmojiItem) => `${s.id}:${item.value}`

// One emoji in the grid takes the Tab key; the arrow keys move from it.
const focusKey = ref('')
const tabKey = computed(() => {
  const all = sections.value.flatMap((s) => s.items.map((i) => keyOf(s, i)))
  return all.includes(focusKey.value) ? focusKey.value : (all[0] ?? '')
})

// ————— Category bar —————
const active = ref(0)
let jumping = false
let jumpTimer = 0
const SCROLL_END = typeof window !== 'undefined' && 'onscrollend' in window
function onScroll() {
  closeTones(!!popup.value?.contains(document.activeElement))
  if (jumping) {
    // The jump ends when the scroll stops: at `scrollend`, or after a pause in old browsers.
    clearTimeout(jumpTimer)
    jumpTimer = window.setTimeout(endJump, SCROLL_END ? 1500 : 150)
    return
  }
  if (searching.value || !scroller.value) return
  active.value = Math.max(0, emojiSectionAt(scroller.value, props.orientation))
}
function endJump() {
  jumping = false
  clearTimeout(jumpTimer)
}
async function jump(i: number) {
  if (searching.value) {
    query.value = ''
    await nextTick()
  }
  const el = scroller.value?.querySelectorAll<HTMLElement>('.lg-emoji__section')[i]
  if (!el || !scroller.value) return
  active.value = i
  jumping = true
  clearTimeout(jumpTimer)
  // The bar keeps the tapped category while the grid scrolls to it.
  jumpTimer = window.setTimeout(endJump, 300)
  scrollToEmojiSection(scroller.value, el, props.orientation)
  const first = sections.value[i]?.items[0]
  if (first) focusKey.value = keyOf(sections.value[i], first)
}
onBeforeUnmount(() => clearTimeout(jumpTimer))
watch(searching, () => scroller.value?.scrollTo({ left: 0, top: 0 }), { flush: 'post' })

// ————— Typing into the field —————
/** The focused field in `target`. It stays while the focus is in the picker. */
let focused: HTMLElement | null = null
let stopFocus: (() => void) | undefined
onMounted(() => {
  stopFocus = watchFieldFocus(
    () => props.target,
    () => root.value,
    (f) => (focused = f),
  )
})
onBeforeUnmount(() => stopFocus?.())
const field = () => keyboardField(props.target, focused)

function choose(value: string) {
  emit('select', value)
  recent.value = addRecent(recent.value, value, props.recentLimit)
  const f = field()
  if (f) insertText(f, value)
}
function remove() {
  const f = field()
  if (f) deleteEmoji(f)
  emit('delete')
}

// ————— Presses —————
const pressed = ref<string | null>(null)
const itemOf = (t: EventTarget | null) => (t as HTMLElement | null)?.closest?.<HTMLElement>('.lg-emoji__item') ?? null
let holdItem: HTMLElement | null = null
const hold = holdGesture(() => holdItem && openTones(holdItem, true))
function down(e: PointerEvent) {
  const b = itemOf(e.target)
  if (!b || e.button !== 0) return
  pressed.value = b.dataset.key ?? null
  holdItem = b.classList.contains('has-tones') ? b : null
  if (holdItem) hold.down(e)
}
function move(e: PointerEvent) {
  hold.move(e)
}
function end() {
  hold.end()
  pressed.value = null
}
function click(e: MouseEvent) {
  const b = itemOf(e.target)
  if (!b || hold.consumed()) return
  focusKey.value = b.dataset.key ?? ''
  choose(b.dataset.value ?? '')
}
function context(e: MouseEvent) {
  const b = itemOf(e.target)
  if (!b?.classList.contains('has-tones')) return
  e.preventDefault()
  if (tones.value?.key !== b.dataset.key) openTones(b, false)
}
function gridKey(e: KeyboardEvent) {
  const b = itemOf(e.target)
  if (!b || !scroller.value) return
  const next = emojiGridKey(scroller.value, b, e.key)
  if (!next) return
  e.preventDefault()
  focusKey.value = next.dataset.key ?? ''
  next.focus()
}
function searchKey(e: KeyboardEvent) {
  if (e.key === 'Escape' && query.value) {
    e.preventDefault()
    query.value = ''
  }
}
const input = ref<HTMLInputElement | null>(null)
function clearSearch() {
  query.value = ''
  input.value?.focus()
}

// ————— Skin tones —————
interface Tones {
  base: string
  key: string
  x: number
  y: number
  /** Opened from the keyboard or a right-click: the focus goes into the pop-up. */
  focus: boolean
}
const tones = ref<Tones | null>(null)
const hover = ref(-1)
const popup = ref<HTMLElement | null>(null)
useGlass(popup, { material: 'regular' })
let opener: HTMLElement | null = null

function openTones(b: HTMLElement, sliding: boolean) {
  const r = b.getBoundingClientRect()
  const box = root.value!.getBoundingClientRect()
  const base = baseEmoji(b.dataset.value ?? '')
  opener = b
  pressed.value = null
  tones.value = { base, key: b.dataset.key ?? '', x: r.left + r.width / 2 - box.left, y: r.top - box.top, focus: !sliding }
  const now = b.dataset.value ?? base
  hover.value = Math.max(0, [0, 1, 2, 3, 4, 5].findIndex((i) => withTone(base, i) === now))
  document.addEventListener('pointerdown', outside, true)
  if (sliding) {
    window.addEventListener('pointermove', slide)
    window.addEventListener('pointerup', release)
  } else void nextTick(() => popup.value?.querySelectorAll<HTMLElement>('.lg-emoji__tone')[hover.value]?.focus())
}
function stopSlide() {
  window.removeEventListener('pointermove', slide)
  window.removeEventListener('pointerup', release)
}
function closeTones(back = false) {
  if (!tones.value) return
  stopSlide()
  document.removeEventListener('pointerdown', outside, true)
  const focus = tones.value.focus
  tones.value = null
  if (back && focus) opener?.focus()
}
onBeforeUnmount(() => closeTones())
function toneAt(e: PointerEvent) {
  const el = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>('.lg-emoji__tone')
  return el && popup.value?.contains(el) ? Number(el.dataset.tone) : -1
}
// After a long press, the finger slides to a tone and lets go to choose it.
function slide(e: PointerEvent) {
  const t = toneAt(e)
  if (t >= 0) hover.value = t
}
function release(e: PointerEvent) {
  stopSlide()
  const t = toneAt(e)
  if (t >= 0) pickTone(t)
}
function outside(e: Event) {
  if (!popup.value?.contains(e.target as Node)) closeTones()
}
function pickTone(i: number) {
  const t = tones.value
  if (!t) return
  const value = withTone(t.base, i)
  chosen.value = { ...chosen.value, [t.base]: value }
  closeTones(true)
  choose(value)
}
function toneKey(e: KeyboardEvent) {
  const all = [...(popup.value?.querySelectorAll<HTMLElement>('.lg-emoji__tone') ?? [])]
  const i = all.indexOf(document.activeElement as HTMLElement)
  const rtl = getComputedStyle(popup.value!).direction === 'rtl'
  let to = -1
  if (e.key === (rtl ? 'ArrowLeft' : 'ArrowRight')) to = Math.min(all.length - 1, i + 1)
  else if (e.key === (rtl ? 'ArrowRight' : 'ArrowLeft')) to = Math.max(0, i - 1)
  else if (e.key === 'Home') to = 0
  else if (e.key === 'End') to = all.length - 1
  else if (e.key === 'Escape' || e.key === 'Tab') {
    if (e.key === 'Escape') e.preventDefault()
    closeTones(e.key === 'Escape')
    return
  } else return
  e.preventDefault()
  hover.value = to
  all[to]?.focus()
}

defineExpose({ focusSearch: () => input.value?.focus() })
</script>

<template>
  <div ref="root" class="lg-glass lg-emoji" :class="[`lg-emoji--${orientation}`, { 'is-searching': searching }]" role="group" :aria-label="text.picker">
    <div v-if="search" class="lg-emoji__search">
      <IconSearch class="lg-emoji__search-icon" />
      <input
        ref="input"
        v-model="query"
        class="lg-emoji__input"
        type="search"
        enterkeyhint="search"
        autocomplete="off"
        :placeholder="text.search"
        :aria-label="text.search"
        @keydown="searchKey"
      />
      <button v-if="query" type="button" class="lg-emoji__clear" :aria-label="text.clear" @mousedown.prevent @click="clearSearch"><IconClear /></button>
    </div>
    <div
      ref="scroller"
      class="lg-emoji__scroll"
      @scroll.passive="onScroll"
      @scrollend="endJump"
      @mousedown.prevent
      @pointerdown="down"
      @pointermove="move"
      @pointerup="end"
      @pointercancel="end"
      @pointerleave="end"
      @click="click"
      @contextmenu="context"
      @keydown="gridKey"
    >
      <div v-for="s in sections" :key="s.id" class="lg-emoji__section" role="group" :aria-label="s.label">
        <span class="lg-emoji__title" aria-hidden="true">{{ s.label }}</span>
        <div class="lg-emoji__grid">
          <button
            v-for="item in s.items"
            :key="item.value"
            type="button"
            class="lg-emoji__item"
            :class="{ 'has-tones': item.tones, 'is-pressed': pressed === keyOf(s, item) }"
            :data-key="keyOf(s, item)"
            :data-value="shown(s, item)"
            :tabindex="tabKey === keyOf(s, item) ? 0 : -1"
            :aria-label="item.label"
          >
            {{ shown(s, item) }}
          </button>
        </div>
      </div>
      <p v-if="searching && !results.length" class="lg-emoji__empty">{{ text.noResults }}</p>
    </div>
    <div class="lg-emoji__bar" @mousedown.prevent>
      <button v-if="keys" type="button" class="lg-emoji__key lg-emoji__abc" @click="emit('switcher')">{{ text.abc }}</button>
      <div class="lg-emoji__categories" role="group" :aria-label="text.categoryBar">
        <button
          v-for="(id, i) in CATEGORY_IDS"
          :key="id"
          type="button"
          class="lg-emoji__category"
          :class="{ 'is-active': !searching && active === i }"
          :aria-label="text.categories[id]"
          :aria-current="!searching && active === i ? 'true' : undefined"
          @click="jump(i)"
        >
          <component :is="ICONS[id]" />
        </button>
      </div>
      <button v-if="keys" type="button" class="lg-emoji__key lg-emoji__delete" :aria-label="text.delete" @click="remove"><IconDeleteLeft /></button>
    </div>
    <div
      v-if="tones"
      ref="popup"
      class="lg-glass lg-emoji__tones"
      role="group"
      :aria-label="text.skinTones"
      :style="{ '--lg-emoji-x': `${tones.x}px`, '--lg-emoji-y': `${tones.y}px` }"
      @mousedown.prevent
      @keydown="toneKey"
    >
      <button
        v-for="(name, i) in text.tones"
        :key="i"
        type="button"
        class="lg-emoji__tone"
        :class="{ 'is-hover': hover === i }"
        :data-tone="i"
        :aria-label="name"
        @click="pickTone(i)"
      >
        {{ withTone(tones.base, i) }}
      </button>
    </div>
  </div>
</template>
