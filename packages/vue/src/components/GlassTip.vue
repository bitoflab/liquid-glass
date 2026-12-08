<script setup lang="ts">
import { onBeforeUpdate, onMounted, ref, useId, useSlots, watch } from 'vue'
import type { Placement } from '@bitoflab/liquid-glass-core'
import { useGlass } from '../composables/useGlass'
import { useSurface } from '../composables/context'
import { useAnchored } from '../composables/useAnchored'
import { IconXmark } from '../icons'

defineOptions({ inheritAttrs: false })

export interface TipAction {
  label: string
  value?: string
}

/**
 * A tip, as TipKit shows one: an icon, a title, a message, a close button and
 * actions. Without a `trigger` slot it is an inline card in the layout. With a
 * `trigger` slot it is a glass popover with an arrow that points at the
 * trigger. It shows while `open` is true (the default). The close button, a
 * press outside a popover tip or Escape set `open` to false.
 *
 * Slots: `icon`, `trigger`, default (in place of `message`).
 * Attributes such as `class` go to the tip card.
 */
const props = withDefaults(
  defineProps<{
    title: string
    message?: string
    actions?: TipAction[]
    /** Where a popover tip opens. */
    placement?: Placement
    /** A popover tip has an arrow. */
    arrow?: boolean
    /** Accessible name of the close button. */
    closeLabel?: string
  }>(),
  { actions: () => [], placement: 'auto', arrow: true, closeLabel: 'Close tip' },
)
const open = defineModel<boolean>('open', { default: true })
const emit = defineEmits<{ action: [action: TipAction] }>()
const slots = useSlots()
// Slots are not reactive: read them again before each render.
const popover = ref(!!slots.trigger)
onBeforeUpdate(() => (popover.value = !!slots.trigger))

const { overlay, inSurface } = useSurface()
const trigger = ref<HTMLElement | null>(null)
const panel = ref<HTMLElement | null>(null)
// The anchored panel places itself when it opens: start closed, then follow `open`.
const shown = ref(false)
onMounted(() => (shown.value = popover.value && open.value))
watch([open, popover], ([v, p]) => (shown.value = p && v))
watch(shown, (v) => !v && popover.value && (open.value = false))

const ARROW = 11
const { style, side, pointX } = useAnchored(shown, trigger, panel, overlay, () => props.placement, props.arrow ? ARROW + 6 : 8)
useGlass(panel, () => ({
  material: 'thick',
  blur: 10,
  tail: props.arrow ? { side: side.value === 'bottom' ? 'top' : 'bottom', x: pointX.value, size: ARROW } : null,
}))

const close = () => (open.value = false)
const titleId = `lg-tip-${useId()}`
</script>

<template>
  <template v-if="popover">
    <span ref="trigger" class="lg-anchor"><slot name="trigger" /></span>
    <Teleport :to="overlay" defer>
      <div class="lg-layer lg-layer--passive" :class="{ 'lg-layer--fixed': !inSurface }">
        <Transition name="lg-grow">
          <div
            v-if="shown"
            ref="panel"
            v-bind="$attrs"
            class="lg-glass lg-tip lg-tip--popover"
            :class="[`is-${side}`, { 'has-arrow': arrow }]"
            :style="{ ...style, '--lg-arrow-x': `${pointX}px` }"
            role="dialog"
            :aria-labelledby="titleId"
          >
            <div class="lg-tip__main">
              <span v-if="$slots.icon" class="lg-tip__icon" aria-hidden="true"><slot name="icon" /></span>
              <div class="lg-tip__text">
                <p :id="titleId" class="lg-tip__title">{{ title }}</p>
                <div v-if="message || $slots.default" class="lg-tip__message"><slot>{{ message }}</slot></div>
              </div>
              <button type="button" class="lg-tip__close" :aria-label="closeLabel" @click="close"><IconXmark /></button>
            </div>
            <div v-if="actions.length" class="lg-tip__actions">
              <button v-for="a in actions" :key="a.label" type="button" class="lg-tip__action" @click="emit('action', a)">{{ a.label }}</button>
            </div>
          </div>
        </Transition>
      </div>
    </Teleport>
  </template>
  <Transition v-else name="lg-fade">
    <div v-if="open" v-bind="$attrs" class="lg-tip lg-tip--inline" role="note" :aria-labelledby="titleId">
      <div class="lg-tip__main">
        <span v-if="$slots.icon" class="lg-tip__icon" aria-hidden="true"><slot name="icon" /></span>
        <div class="lg-tip__text">
          <p :id="titleId" class="lg-tip__title">{{ title }}</p>
          <div v-if="message || $slots.default" class="lg-tip__message"><slot>{{ message }}</slot></div>
        </div>
        <button type="button" class="lg-tip__close" :aria-label="closeLabel" @click="close"><IconXmark /></button>
      </div>
      <div v-if="actions.length" class="lg-tip__actions">
        <button v-for="a in actions" :key="a.label" type="button" class="lg-tip__action" @click="emit('action', a)">{{ a.label }}</button>
      </div>
    </div>
  </Transition>
</template>
