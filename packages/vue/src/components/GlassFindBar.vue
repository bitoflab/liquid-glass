<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import { clearMatches, findRanges, paintMatches, revealRange, type FindOptions } from '@bitoflab/liquid-glass-core'
import { useGlass } from '../composables/useGlass'
import GlassMenu, { type MenuItem } from './GlassMenu.vue'
import { IconChevronDown, IconChevronUp, IconClear, IconPencil, IconSearchMenu, IconXmark } from '../icons'

export interface FindReplaceEvent {
  query: string
  replacement: string
  /** The match to replace, from 0, or null for every match. */
  index: number | null
  options: FindOptions
}

/**
 * The find navigator, as on a text view: a glass bar with a find field, the
 * match count, previous and next buttons and a Done button. With
 * `replaceable`, the options menu turns on a replace field.
 *
 * It finds the text in `target` and highlights the matches (CSS Custom
 * Highlight API). The component does not change your text: on Replace it
 * fires `replace`, and you change the text, for example with `replaceInText`.
 * Put it in the `chrome` slot of a GlassSurface: it sits on the bottom edge.
 */
const props = withDefaults(
  defineProps<{
    /** The element whose text it finds. */
    target?: HTMLElement | null
    /** Adds Find and Replace to the options menu. */
    replaceable?: boolean
    /** The placeholder and the accessible name of the find field. */
    placeholder?: string
    /** The placeholder and the accessible name of the replace field. */
    replacePlaceholder?: string
    /** The text of the Replace button. */
    replaceLabel?: string
    label?: string
  }>(),
  { target: null, replaceable: false, placeholder: 'Find', replacePlaceholder: 'Replace', replaceLabel: 'Replace' },
)
const open = defineModel<boolean>('open', { default: false })
const query = defineModel<string>({ default: '' })
const replacement = defineModel<string>('replacement', { default: '' })
const replacing = defineModel<boolean>('replacing', { default: false })
const options = defineModel<FindOptions>('options', { default: () => ({}) })
const emit = defineEmits<{
  replace: [event: FindReplaceEvent]
  /** The number of matches or the current match changed. `current` is from 0, or -1 with no match. */
  matches: [count: number, current: number]
}>()

// The replace field shows only when replacing is allowed.
const showReplace = computed(() => replacing.value && props.replaceable)

const closeBtn = ref<HTMLElement | null>(null)
const panel = ref<HTMLElement | null>(null)
const input = ref<HTMLInputElement | null>(null)
useGlass(closeBtn, { material: 'regular' })
useGlass(panel, { material: 'regular' })

let ranges: Range[] = []
const count = ref(0)
const current = ref(-1)
watch([count, current], ([n, i]) => emit('matches', n, i))
/** This bar's highlights: other find bars keep theirs. */
const owner = {}
/** The last single replace, until the text changes: the match number and the count before it. */
let replaced: { index: number; count: number } | null = null

function paint() {
  if (ranges.length) paintMatches(ranges, current.value, owner)
  else clearMatches(owner)
}
/** Finds again. `keep` keeps the current match number, as after a replace. */
function search(keep: boolean) {
  const t = props.target
  ranges = open.value && t ? findRanges(t, query.value, options.value) : []
  const n = ranges.length
  let i = keep && current.value >= 0 ? current.value : 0
  // After a replace, go to the match after the new text. The new text can hold
  // the query too ("lemon" to "lemons"): it adds n - count + 1 matches there.
  if (keep && replaced) i = replaced.index + Math.max(0, n - replaced.count + 1)
  replaced = null
  count.value = n
  current.value = !n ? -1 : i % n
  paint()
}
function go(step: number) {
  if (!count.value) return
  current.value = (current.value + step + count.value) % count.value
  paint()
  revealRange(ranges[current.value])
}

watch([query, () => ({ ...options.value }), () => props.target], () => {
  search(false)
  if (ranges[current.value]) revealRange(ranges[current.value])
})

// Find again when the text changes, such as after a replace.
let observer: MutationObserver | null = null
let frame = 0
function observe() {
  observer?.disconnect()
  observer = null
  if (!open.value || !props.target) return
  observer = new MutationObserver(() => {
    frame ||= requestAnimationFrame(() => {
      frame = 0
      search(true)
    })
  })
  observer.observe(props.target, { subtree: true, childList: true, characterData: true })
}
watch(
  [open, () => props.target],
  ([v]) => {
    observe()
    search(false)
    if (v) nextTick(() => input.value?.focus({ preventScroll: true }))
  },
  { immediate: true },
)
onBeforeUnmount(() => {
  observer?.disconnect()
  cancelAnimationFrame(frame)
  clearMatches(owner)
})

const menuItems = computed<MenuItem[]>(() => [
  ...(props.replaceable
    ? [
        { label: 'Find', value: 'find', checked: !showReplace.value },
        { label: 'Find and Replace', value: 'replace', checked: showReplace.value },
      ]
    : []),
  { label: 'Match Case', value: 'case', checked: !!options.value.caseSensitive, divider: props.replaceable },
  { label: 'Whole Words', value: 'words', checked: !!options.value.wholeWords },
  ...(showReplace.value ? [{ label: 'Replace All', value: 'all', divider: true, disabled: !count.value }] : []),
])
function onMenu(item: MenuItem) {
  if (item.value === 'find') replacing.value = false
  else if (item.value === 'replace') replacing.value = true
  else if (item.value === 'case') options.value = { ...options.value, caseSensitive: !options.value.caseSensitive }
  else if (item.value === 'words') options.value = { ...options.value, wholeWords: !options.value.wholeWords }
  else if (item.value === 'all') replace(null)
}

function replace(index: number | null) {
  if (!count.value) return
  replaced = index === null ? null : { index, count: count.value }
  emit('replace', { query: query.value, replacement: replacement.value, index, options: { ...options.value } })
}
function onKey(e: KeyboardEvent) {
  if (e.key === 'Enter') {
    e.preventDefault()
    go(e.shiftKey ? -1 : 1)
  } else if (e.key === 'Escape') open.value = false
}
function clear() {
  query.value = ''
  input.value?.focus()
}
const countText = computed(() => (count.value ? `${current.value + 1}/${count.value}` : '0/0'))

defineExpose({ next: () => go(1), previous: () => go(-1), focus: () => input.value?.focus() })
</script>

<template>
  <Transition name="lg-findbar">
    <div v-if="open" class="lg-findbar" role="search" :aria-label="label ?? placeholder">
      <button ref="closeBtn" type="button" class="lg-glass lg-findbar__close" aria-label="Done" @click="open = false"><IconXmark /></button>
      <div ref="panel" class="lg-glass lg-findbar__panel">
        <div class="lg-findbar__row">
          <div class="lg-findbar__field">
            <GlassMenu :items="menuItems" placement="top" label="Find options" @select="onMenu">
              <template #trigger>
                <button type="button" class="lg-findbar__options" aria-label="Find options"><IconSearchMenu /></button>
              </template>
            </GlassMenu>
            <input
              ref="input"
              v-model="query"
              class="lg-findbar__input"
              type="search"
              enterkeyhint="search"
              autocomplete="off"
              spellcheck="false"
              :placeholder="placeholder"
              :aria-label="placeholder"
              @keydown="onKey"
            />
            <span v-if="query" class="lg-findbar__count" aria-live="polite" :aria-label="count ? `${current + 1} of ${count}` : 'No matches'">{{ countText }}</span>
            <button v-if="query" type="button" class="lg-findbar__clear" aria-label="Clear" @click="clear"><IconClear /></button>
          </div>
          <div class="lg-findbar__steps">
            <button type="button" aria-label="Previous match" :disabled="!count" @click="go(-1)"><IconChevronUp /></button>
            <button type="button" aria-label="Next match" :disabled="!count" @click="go(1)"><IconChevronDown /></button>
          </div>
        </div>
        <div v-if="showReplace" class="lg-findbar__row">
          <label class="lg-findbar__field">
            <IconPencil class="lg-findbar__icon" />
            <input v-model="replacement" class="lg-findbar__input" type="text" autocomplete="off" spellcheck="false" :placeholder="replacePlaceholder" :aria-label="replacePlaceholder" @keydown.enter.prevent="replace(current)" />
          </label>
          <button type="button" class="lg-findbar__replace" :disabled="!count" @click="replace(current)">{{ replaceLabel }}</button>
        </div>
      </div>
    </div>
  </Transition>
</template>
