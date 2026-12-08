<script setup lang="ts">
import { onBeforeUnmount, ref, watch } from 'vue'
import { holdPageScroll } from '@bitoflab/liquid-glass-core'
import { scrimDim, useGlass } from '../composables/useGlass'
import { useSurface } from '../composables/context'
import GlassButton from './GlassButton.vue'

export interface AlertAction {
  label: string
  value?: string
  role?: 'default' | 'cancel' | 'destructive'
}
/** A text field in an alert, as in a Rename or Sign In alert. */
export interface AlertField {
  placeholder?: string
  /** The text when the alert opens. */
  value?: string
  type?: 'text' | 'password' | 'email' | 'number' | 'tel' | 'url'
  /** The accessible name. Defaults to the placeholder. */
  label?: string
  autocomplete?: string
}
const props = withDefaults(defineProps<{ title: string; message?: string; actions?: AlertAction[]; fields?: AlertField[] }>(), {
  actions: () => [{ label: 'OK', role: 'cancel' }],
  fields: () => [],
})
const open = defineModel<boolean>('open', { default: false })
/** `values`: the texts of the fields, in order. */
const emit = defineEmits<{ action: [value: string, values: string[]] }>()

// The field texts start again from `fields` each time the alert opens.
const values = ref<string[]>([])
watch(open, (v) => v && (values.value = props.fields.map((f) => f.value ?? '')), { immediate: true })

const { overlay, inSurface } = useSurface()
const box = ref<HTMLElement | null>(null)
const scrim = ref<HTMLElement | null>(null)
// The backdrop raster has no scrim: pass its colour, so the glass shows the dimmed page.
useGlass(box, () => ({ material: 'thick', dim: scrimDim(scrim.value) }))

function choose(a: AlertAction) {
  emit('action', a.value ?? a.label, [...values.value])
  open.value = false
}
/** Enter in a field: the main action (the first that is not Cancel). */
function submit() {
  const a = props.actions.find((x) => x.role !== 'cancel') ?? props.actions[0]
  if (a) choose(a)
}
// Focus the first field, or the first non-cancel action, once the alert is on screen.
function focusAction() {
  const el = box.value
  const field = el?.querySelector<HTMLInputElement>('.lg-alert__field')
  if (field) {
    field.focus({ preventScroll: true })
    // The caret goes to the end. Email and number fields have no selection API: setSelectionRange throws there.
    if (/^(text|search|url|tel|password)$/.test(field.type)) field.setSelectionRange(field.value.length, field.value.length)
    return
  }
  ;(el?.querySelector<HTMLElement>('.lg-alert__action:not(.is-cancel)') ?? el?.querySelector<HTMLElement>('.lg-alert__action'))?.focus({ preventScroll: true })
}
// An alert that mounts open has no enter transition. Focus it once its box is in the
// overlay layer, which the deferred Teleport adds after the alert has mounted.
let pendingFocus = open.value
watch(box, (el) => {
  if (!pendingFocus || !el) return
  pendingFocus = false
  if (open.value) focusAction()
}, { flush: 'post' })
function esc(e: KeyboardEvent) {
  if (e.key !== 'Escape') return
  const cancel = props.actions.find((a) => a.role === 'cancel')
  if (cancel) choose(cancel)
}
watch(open, (v) => {
  if (v) {
    document.addEventListener('keydown', esc)
  } else document.removeEventListener('keydown', esc)
})
// While open, a drag on the alert or the dimmed page does not scroll the page behind.
let release: (() => void) | null = null
watch(open, (v) => { release?.(); release = v ? holdPageScroll(() => [scrim.value, box.value]) : null }, { immediate: true })
onBeforeUnmount(() => { document.removeEventListener('keydown', esc); release?.() })
</script>

<template>
  <Teleport :to="overlay" defer>
    <div class="lg-layer lg-layer--center" :class="{ 'lg-layer--fixed': !inSurface }">
      <Transition name="lg-fade">
        <div v-if="open" ref="scrim" class="lg-scrim lg-scrim--alert" />
      </Transition>
      <Transition name="lg-pop" @after-enter="focusAction">
        <div v-if="open" ref="box" class="lg-glass lg-alert" role="alertdialog" aria-modal="true" :aria-label="title">
          <h2 class="lg-alert__title">{{ title }}</h2>
          <p v-if="message || $slots.default" class="lg-alert__message"><slot>{{ message }}</slot></p>
          <div v-if="fields.length" class="lg-alert__fields">
            <input
              v-for="(f, i) in fields"
              :key="i"
              v-model="values[i]"
              class="lg-alert__field"
              :type="f.type ?? 'text'"
              :placeholder="f.placeholder"
              :aria-label="f.label ?? f.placeholder"
              :autocomplete="f.autocomplete ?? 'off'"
              @keydown.enter.prevent="submit"
            />
          </div>
          <div class="lg-alert__actions" :class="{ 'is-stacked': actions.length > 2 }">
            <GlassButton
              v-for="a in actions"
              :key="a.label"
              class="lg-alert__action"
              :class="{ 'is-cancel': a.role === 'cancel', 'is-destructive': a.role === 'destructive' }"
              @click="choose(a)"
            >
              {{ a.label }}
            </GlassButton>
          </div>
        </div>
      </Transition>
    </div>
  </Teleport>
</template>
