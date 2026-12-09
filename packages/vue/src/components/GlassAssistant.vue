<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import { ASSISTANT_LABELS, autoGrow, isSendKey, streamText, type AssistantLabels } from '@bitoflab/liquid-glass-core'
import { useGlass } from '../composables/useGlass'
import { IconArrowUp, IconXmark } from '../icons'

/**
 * An assistant overlay over its parent: a coloured glow that runs around the
 * edges, a glass answer card, and a glass "type to ask" field at the bottom
 * that grows with its text. Text appended to `answer` fades in, so an answer
 * that streams in chunk by chunk shows as it comes.
 *
 * The overlay fills its parent. Give the parent `position: relative`, or put
 * the overlay in the `chrome` slot of a GlassSurface.
 */
const props = withDefaults(
  defineProps<{
    /** The answer text. Append text to it to stream the answer. */
    answer?: string
    /** A request runs: the glow turns faster, and the card shows `labels.thinking` until text comes. */
    busy?: boolean
    /** The placeholder of the field. Defaults to `labels.placeholder`. */
    placeholder?: string
    /** The field grows up to this number of lines, then scrolls. */
    maxRows?: number
    labels?: Partial<AssistantLabels>
  }>(),
  { answer: '', busy: false, maxRows: 5 },
)
const open = defineModel<boolean>('open', { default: false })
/** The text in the field. */
const query = defineModel<string>('query', { default: '' })
const emit = defineEmits<{
  /** Enter or the send button. The field clears after the event. */
  submit: [query: string]
  /** The close button or Escape. `open` turns false. */
  close: []
}>()

const t = computed<AssistantLabels>(() => ({ ...ASSISTANT_LABELS, ...props.labels }))
const card = ref<HTMLElement | null>(null)
const scroller = ref<HTMLElement | null>(null)
const field = ref<HTMLElement | null>(null)
const shut = ref<HTMLElement | null>(null)
const area = ref<HTMLTextAreaElement | null>(null)
useGlass(card, { material: 'thick', blur: 10 })
useGlass(field, { material: 'regular' })
useGlass(shut, { material: 'regular' })

/** The question of the answer that shows. */
const asked = ref('')
const stream = ref(streamText(null, props.answer))
watch(
  () => props.answer,
  (v) => {
    const el = scroller.value
    // Follow the end of the answer while the reader is at the end.
    const atEnd = !el || el.scrollTop + el.clientHeight >= el.scrollHeight - 24
    stream.value = streamText(stream.value, v)
    if (atEnd) nextTick(() => scroller.value && (scroller.value.scrollTop = scroller.value.scrollHeight))
  },
)
const hasCard = computed(() => !!(asked.value || props.answer || props.busy))

const grow = () => area.value && autoGrow(area.value, props.maxRows)
watch([query, () => props.maxRows], () => nextTick(grow))

let back: HTMLElement | null = null
function esc(e: KeyboardEvent) {
  if (e.key !== 'Escape' || e.defaultPrevented) return
  e.preventDefault()
  close()
}
watch(
  open,
  (v) => {
    if (v) {
      back = document.activeElement instanceof HTMLElement ? document.activeElement : null
      asked.value = ''
      stream.value = streamText(null, props.answer)
      document.addEventListener('keydown', esc)
      nextTick(() => {
        grow()
        area.value?.focus({ preventScroll: true })
      })
    } else {
      document.removeEventListener('keydown', esc)
      const a = document.activeElement
      if ((!a || a === document.body || area.value === a || card.value?.contains(a) || shut.value === a) && back?.isConnected) back.focus({ preventScroll: true })
    }
  },
  { immediate: true },
)
onBeforeUnmount(() => document.removeEventListener('keydown', esc))

function close() {
  open.value = false
  emit('close')
}
function send() {
  const q = query.value.trim()
  if (!q || props.busy) return
  emit('submit', query.value)
  asked.value = q
  query.value = ''
  area.value?.focus({ preventScroll: true })
}
function keydown(e: KeyboardEvent) {
  if (!isSendKey(e)) return
  e.preventDefault()
  send()
}

defineExpose({ focus: () => area.value?.focus() })
</script>

<template>
  <Transition name="lg-fade">
    <div v-if="open" class="lg-assistant" :class="{ 'is-busy': busy }">
      <div class="lg-assistant__glow" aria-hidden="true">
        <span class="lg-assistant__halo" />
        <span class="lg-assistant__ring" />
      </div>
      <div class="lg-assistant__panel" role="dialog" :aria-label="t.label">
        <div v-if="hasCard" ref="card" class="lg-glass lg-assistant__card">
          <div ref="scroller" class="lg-assistant__scroll">
            <p v-if="asked" class="lg-assistant__question">{{ asked }}</p>
            <div class="lg-assistant__answer" aria-live="polite" :aria-busy="busy">
              <span v-if="busy && !answer" class="lg-assistant__thinking">{{ t.thinking }}</span>
              <span v-if="stream.settled" class="lg-assistant__settled">{{ stream.settled }}</span>
              <span v-for="c in stream.chunks" :key="c.id" class="lg-assistant__chunk">{{ c.text }}</span>
            </div>
          </div>
        </div>
        <div class="lg-assistant__bar">
          <button ref="shut" type="button" class="lg-glass lg-assistant__close" :aria-label="t.close" @click="close"><IconXmark /></button>
          <div ref="field" class="lg-glass lg-assistant__field" @click.self="area?.focus()">
            <textarea
              ref="area"
              v-model="query"
              class="lg-assistant__input"
              rows="1"
              enterkeyhint="send"
              :placeholder="placeholder ?? t.placeholder"
              :aria-label="placeholder ?? t.placeholder"
              @keydown="keydown"
            />
            <button type="button" class="lg-assistant__send" :aria-label="t.send" :disabled="busy || !query.trim()" @click="send"><IconArrowUp /></button>
          </div>
        </div>
      </div>
    </div>
  </Transition>
</template>
