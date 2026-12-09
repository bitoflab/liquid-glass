<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, onUpdated, ref, watch } from 'vue'
import { animateHeight, clampText, watchTextBox, type EllipsisPosition } from '@bitoflab/liquid-glass-core'

/**
 * A text clamped to `rows` lines, as the description of an app in the App
 * Store. The last line ends with an ellipsis and a "more" link. The link
 * expands the text with a height animation.
 *
 * The text is measured with the real font and width. It is measured again
 * when the width changes and when web fonts load.
 */
const props = withDefaults(
  defineProps<{
    /** The text. The default slot replaces it. */
    content?: string
    /** The number of lines of the clamped text. */
    rows?: number
    /** The text of the link that expands the text. */
    expandText?: string
    /** The text of the link that collapses the text. Empty: no link. */
    collapseText?: string
    /** The text in place of the cut part. */
    dots?: string
    /** Where the cut goes. `middle` keeps the end of a file name. */
    position?: EllipsisPosition
  }>(),
  { rows: 3, expandText: 'more', collapseText: '', dots: '…', position: 'end' },
)
/** The full text shows. */
const expanded = defineModel<boolean>('expanded', { default: false })
const emit = defineEmits<{
  /** The "more" or "less" link was pressed. */
  'click-action': [event: MouseEvent]
}>()

const root = ref<HTMLElement | null>(null)
const body = ref<HTMLElement | null>(null)
const full = ref<HTMLElement | null>(null)
const box = ref<HTMLElement | null>(null)
const probe = ref<HTMLElement | null>(null)
const probeAction = ref<HTMLElement | null>(null)

/** The clamped text, or null when the full text fits. */
const clamped = ref<string | null>(null)
/** The full text is on screen. It changes after the height animation of a collapse. */
const open = ref(expanded.value)
let source = ''

function measure() {
  if (!box.value || !probe.value || !full.value) return
  // A hidden text box has no width: measure it when it shows.
  if (!box.value.getBoundingClientRect().width) return
  source = full.value.textContent ?? ''
  clamped.value = clampText(box.value, probe.value, props.expandText ? probeAction.value : null, source, {
    rows: props.rows,
    position: props.position,
    dots: props.dots,
  })
}

// The slot text can change without a change of the props.
function readSource() {
  if ((full.value?.textContent ?? '') !== source) measure()
}
let stop: (() => void) | null = null
let mo: MutationObserver | null = null
onMounted(() => {
  measure()
  if (root.value) stop = watchTextBox(root.value, measure)
  if (full.value) {
    mo = new MutationObserver(readSource)
    mo.observe(full.value, { characterData: true, childList: true, subtree: true })
  }
})
onUpdated(readSource)
onBeforeUnmount(() => {
  stop?.()
  mo?.disconnect()
})
watch(
  () => [props.content, props.rows, props.position, props.dots, props.expandText],
  () => nextTick(measure),
)

let seq = 0
watch(expanded, async (on) => {
  const el = body.value
  const id = ++seq
  if (!el || clamped.value === null) {
    open.value = on
    return
  }
  const from = el.getBoundingClientRect().height
  if (on) {
    open.value = true
    await nextTick()
    await animateHeight(el, from, el.getBoundingClientRect().height)
    return
  }
  // Collapse with the full text on screen, then show the clamped text.
  await animateHeight(el, from, box.value?.getBoundingClientRect().height ?? from)
  if (id === seq) open.value = false
})

function action(e: MouseEvent) {
  emit('click-action', e)
  const next = !expanded.value
  expanded.value = next
  // Without a "less" link, the link goes away: keep the focus in the text.
  if (next && !props.collapseText) nextTick(() => body.value?.focus({ preventScroll: true }))
}
</script>

<template>
  <div ref="root" class="lg-expandable-text" :class="{ 'is-clamped': clamped !== null, 'is-expanded': open }">
    <div ref="body" class="lg-expandable-text__body" tabindex="-1">
      <span ref="full" class="lg-expandable-text__full"><slot>{{ content }}</slot></span>
      <span v-if="clamped !== null && !open" class="lg-expandable-text__text" aria-hidden="true">{{ clamped }}</span>
      <button
        v-if="clamped !== null && (open ? collapseText : expandText)"
        type="button"
        class="lg-expandable-text__action"
        :aria-expanded="open"
        @click="action"
      >
        {{ open ? collapseText : expandText }}
      </button>
    </div>
    <div ref="box" class="lg-expandable-text__body lg-expandable-text__measure" aria-hidden="true">
      <span ref="probe" /><span ref="probeAction" class="lg-expandable-text__action">{{ expandText }}</span>
    </div>
  </div>
</template>
