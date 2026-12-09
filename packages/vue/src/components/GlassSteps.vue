<script setup lang="ts">
import { computed, type Component } from 'vue'
import { STEPS_LABELS, stepState, type StepItem as CoreStepItem, type StepsLabels, type StepState } from '@bitoflab/liquid-glass-core'
import { IconCheck, IconXmark } from '../icons'

/** One step. `icon` is an icon component. */
export type StepItem = CoreStepItem<Component>

/**
 * The progress of a task in steps. `horizontal`: circles on a line, as a
 * checkout. `vertical`: a timeline with a time and a text per step, as the
 * tracking of an order. Steps before `active` are finished, and the step at
 * `active` is tinted and glows.
 *
 * Slot: `icon` ({ step, index, state }), in place of the number or the dot.
 */
const props = withDefaults(
  defineProps<{
    steps: StepItem[]
    /** The index of the current step. A value past the last step finishes all steps. */
    active?: number
    direction?: 'horizontal' | 'vertical'
    /** The colour of the finished and the active steps. Any CSS colour. */
    tint?: string
    /** Each step is a button, and a press fires `click-step`. */
    clickable?: boolean
    /** The accessible name of the list. */
    label?: string
    labels?: Partial<StepsLabels>
  }>(),
  { active: 0, direction: 'horizontal', clickable: false },
)
const emit = defineEmits<{ 'click-step': [index: number] }>()
defineSlots<{ icon?: (p: { step: StepItem; index: number; state: StepState }) => unknown }>()

const text = computed<StepsLabels>(() => ({ ...STEPS_LABELS, ...props.labels }))
const states = computed(() => props.steps.map((s, i) => stepState(i, props.active, s.state)))
</script>

<template>
  <ol class="lg-steps" :class="`lg-steps--${direction}`" :style="tint ? { '--lg-tint': tint } : undefined" :aria-label="label">
    <li
      v-for="(step, i) in steps"
      :key="i"
      class="lg-steps__step"
      :class="[`is-${states[i]}`, { 'has-icon': !!step.icon || !!$slots.icon }]"
      :aria-current="i === active ? 'step' : undefined"
    >
      <component :is="clickable ? 'button' : 'div'" class="lg-steps__head" :type="clickable ? 'button' : undefined" @click="clickable && emit('click-step', i)">
        <span class="lg-steps__marker" aria-hidden="true">
          <slot name="icon" :step="step" :index="i" :state="states[i]">
            <component :is="step.icon" v-if="step.icon" />
            <IconCheck v-else-if="states[i] === 'finished'" />
            <IconXmark v-else-if="states[i] === 'error'" />
            <span v-else class="lg-steps__number">{{ i + 1 }}</span>
          </slot>
        </span>
        <span class="lg-steps__text">
          <span class="lg-steps__title">{{ step.title }}<span class="lg-steps__state">, {{ text[states[i]] }}</span></span>
          <span v-if="step.description" class="lg-steps__description">{{ step.description }}</span>
          <span v-if="step.time" class="lg-steps__time">{{ step.time }}</span>
        </span>
      </component>
      <span v-if="i < steps.length - 1" class="lg-steps__line" aria-hidden="true" />
    </li>
  </ol>
</template>
