<script setup lang="ts">
import { computed, onBeforeUnmount, ref } from 'vue'
import { REACTION_LABELS, focusBack, reactionItems, type Placement, type ReactionItem, type ReactionLabels } from '@bitoflab/liquid-glass-core'
import { useSurface } from '../composables/context'
import { useAnchored } from '../composables/useAnchored'
import ReactionBar from './ReactionBar.vue'

/**
 * The Tapback bar of Messages: a glass row of emoji reactions that opens over
 * its trigger. A press on a reaction chooses it; a press on the chosen one
 * takes it away. The bar then closes. Arrow Left / Right move along the bar.
 *
 * Open it from the `trigger` slot, or give `anchor` an element and set
 * `v-model:open`. To show the reactions with a context menu on a long press,
 * use the `reactions` prop of GlassContextMenu.
 *
 * Slots: `trigger` ({ open, toggle }).
 */
const props = withDefaults(
  defineProps<{
    /** The reactions: emoji, or `{ value, label }`. Default: the six Tapback reactions. */
    items?: (string | ReactionItem)[]
    /** Shows a button for more emoji at the end. It fires `more`. */
    more?: boolean
    labels?: Partial<ReactionLabels>
    placement?: Placement
    /** An element to open at, in place of the `trigger` slot. */
    anchor?: HTMLElement | null
  }>(),
  { more: true, placement: 'top', anchor: null },
)
/** The chosen reaction, or null. */
const model = defineModel<string | null>({ default: null })
const open = defineModel<boolean>('open', { default: false })
const emit = defineEmits<{
  /** A reaction was chosen (its value), or taken away (null). */
  select: [value: string | null]
  /** The more button was pressed. */
  more: []
}>()

const list = computed(() => reactionItems(props.items))
const text = computed<ReactionLabels>(() => ({ ...REACTION_LABELS, ...props.labels }))
const { overlay, inSurface } = useSurface()
const trigger = ref<HTMLElement | null>(null)
const panel = ref<HTMLElement | null>(null)
const bar = ref<InstanceType<typeof ReactionBar> | null>(null)
const target = computed(() => props.anchor ?? trigger.value)
const { style } = useAnchored(open, target, panel, overlay, () => props.placement, 10)

let closeTimer = 0
function choose(value: string) {
  const next = model.value === value ? null : value
  model.value = next
  emit('select', next)
  // The chosen emoji pops, then the bar closes.
  clearTimeout(closeTimer)
  closeTimer = window.setTimeout(() => {
    open.value = false
    focusBack(target.value)
  }, 250)
}
function askMore() {
  emit('more')
  open.value = false
}
onBeforeUnmount(() => clearTimeout(closeTimer))
const toggle = () => (open.value = !open.value)
</script>

<template>
  <span v-if="!anchor || $slots.trigger" ref="trigger" class="lg-anchor" @click="toggle">
    <slot name="trigger" :open="open" :toggle="toggle" />
  </span>
  <Teleport :to="overlay" defer>
    <div class="lg-layer lg-layer--passive" :class="{ 'lg-layer--fixed': !inSurface }">
      <Transition name="lg-grow" @after-enter="bar?.focus()">
        <div v-if="open" ref="panel" class="lg-reactpop" :style="style">
          <ReactionBar ref="bar" :items="list" :selected="model" :labels="text" :more="more" @select="choose" @more="askMore" />
        </div>
      </Transition>
    </div>
  </Teleport>
</template>
