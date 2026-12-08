<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import { scrimDim, useGlass } from '../composables/useGlass'
import { useSurface } from '../composables/context'
import { useAnchored } from '../composables/useAnchored'
import { REACTION_LABELS, anchor, reactionItems, wake, type ReactionItem, type ReactionLabels } from '@bitoflab/liquid-glass-core'
import type { MenuItem } from './GlassMenu.vue'
import ReactionBar from './ReactionBar.vue'

defineOptions({ inheritAttrs: false })

/**
 * The iOS context menu. Wrap any content in it. A long press (touch) or a
 * right-click opens a glass menu next to the content. The page dims, and the
 * content stays bright and lifts a little. A press anywhere else closes it.
 * The Menu key and Shift+F10 open it from the keyboard.
 * Attributes such as `class` go to the content wrapper.
 *
 * With `reactions`, a Tapback bar shows over the content and the menu under
 * it, as Messages does for a message. `v-model:reaction` holds the chosen
 * reaction; a press on a reaction fires `react` and closes the menu.
 */
const props = withDefaults(
  defineProps<{
    items: MenuItem[]
    /** Accessible name of the menu. */
    label?: string
    disabled?: boolean
    /** How long a touch must be held, in ms. */
    longPress?: number
    as?: string
    /** Shows a Tapback bar over the content: true for the six Tapback reactions, or your own emoji. */
    reactions?: boolean | (string | ReactionItem)[]
    /** Shows a button for more emoji at the end of the bar. It fires `more-reactions`. */
    moreReactions?: boolean
    reactionLabels?: Partial<ReactionLabels>
  }>(),
  { disabled: false, longPress: 500, as: 'div', reactions: false, moreReactions: false },
)
const open = defineModel<boolean>('open', { default: false })
const emit = defineEmits<{
  select: [item: MenuItem]
  /** A reaction was chosen (its value), or taken away (null). */
  react: [value: string | null]
  'more-reactions': []
}>()
/** The chosen reaction, or null. */
const reaction = defineModel<string | null>('reaction', { default: null })

const { overlay, inSurface } = useSurface()
const source = ref<HTMLElement | null>(null)
const menu = ref<HTMLElement | null>(null)
const scrim = ref<HTMLElement | null>(null)
// The backdrop raster has no scrim: pass its colour, so the menu shows the dimmed page.
useGlass(menu, () => ({ material: 'thick', dim: scrimDim(scrim.value) }))
const hasReactions = computed(() => props.reactions !== false)
const reactionList = computed(() => reactionItems(Array.isArray(props.reactions) ? props.reactions : null))
const reactionText = computed<ReactionLabels>(() => ({ ...REACTION_LABELS, ...props.reactionLabels }))
const bar = ref<InstanceType<typeof ReactionBar> | null>(null)
// With reactions, the bar goes over the content and the menu under it.
const { style } = useAnchored(
  open,
  source,
  menu,
  overlay,
  () => (hasReactions.value ? 'bottom' : 'auto'),
  14,
  () => [bar.value?.el],
)

const LIFT = 1.04
const pressing = ref(false)
const hole = ref('none')

// ————— Opening —————

function show() {
  if (props.disabled || open.value) return
  open.value = true
}
watch(open, (v) => {
  wake(900)
  if (v) nextTick(() => {
    cutHole()
    placeBar()
  })
})

// ————— Reactions —————

const barStyle = ref<Record<string, string>>({ visibility: 'hidden' })
/** Puts the reaction bar over the lifted content, at its leading edge, inside the layer. */
function placeBar() {
  const s = source.value
  const b = bar.value?.el
  const layer = b?.parentElement?.parentElement
  if (!s || !b || !layer) return
  const l = layer.getBoundingClientRect()
  const r = anchor(s, layer, { width: b.offsetWidth, height: b.offsetHeight }, 'top', 10 + (s.offsetHeight * (LIFT - 1)) / 2)
  const sr = s.getBoundingClientRect()
  const left = Math.min(Math.max(sr.left - l.left, 8), l.width - b.offsetWidth - 8)
  barStyle.value = { left: `${left}px`, top: `${r.top}px`, transformOrigin: `${Math.min(24, b.offsetWidth / 2)}px 100%` }
}
let reactTimer = 0
function react(value: string) {
  const next = reaction.value === value ? null : value
  reaction.value = next
  emit('react', next)
  // The chosen emoji pops, then the menu closes.
  clearTimeout(reactTimer)
  reactTimer = window.setTimeout(() => {
    open.value = false
    source.value?.querySelector<HTMLElement>('button,a[href],[tabindex]')?.focus()
  }, 250)
}
function askMoreReactions() {
  emit('more-reactions')
  open.value = false
}
onBeforeUnmount(() => clearTimeout(reactTimer))

/** A clip path for the scrim with a hole where the lifted content is. */
function cutHole() {
  const s = source.value
  const layer = scrim.value?.parentElement
  if (!s || !layer) return
  const l = layer.getBoundingClientRect()
  // The content grows by LIFT around its centre while the menu is open. The
  // growth is still running now, so take the centre (which does not move) and
  // the size without the transform.
  const r = s.getBoundingClientRect()
  const w = s.offsetWidth * LIFT
  const h = s.offsetHeight * LIFT
  const x = r.left + r.width / 2 - l.left - w / 2
  const y = r.top + r.height / 2 - l.top - h / 2
  const shape = (s.firstElementChild as HTMLElement | null) ?? s
  const k = Math.min((parseFloat(getComputedStyle(shape).borderTopLeftRadius) || 0) * LIFT, w / 2, h / 2)
  const W = l.width
  const H = l.height
  hole.value =
    `path(evenodd, 'M0 0H${W}V${H}H0Z` +
    `M${x + k} ${y}H${x + w - k}A${k} ${k} 0 0 1 ${x + w} ${y + k}V${y + h - k}A${k} ${k} 0 0 1 ${x + w - k} ${y + h}` +
    `H${x + k}A${k} ${k} 0 0 1 ${x} ${y + h - k}V${y + k}A${k} ${k} 0 0 1 ${x + k} ${y}Z')`
}

// ————— Long press —————

let timer = 0
let startX = 0
let startY = 0
// Set when a long press opened the menu: the clicks of that press must not
// reach the content.
let fired = false
let swallow = false
let swallowTimer = 0

function cancelPress() {
  clearTimeout(timer)
  timer = 0
  pressing.value = false
}
function down(e: PointerEvent) {
  if (props.disabled || e.pointerType === 'mouse' || !e.isPrimary) return
  startX = e.clientX
  startY = e.clientY
  pressing.value = true
  fired = false
  timer = window.setTimeout(() => {
    timer = 0
    pressing.value = false
    fired = true
    swallow = true
    clearTimeout(swallowTimer)
    show()
  }, props.longPress)
  wake(props.longPress + 600)
}
function move(e: PointerEvent) {
  if (timer && Math.hypot(e.clientX - startX, e.clientY - startY) > 10) cancelPress()
}
function up() {
  cancelPress()
  if (!fired) return
  fired = false
  // Some browsers send the click a little after the finger lifts.
  clearTimeout(swallowTimer)
  swallowTimer = window.setTimeout(() => (swallow = false), 400)
}
// iOS makes a click from the touch; cancelling the touchend stops it.
// The touchend always reaches the content, but the pointerup can go to the
// layer that now covers it. So the touchend also ends the press.
function touchend(e: TouchEvent) {
  if (fired || swallow) e.preventDefault()
  up()
}
function click(e: MouseEvent) {
  if (!swallow) return
  e.preventDefault()
  e.stopPropagation()
}
function contextmenu(e: MouseEvent) {
  if (props.disabled) return
  e.preventDefault()
  cancelPress()
  show()
}
onBeforeUnmount(() => {
  cancelPress()
  clearTimeout(swallowTimer)
})

// ————— Menu —————

function choose(item: MenuItem) {
  if (item.disabled) return
  emit('select', item)
  open.value = false
  // Give focus back to the control that opened it.
  source.value?.querySelector<HTMLElement>('button,a[href],[tabindex]')?.focus()
}
function focusFirst() {
  menu.value?.querySelector<HTMLElement>('.lg-menu__item:not(:disabled)')?.focus({ preventScroll: true })
}
function key(e: KeyboardEvent) {
  const d = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0
  if (!d || !menu.value) return
  e.preventDefault()
  const all = [...menu.value.querySelectorAll<HTMLElement>('.lg-menu__item:not(:disabled)')]
  const i = all.indexOf(document.activeElement as HTMLElement)
  all[(i + d + all.length) % all.length]?.focus()
}
</script>

<template>
  <component
    :is="as"
    ref="source"
    v-bind="$attrs"
    class="lg-ctx-source"
    :class="{ 'is-pressing': pressing, 'is-lifted': open }"
    @pointerdown="down"
    @pointermove="move"
    @pointerup="up"
    @pointercancel="up"
    @touchend="touchend"
    @click.capture="click"
    @contextmenu="contextmenu"
  >
    <slot :open="open" />
  </component>
  <Teleport :to="overlay" defer>
    <div class="lg-layer" :class="{ 'lg-layer--fixed': !inSurface }">
      <Transition name="lg-fade">
        <div v-if="open" ref="scrim" class="lg-scrim lg-scrim--context" :style="{ clipPath: hole }" aria-hidden="true" />
      </Transition>
      <Transition name="lg-fade">
        <div v-if="open" class="lg-ctx-catcher" aria-hidden="true" @pointerdown="open = false" @wheel.prevent @touchmove.prevent @contextmenu.prevent="open = false" />
      </Transition>
      <Transition name="lg-grow">
        <div v-if="open && hasReactions" class="lg-ctx-reactions" :style="barStyle">
          <ReactionBar
            ref="bar"
            :items="reactionList"
            :selected="reaction"
            :labels="reactionText"
            :more="moreReactions"
            :dim="scrimDim(scrim)"
            @select="react"
            @more="askMoreReactions"
          />
        </div>
      </Transition>
      <Transition name="lg-grow" @after-enter="focusFirst">
        <div v-if="open" ref="menu" class="lg-glass lg-menu lg-menu--leading" :style="style" role="menu" :aria-label="label" @keydown="key">
          <template v-for="item in items" :key="item.label">
            <hr v-if="item.divider" class="lg-menu__divider" />
            <button
              type="button"
              role="menuitem"
              class="lg-menu__item"
              :class="{ 'is-destructive': item.role === 'destructive' }"
              :disabled="item.disabled"
              @click="choose(item)"
            >
              <component :is="item.icon" v-if="item.icon" class="lg-menu__icon" />
              <span class="lg-menu__label">{{ item.label }}</span>
            </button>
          </template>
        </div>
      </Transition>
    </div>
  </Teleport>
</template>
