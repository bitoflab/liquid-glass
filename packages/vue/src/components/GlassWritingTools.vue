<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, watch, type Component } from 'vue'
import {
  WRITING_TOOLS_FORMATS,
  WRITING_TOOLS_LABELS,
  WRITING_TOOLS_MAIN,
  WRITING_TOOLS_TONES,
  addVersion,
  anchor as anchorPanel,
  focusOverlay,
  stepVersion,
  type Placement,
  type WritingToolsAction,
  type WritingToolsLabels,
  type WritingVersions,
} from '@bitoflab/liquid-glass-core'
import { useGlass } from '../composables/useGlass'
import { useSurface } from '../composables/context'
import { IconArrowUp, IconBriefcase, IconConcise, IconFaceSmile, IconListDash, IconListNumber, IconParagraph, IconProofread, IconRedo, IconRewrite, IconTable, IconUndo } from '../icons'

/**
 * The Writing Tools panel for a text selection: a "Describe your change"
 * field, Proofread and Rewrite, three tones, and Summary, Key Points, List
 * and Table. A choice calls `run`. The panel shows a shimmer on the text
 * while `run` works, then the result with Undo, Redo, Revert and Done.
 *
 * With `anchor` (an element or a box, such as the box of a selection), the
 * panel is a popover at the anchor. Without `anchor`, or on a surface
 * narrower than `compactWidth`, it is a sheet at the bottom.
 */
const props = withDefaults(
  defineProps<{
    /** The selected text. */
    text?: string
    /** Changes the text. It gets the action, the text and, for `describe`, the text of the field. */
    run?: (action: WritingToolsAction, text: string, prompt?: string) => Promise<string>
    /** An element or a box (viewport coordinates) to open the popover at. */
    anchor?: HTMLElement | DOMRectReadOnly | null
    /** Where the popover opens. */
    placement?: Placement
    /** Below this surface width (px), the panel is a sheet at the bottom. */
    compactWidth?: number
    labels?: Partial<WritingToolsLabels>
  }>(),
  { text: '', anchor: null, placement: 'auto', compactWidth: 500 },
)
const open = defineModel<boolean>('open', { default: false })
const emit = defineEmits<{
  /** Done: the version that shows. */
  apply: [result: string]
  /** Revert: keep the original text. */
  revert: []
}>()

type Tool = Exclude<WritingToolsAction, 'describe'>
const ICON: Record<Tool, Component> = {
  proofread: IconProofread,
  rewrite: IconRewrite,
  friendly: IconFaceSmile,
  professional: IconBriefcase,
  concise: IconConcise,
  summary: IconParagraph,
  keyPoints: IconListDash,
  list: IconListNumber,
  table: IconTable,
}

const t = computed<WritingToolsLabels>(() => ({ ...WRITING_TOOLS_LABELS, ...props.labels }))
const { overlay, inSurface } = useSurface()
const panel = ref<HTMLElement | null>(null)
useGlass(panel, { material: 'thick', blur: 10 })

const view = ref<'menu' | 'working' | 'result'>('menu')
const versions = ref<WritingVersions>({ items: [], index: 0 })
const prompt = ref('')
const status = ref('')
const failed = ref(false)
const sheet = ref(false)
const style = ref<Record<string, string>>({ visibility: 'hidden' })
const ready = computed(() => !!props.run && props.text.trim() !== '')
const current = computed(() => versions.value.items[versions.value.index] ?? props.text)
/** The last action, for Try Again. */
let last: { action: WritingToolsAction; prompt?: string } | null = null
/** A new run or a close makes an older run's result stale. */
let token = 0
/** The element that had the focus before the panel opened. */
let back: HTMLElement | null = null

const container = () => (typeof overlay.value === 'string' ? document.body : overlay.value)
const isSheet = () => {
  const c = container()
  return !props.anchor || (c === document.body ? innerWidth : c.clientWidth) < props.compactWidth
}

function place() {
  const p = panel.value
  if (!p) return
  if (sheet.value !== isSheet()) {
    sheet.value = !sheet.value
    nextTick(place)
    return
  }
  if (sheet.value || !props.anchor) {
    style.value = { transformOrigin: '50% 100%' }
    return
  }
  const r = anchorPanel(props.anchor, container(), { width: p.offsetWidth, height: p.offsetHeight }, props.placement, 10)
  style.value = { left: `${r.left}px`, top: `${r.top}px`, transformOrigin: `${r.originX}px ${r.originY}px` }
}

function outside(e: PointerEvent) {
  const n = e.target as Node
  if (panel.value?.contains(n)) return
  if (props.anchor && 'contains' in props.anchor && props.anchor.contains(n)) return
  open.value = false
}
function esc(e: KeyboardEvent) {
  if (e.key !== 'Escape' || e.defaultPrevented) return
  e.preventDefault()
  open.value = false
}
let ro: ResizeObserver | null = null
function on() {
  document.addEventListener('pointerdown', outside, true)
  document.addEventListener('keydown', esc)
  addEventListener('resize', place)
  addEventListener('scroll', place, true)
  if (panel.value) {
    ro = new ResizeObserver(() => place())
    ro.observe(panel.value)
  }
}
function off() {
  document.removeEventListener('pointerdown', outside, true)
  document.removeEventListener('keydown', esc)
  removeEventListener('resize', place)
  removeEventListener('scroll', place, true)
  ro?.disconnect()
  ro = null
}

watch(
  open,
  (v) => {
    if (v) {
      back = document.activeElement instanceof HTMLElement ? document.activeElement : null
      view.value = 'menu'
      versions.value = { items: [], index: 0 }
      prompt.value = ''
      status.value = ''
      failed.value = false
      last = null
      sheet.value = isSheet()
      style.value = { left: '0px', top: '0px', visibility: 'hidden' }
      nextTick(() => {
        place()
        on()
      })
    } else {
      token++
      off()
      // Give the focus back when it is in the panel, or nowhere.
      const a = document.activeElement
      if (!a || a === document.body || panel.value?.contains(a)) {
        const to = back && back !== document.body && back.isConnected ? back : props.anchor instanceof HTMLElement ? props.anchor : null
        to?.focus({ preventScroll: true })
      }
    }
  },
  { immediate: true },
)
onBeforeUnmount(off)

/** Keeps the focus in the panel when the button that had it goes away. */
function holdFocus(to?: string) {
  nextTick(() => {
    const p = panel.value
    if (!p) return
    const a = document.activeElement
    if (a && a !== document.body && p.contains(a) && !a.matches(':disabled')) return
    ;((to && p.querySelector<HTMLElement>(to)) || p).focus({ preventScroll: true })
  })
}

async function choose(action: WritingToolsAction, text?: string) {
  if (!ready.value || !props.run) return
  last = { action, prompt: text }
  const mine = ++token
  view.value = 'working'
  failed.value = false
  status.value = t.value.working
  holdFocus()
  try {
    const out = await props.run(action, props.text, text)
    if (mine !== token) return
    const base = versions.value.items.length ? versions.value : { items: [props.text], index: 0 }
    versions.value = addVersion(base, out)
    view.value = 'result'
    status.value = t.value.ready
    holdFocus('.lg-writing__action.is-done')
  } catch {
    if (mine !== token) return
    view.value = versions.value.items.length ? 'result' : 'menu'
    failed.value = true
    status.value = t.value.failed
    holdFocus()
  }
}
function describe() {
  const p = prompt.value.trim()
  if (p) void choose('describe', p)
}
function step(by: number) {
  versions.value = stepVersion(versions.value, by)
  status.value = t.value.version(versions.value.index + 1, versions.value.items.length)
  // At the first or the last version, the arrow turns off: the focus goes to the other arrow.
  holdFocus(`.lg-writing__step:nth-child(${by < 0 ? 2 : 1})`)
}
function again() {
  if (last) void choose(last.action, last.prompt)
}
function done() {
  emit('apply', current.value)
  open.value = false
}
function revert() {
  emit('revert')
  open.value = false
}
</script>

<template>
  <Teleport :to="overlay" defer>
    <div class="lg-layer lg-layer--passive" :class="{ 'lg-layer--fixed': !inSurface }">
      <Transition name="lg-grow" @after-enter="panel && focusOverlay(panel)">
        <div v-if="open" ref="panel" class="lg-glass lg-writing" :class="{ 'is-sheet': sheet }" :style="style" role="dialog" :aria-label="t.title" tabindex="-1">
          <template v-if="view === 'menu'">
            <form class="lg-writing__describe" @submit.prevent="describe">
              <input v-model="prompt" class="lg-writing__input" type="text" enterkeyhint="send" :placeholder="t.describe" :aria-label="t.describe" :disabled="!ready" />
              <button type="submit" class="lg-writing__send" :aria-label="t.send" :disabled="!ready || !prompt.trim()"><IconArrowUp /></button>
            </form>
            <div class="lg-writing__main">
              <button v-for="a in WRITING_TOOLS_MAIN" :key="a" type="button" class="lg-writing__tool" :disabled="!ready" @click="choose(a)">
                <component :is="ICON[a]" class="lg-writing__icon" />
                <span class="lg-writing__label">{{ t[a] }}</span>
              </button>
            </div>
            <div class="lg-writing__tones">
              <button v-for="a in WRITING_TOOLS_TONES" :key="a" type="button" class="lg-writing__tool is-tone" :disabled="!ready" @click="choose(a)">
                <component :is="ICON[a]" class="lg-writing__icon" />
                <span class="lg-writing__label">{{ t[a] }}</span>
              </button>
            </div>
            <div class="lg-writing__formats">
              <button v-for="a in WRITING_TOOLS_FORMATS" :key="a" type="button" class="lg-writing__row" :disabled="!ready" @click="choose(a)">
                <component :is="ICON[a]" class="lg-writing__icon" />
                <span class="lg-writing__label">{{ t[a] }}</span>
              </button>
            </div>
            <p v-if="failed" class="lg-writing__error">{{ t.failed }}</p>
          </template>
          <template v-else>
            <div class="lg-writing__text" :class="{ 'is-working': view === 'working' }" :aria-busy="view === 'working'">
              <span class="lg-writing__body">{{ view === 'working' ? text : current }}</span>
            </div>
            <p v-if="failed" class="lg-writing__error">{{ t.failed }}</p>
            <div class="lg-writing__bar">
              <button type="button" class="lg-writing__step" :aria-label="t.undo" :title="t.undo" :disabled="view === 'working' || versions.index === 0" @click="step(-1)"><IconUndo /></button>
              <button type="button" class="lg-writing__step" :aria-label="t.redo" :title="t.redo" :disabled="view === 'working' || versions.index >= versions.items.length - 1" @click="step(1)"><IconRedo /></button>
              <button type="button" class="lg-writing__step" :aria-label="t.again" :title="t.again" :disabled="view === 'working'" @click="again"><IconRewrite /></button>
              <span class="lg-writing__spacer" />
              <button type="button" class="lg-writing__action" :disabled="view === 'working'" @click="revert">{{ t.revert }}</button>
              <button type="button" class="lg-writing__action is-done" :disabled="view === 'working'" @click="done">{{ t.done }}</button>
            </div>
          </template>
          <span class="lg-writing__status" role="status">{{ status }}</span>
        </div>
      </Transition>
    </div>
  </Teleport>
</template>
