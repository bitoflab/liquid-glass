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
const props = withDefaults(defineProps<{ title: string; message?: string; actions?: AlertAction[] }>(), {
  actions: () => [{ label: 'OK', role: 'cancel' }],
})
const open = defineModel<boolean>('open', { default: false })
const emit = defineEmits<{ action: [value: string] }>()

const { overlay, inSurface } = useSurface()
const box = ref<HTMLElement | null>(null)
const scrim = ref<HTMLElement | null>(null)
// The backdrop raster has no scrim: pass its colour, so the glass shows the dimmed page.
useGlass(box, () => ({ material: 'thick', dim: scrimDim(scrim.value) }))

function choose(a: AlertAction) {
  emit('action', a.value ?? a.label)
  open.value = false
}
// Focus the first non-cancel action once the alert is on screen.
function focusAction() {
  const el = box.value
  ;(el?.querySelector<HTMLElement>('.lg-alert__action:not(.is-cancel)') ?? el?.querySelector<HTMLElement>('.lg-alert__action'))?.focus({ preventScroll: true })
}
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
