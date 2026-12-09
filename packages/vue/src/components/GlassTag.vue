<script setup lang="ts">
import { computed, ref, useId } from 'vue'
import { TAG_LABELS, type TagLabels, type TagType } from '@bitoflab/liquid-glass-core'
import { useGlass } from '../composables/useGlass'
import { IconXmark } from '../icons'

/**
 * A small label in a capsule or a rounded rectangle, as a status or a
 * category. `type` or `tint` sets the colour. `plain` gives an outline.
 * `closable` adds a close button: it fires `close`, and the tag shrinks away.
 * `glass` gives a glass tag for use over pictures.
 *
 * Slots: default (the text).
 */
const props = withDefaults(
  defineProps<{
    type?: TagType
    /** The colour of the tag, in place of the type colour. Any CSS colour. */
    tint?: string
    /** The colour of the text. Any CSS colour. */
    textColor?: string
    /** An outline with tinted text, in place of a filled tag. */
    plain?: boolean
    /** A capsule shape. */
    round?: boolean
    /** A mark shape: round at the end edge only. */
    mark?: boolean
    size?: 'small' | 'medium' | 'large'
    closable?: boolean
    /** A glass tag, for use over pictures. */
    glass?: boolean
    labels?: Partial<TagLabels>
  }>(),
  { type: 'default', plain: false, round: false, mark: false, size: 'medium', closable: false, glass: false },
)
/** The tag shows. The close button sets it to false. */
const show = defineModel<boolean>('show', { default: true })
const emit = defineEmits<{
  /** The close button was pressed. The tag shrinks away. */
  close: [event: MouseEvent]
  /** The tag finished its shrink after a close. Remove its data here. */
  closed: []
}>()

const text = computed<TagLabels>(() => ({ ...TAG_LABELS, ...props.labels }))
const uid = useId()
const el = ref<HTMLElement | null>(null)
const style = computed(() => ({ '--lg-tag-tint': props.tint, '--lg-tag-text': props.textColor }))

// A tinted tag is tinted glass. The glass needs a real colour, so read the colour from the CSS.
const glassTint = computed(() => {
  void props.type
  void props.tint
  return el.value && (props.type !== 'default' || props.tint) && !props.plain ? getComputedStyle(el.value).getPropertyValue('--lg-tag-color').trim() || undefined : undefined
})
const glassEl = computed(() => (props.glass ? el.value : null))
useGlass(glassEl, () => (glassTint.value ? { material: 'tinted', tint: glassTint.value } : { material: 'regular' }))

function close(e: MouseEvent) {
  emit('close', e)
  show.value = false
}
</script>

<template>
  <Transition name="lg-tag" @after-leave="emit('closed')">
    <span
      v-if="show"
      ref="el"
      class="lg-tag"
      :class="[
        `lg-tag--${type}`,
        `lg-tag--${size}`,
        { 'is-plain': plain, 'is-round': round, 'is-mark': mark, 'is-tinted': !!tint, 'has-close': closable, 'lg-glass': glass },
      ]"
      :style="style"
    >
      <span :id="`${uid}-label`" class="lg-tag__label"><slot /></span>
      <button
        v-if="closable"
        :id="`${uid}-close`"
        type="button"
        class="lg-tag__close"
        :aria-label="text.close"
        :aria-labelledby="`${uid}-close ${uid}-label`"
        @click="close"
      >
        <IconXmark />
      </button>
    </span>
  </Transition>
</template>
