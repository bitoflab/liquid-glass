<script setup lang="ts">
import { computed, nextTick, ref, type Component } from 'vue'
import { RATING_LABELS, capture, ratingFill, ratingKey, starAt, type RatingLabels } from '@bitoflab/liquid-glass-core'
import { IconStar, IconStarFill } from '../icons'

/**
 * A row of stars that sets a rating, or shows one. A tap on a star sets the
 * rating; with `touchable`, a drag across the stars fills them. With
 * `allowHalf`, the left half of a star gives a half star. `readonly` shows any
 * value exactly, such as 4.3.
 */
const props = withDefaults(
  defineProps<{
    /** The number of stars. */
    count?: number
    /** Half stars: from the pointer position and from the arrow keys. */
    allowHalf?: boolean
    /** Shows the value only. The row is an image with an accessible text. */
    readonly?: boolean
    disabled?: boolean
    /** A drag across the stars changes the value. */
    touchable?: boolean
    /** A tap on the chosen star clears the value to 0. */
    clearable?: boolean
    /** The size of one star: px, or any CSS length. */
    size?: number | string
    /** The space between the stars: px, or any CSS length. */
    gap?: number | string
    /** The colour of the filled part. Any CSS colour. */
    tint?: string
    /** The colour of the empty part. Defaults to `tint`. */
    voidColor?: string
    /** The icon of the filled part: a component. */
    icon?: Component
    /** The icon of the empty part: a component. */
    voidIcon?: Component
    labels?: Partial<RatingLabels>
  }>(),
  { count: 5, allowHalf: false, readonly: false, disabled: false, touchable: true, clearable: false },
)
const model = defineModel<number>({ default: 0 })
const emit = defineEmits<{
  /** The value changed by a tap, a drag or a key. */
  change: [value: number]
}>()

const text = computed<RatingLabels>(() => ({ ...RATING_LABELS, ...props.labels }))
const len = (v: number | string | undefined) => (typeof v === 'number' ? `${v}px` : v)
const style = computed(() => ({
  '--lg-rating-tint': props.tint,
  '--lg-rating-void': props.voidColor,
  '--lg-rating-size': len(props.size),
  '--lg-rating-gap': len(props.gap),
}))
const stars = computed(() => Array.from({ length: props.count }, (_, i) => i + 1))
const interactive = computed(() => !props.readonly && !props.disabled)
/** The star that holds the value: it is checked and in the tab order. */
const current = computed(() => Math.ceil(model.value))
const tab = computed(() => Math.min(props.count, Math.max(1, current.value)))

const row = ref<HTMLElement | null>(null)
const starEls = () => row.value?.querySelectorAll<HTMLElement>('.lg-rating__star') ?? []
const rtl = () => !!row.value && getComputedStyle(row.value).direction === 'rtl'

function set(v: number, focus = false) {
  if (v !== model.value) {
    model.value = v
    emit('change', v)
  }
  if (focus) nextTick(() => starEls()[Math.max(1, Math.ceil(v)) - 1]?.focus({ preventScroll: true }))
}

// ————— Pointer: a tap, or a drag across —————

const dragging = ref(false)
/** True while a press on the chosen star can still clear the value. */
let clearing = false
let start = 0
const at = (x: number) => starAt(starEls(), x, { rtl: rtl(), half: props.allowHalf })
function down(e: PointerEvent) {
  if (e.button !== 0 || !interactive.value) return
  const v = at(e.clientX)
  start = v
  clearing = props.clearable && v === model.value
  if (!clearing) set(v)
  if (!props.touchable) return
  capture(e)
  dragging.value = true
}
function move(e: PointerEvent) {
  if (!dragging.value) return
  const v = at(e.clientX)
  if (v === start && clearing) return
  clearing = false
  set(v)
}
function up(e: PointerEvent) {
  dragging.value = false
  // A tap on the chosen star clears it. A drag away and back does not.
  if (clearing && e.type === 'pointerup') set(0)
  clearing = false
}
/** A key press on a star (Space, Enter) chooses it. A pointer click was handled on pointer down. */
function click(e: MouseEvent, n: number) {
  if (e.detail !== 0 || !interactive.value) return
  set(props.clearable && n === model.value ? 0 : n)
}
function key(e: KeyboardEvent) {
  if (!interactive.value) return
  const v = ratingKey(model.value, e.key, { rtl: rtl(), count: props.count, half: props.allowHalf })
  if (v === null) return
  e.preventDefault()
  set(v, true)
}
</script>

<template>
  <div
    v-if="readonly"
    class="lg-rating is-readonly"
    :class="{ 'is-disabled': disabled }"
    :style="style"
    role="img"
    :aria-label="text.value(model, count)"
  >
    <span
      v-for="n in stars"
      :key="n"
      class="lg-rating__star"
      :class="{ 'is-on': ratingFill(model, n) > 0, 'is-full': ratingFill(model, n) >= 1 }"
      :style="{ '--lg-rating-f': ratingFill(model, n) }"
    >
      <component :is="voidIcon ?? IconStar" class="lg-rating__void" />
      <span class="lg-rating__fill"><component :is="icon ?? IconStarFill" /></span>
    </span>
  </div>
  <div
    v-else
    ref="row"
    class="lg-rating"
    :class="{ 'is-disabled': disabled, 'is-dragging': dragging, 'is-touchable': touchable }"
    :style="style"
    role="radiogroup"
    :aria-label="text.label"
    :aria-disabled="disabled || undefined"
    @pointerdown="down"
    @pointermove="move"
    @pointerup="up"
    @pointercancel="up"
    @keydown="key"
  >
    <button
      v-for="n in stars"
      :key="n"
      type="button"
      role="radio"
      class="lg-rating__star"
      :class="{ 'is-on': ratingFill(model, n) > 0, 'is-full': ratingFill(model, n) >= 1 }"
      :style="{ '--lg-rating-f': ratingFill(model, n) }"
      :aria-checked="n === current"
      :aria-label="text.star(n === current ? model : n)"
      :tabindex="n === tab ? 0 : -1"
      :disabled="disabled"
      @click="click($event, n)"
    >
      <component :is="voidIcon ?? IconStar" class="lg-rating__void" />
      <span class="lg-rating__fill"><component :is="icon ?? IconStarFill" /></span>
    </button>
  </div>
</template>
