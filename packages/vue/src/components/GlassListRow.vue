<script setup lang="ts">
import { computed, inject, onBeforeUnmount, ref, useAttrs, watch, type Component } from 'vue'
import { attachSwipe, type SwipeController, type SwipeSide } from '@bitoflab/liquid-glass-core'
import { IconChevronRight, IconMinus, IconReorder, IconTrash } from '../icons'
import { LIST_EDIT_KEY } from '../composables/context'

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
 * Edit mode (GlassList `editing`): a `deletable` row shows a delete control.
 * A press on it shows the Delete button, which fires `delete`. A `movable`
 * row shows a reorder handle; the GlassListSection fires `move`.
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
    /** In edit mode, shows a delete control. */
    deletable?: boolean
    /** In edit mode, shows a reorder handle. */
    movable?: boolean
    /** The text of the Delete button. */
    deleteLabel?: string
    /** The accessible name of the reorder handle. */
    moveLabel?: string
  }>(),
  { chevron: undefined, disabled: false, fullSwipe: true, deletable: false, movable: false, deleteLabel: 'Delete', moveLabel: 'Reorder' },
)
const emit = defineEmits<{
  action: [action: SwipeAction, side: SwipeSide]
  /** The Delete button of edit mode was pressed. Remove the row from your data. */
  delete: []
}>()

const attrs = useAttrs()
const editing = inject(LIST_EDIT_KEY, ref(false))
const editDelete = computed(() => editing.value && props.deletable && !props.disabled)
// In edit mode the swipe shows only the Delete button.
const deleteAction = computed<SwipeAction>(() => ({ label: props.deleteLabel, icon: IconTrash, role: 'destructive' }))
const leading = computed(() => (editing.value ? [] : (props.leadingActions ?? [])))
const trailing = computed(() => (editing.value ? (editDelete.value ? [deleteAction.value] : []) : (props.trailingActions ?? [])))
const swipe = computed(() => !props.disabled && !!(leading.value.length || trailing.value.length))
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
const actions = (side: SwipeSide) => (side === 'leading' ? leading.value : trailing.value)
let controller: SwipeController | null = null
watch(
  [row, slide, swipe],
  ([r, s, on]) => {
    controller?.destroy()
    controller = null
    if (!r || !s || !on) return
    controller = attachSwipe(r, s, {
      fullSwipe: () => props.fullSwipe && !editing.value,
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
  if (action === deleteAction.value) emit('delete')
  else emit('action', action, side)
}
// The delete control shows the Delete button, or hides it.
function toggleDelete() {
  if (row.value?.dataset.swipe === 'trailing') controller?.close()
  else controller?.open('trailing')
}
const name = computed(() => props.label ?? row.value?.querySelector('.lg-listrow__label')?.textContent ?? '')
</script>

<template>
  <div
    ref="row"
    class="lg-listrow"
    :class="{
      'has-icon': $slots.icon,
      'is-clickable': clickable,
      'is-disabled': disabled,
      'has-trailing': $slots.trailing,
      'has-swipe': swipe,
      'is-editing': editing,
      'has-delete': deletable,
      'has-handle': movable,
    }"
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
      <button
        v-if="deletable"
        type="button"
        class="lg-listrow__edit"
        :inert="!editDelete"
        :aria-label="`${deleteLabel} ${name}`.trim()"
        @click.stop="toggleDelete"
      >
        <span class="lg-listrow__minus"><IconMinus /></span>
      </button>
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
      <button v-if="movable" type="button" class="lg-listrow__handle" @click.stop :inert="!editing" :aria-label="`${moveLabel} ${name}`.trim()">
        <IconReorder />
      </button>
    </div>
  </div>
</template>
