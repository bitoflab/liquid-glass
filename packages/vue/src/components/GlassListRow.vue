<script setup lang="ts">
import { computed, onBeforeUnmount, ref, useAttrs, watch, type Component } from 'vue'
import { attachSwipe, type SwipeController, type SwipeSide } from '@bitoflab/liquid-glass-core'
import { IconChevronRight } from '../icons'

/** A button that a swipe on a GlassListRow shows. */
export interface SwipeAction {
  label: string
  value?: string
  icon?: Component
  /** Colour of the button. Any CSS colour. Destructive actions default to red. */
  tint?: string
  role?: 'default' | 'destructive'
  disabled?: boolean
}

/**
 * One row of a GlassListSection: an icon, a label, a value and a chevron.
 * With `href` the row is a link; with a click listener it is a button.
 * Both show a chevron unless `chevron` is false. A control such as a
 * GlassToggle goes in the `trailing` slot of a row that is not clickable.
 *
 * Swipe actions: a swipe to the left shows `trailingActions`, a swipe to the
 * right shows `leadingActions` (as SwiftUI `swipeActions`). The first action
 * is the outermost one. With `fullSwipe`, a long swipe fires it. Arrow keys
 * open the actions from the keyboard. A chosen action comes in the `action` event.
 *
 * Slots: default (label), `icon`, `subtitle`, `value`, `trailing`.
 */
const props = withDefaults(
  defineProps<{
    label?: string
    subtitle?: string
    value?: string | number
    /** A count shown in grey before the chevron, as the iOS list badge. */
    badge?: string | number
    href?: string
    target?: string
    /** Shows the chevron. Defaults to true for links and buttons. */
    chevron?: boolean
    /** Colour of the icon. Any CSS colour. */
    tint?: string
    disabled?: boolean
    /** Buttons that a swipe to the right shows. */
    leadingActions?: SwipeAction[]
    /** Buttons that a swipe to the left shows. */
    trailingActions?: SwipeAction[]
    /** A long swipe fires the outermost action. */
    fullSwipe?: boolean
  }>(),
  { chevron: undefined, disabled: false, fullSwipe: true },
)
const emit = defineEmits<{ action: [action: SwipeAction, side: SwipeSide] }>()

const attrs = useAttrs()
const swipe = computed(() => !props.disabled && !!(props.leadingActions?.length || props.trailingActions?.length))
const clickable = computed(() => !!props.href || 'onClick' in attrs)
const tag = computed(() => (props.href ? 'a' : clickable.value ? 'button' : 'div'))
const showChevron = computed(() => props.chevron ?? clickable.value)
const mainAttrs = computed(() => {
  if (tag.value === 'a') return props.disabled ? { 'aria-disabled': 'true' } : { href: props.href, target: props.target }
  if (tag.value === 'button') return { type: 'button', disabled: props.disabled }
  // A row with swipe actions takes focus, so arrow keys can open them.
  return swipe.value ? { tabindex: 0 } : {}
})

const row = ref<HTMLElement | null>(null)
const slide = ref<HTMLElement | null>(null)
const actions = (side: SwipeSide) => (side === 'leading' ? props.leadingActions : props.trailingActions) ?? []
let controller: SwipeController | null = null
watch(
  [row, slide, swipe],
  ([r, s, on]) => {
    controller?.destroy()
    controller = null
    if (!r || !s || !on) return
    controller = attachSwipe(r, s, {
      fullSwipe: () => props.fullSwipe,
      onFull: (side) => {
        const first = actions(side).find((a) => !a.disabled)
        if (first) emit('action', first, side)
      },
    })
  },
  { flush: 'post', immediate: true },
)
onBeforeUnmount(() => controller?.destroy())
function choose(action: SwipeAction, side: SwipeSide) {
  controller?.close()
  emit('action', action, side)
}
</script>

<template>
  <div
    ref="row"
    class="lg-listrow"
    :class="{ 'has-icon': $slots.icon, 'is-clickable': clickable, 'is-disabled': disabled, 'has-trailing': $slots.trailing, 'has-swipe': swipe }"
    role="listitem"
  >
    <template v-if="swipe">
      <div
        v-for="side in (['leading', 'trailing'] as const).filter((s) => actions(s).length)"
        :key="side"
        class="lg-listrow__actions"
        :class="`lg-listrow__actions--${side}`"
        role="group"
      >
        <button
          v-for="action in actions(side)"
          :key="action.value ?? action.label"
          type="button"
          class="lg-swipe-action"
          :class="{ 'is-destructive': action.role === 'destructive' }"
          :style="{ '--lg-tint': action.tint }"
          :disabled="action.disabled"
          @click.stop="choose(action, side)"
        >
          <component :is="action.icon" v-if="action.icon" class="lg-swipe-action__icon" />
          <span class="lg-swipe-action__label">{{ action.label }}</span>
        </button>
      </div>
    </template>
    <div ref="slide" class="lg-listrow__slide">
      <component :is="tag" class="lg-listrow__main" v-bind="mainAttrs">
        <span v-if="$slots.icon" class="lg-listrow__icon" :style="{ '--lg-tint': tint }" aria-hidden="true"><slot name="icon" /></span>
        <span class="lg-listrow__text">
          <span class="lg-listrow__label"><slot>{{ label }}</slot></span>
          <span v-if="subtitle || $slots.subtitle" class="lg-listrow__subtitle"><slot name="subtitle">{{ subtitle }}</slot></span>
        </span>
        <span v-if="value !== undefined || $slots.value" class="lg-listrow__value"><slot name="value">{{ value }}</slot></span>
        <span v-if="badge !== undefined && badge !== ''" class="lg-listrow__value lg-listrow__badge">{{ badge }}</span>
        <IconChevronRight v-if="showChevron" class="lg-listrow__chevron" />
      </component>
      <span v-if="$slots.trailing" class="lg-listrow__trailing"><slot name="trailing" /></span>
    </div>
  </div>
</template>
