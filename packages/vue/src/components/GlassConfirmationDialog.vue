<script setup lang="ts">
import { ref, useId, watch } from 'vue'
import { useGlass } from '../composables/useGlass'
import { useSurface } from '../composables/context'
import { useAnchored } from '../composables/useAnchored'
import type { Placement } from '@bitoflab/liquid-glass-core'
import GlassButton from './GlassButton.vue'

export interface DialogAction {
  label: string
  value?: string
  /** `cancel` actions do not show: a press outside or Escape picks them. */
  role?: 'default' | 'destructive' | 'cancel'
  disabled?: boolean
}

/**
 * The iOS confirmation dialog (an action sheet). It grows out of the control
 * that opened it, as a glass card with a stack of actions. The page is not
 * dimmed. A press outside the card, or Escape, cancels it.
 *
 * Put the control in the `trigger` slot. `action` sends the chosen value;
 * `cancel` fires when the dialog closes without a choice.
 */
const props = withDefaults(
  defineProps<{
    title?: string
    message?: string
    actions: DialogAction[]
    placement?: Placement
  }>(),
  { placement: 'auto' },
)
const open = defineModel<boolean>('open', { default: false })
const emit = defineEmits<{ action: [value: string]; cancel: [] }>()

const { overlay, inSurface } = useSurface()
const trigger = ref<HTMLElement | null>(null)
const card = ref<HTMLElement | null>(null)
useGlass(card, { material: 'thick' })
const { style } = useAnchored(open, trigger, card, overlay, () => props.placement, 10)

let chosen = false
watch(open, (v) => {
  if (v) chosen = false
  else if (!chosen) {
    const cancel = props.actions.find((a) => a.role === 'cancel')
    if (cancel) emit('action', cancel.value ?? cancel.label)
    emit('cancel')
  }
})

function choose(a: DialogAction) {
  if (a.disabled) return
  chosen = true
  emit('action', a.value ?? a.label)
  open.value = false
  // Give focus back to the control that opened it.
  trigger.value?.querySelector<HTMLElement>('button,a[href],[tabindex]')?.focus()
}
function focusFirst() {
  card.value?.querySelector<HTMLElement>('.lg-dialog__action:not(:disabled)')?.focus({ preventScroll: true })
}
function key(e: KeyboardEvent) {
  const d = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0
  if (!d || !card.value) return
  e.preventDefault()
  const all = [...card.value.querySelectorAll<HTMLElement>('.lg-dialog__action:not(:disabled)')]
  const i = all.indexOf(document.activeElement as HTMLElement)
  all[(i + d + all.length) % all.length]?.focus()
}
const toggle = () => (open.value = !open.value)
const titleId = useId()
</script>

<template>
  <span ref="trigger" class="lg-anchor" @click="toggle">
    <slot name="trigger" :open="open" :toggle="toggle" />
  </span>
  <Teleport :to="overlay" defer>
    <div class="lg-layer lg-layer--passive" :class="{ 'lg-layer--fixed': !inSurface }">
      <Transition name="lg-grow" @after-enter="focusFirst">
        <div
          v-if="open"
          ref="card"
          class="lg-glass lg-dialog"
          :style="style"
          role="dialog"
          aria-modal="true"
          :aria-labelledby="title ? titleId : undefined"
          :aria-label="title ? undefined : 'Choose an action'"
          @keydown="key"
        >
          <div v-if="title || message || $slots.default" class="lg-dialog__head">
            <h2 v-if="title" :id="titleId" class="lg-dialog__title">{{ title }}</h2>
            <p v-if="message || $slots.default" class="lg-dialog__message"><slot>{{ message }}</slot></p>
          </div>
          <GlassButton
            v-for="a in actions.filter((x) => x.role !== 'cancel')"
            :key="a.label"
            class="lg-dialog__action"
            :class="{ 'is-destructive': a.role === 'destructive' }"
            :disabled="a.disabled"
            @click="choose(a)"
          >
            {{ a.label }}
          </GlassButton>
        </div>
      </Transition>
    </div>
  </Teleport>
</template>
