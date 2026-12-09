<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { SKELETON_LABELS, attachRedact, cssLength, skeletonRowWidth, type SkeletonLabels } from '@bitoflab/liquid-glass-core'
import { IconPhoto } from '../icons'

/**
 * Placeholder bars while content loads, as SwiftUI
 * `.redacted(reason: .placeholder)`. While `loading` is true, the skeleton
 * shows an image block, an avatar, a title bar and paragraph rows. When
 * `loading` turns false, the default slot shows with a short fade.
 *
 * With `redact`, the default slot stays in place and each line of its text
 * shows as a rounded bar. Pictures and form controls show as blocks.
 */
const props = withDefaults(
  defineProps<{
    /** Shows the placeholder. False shows the content. */
    loading?: boolean
    /** The number of paragraph rows. */
    rows?: number
    /** The width of the rows: one width for all rows, or a list with one width per row. A number is in px. */
    rowWidth?: number | string | (number | string)[]
    /** Shows a title bar over the rows. */
    title?: boolean
    titleWidth?: number | string
    /** Shows an avatar before the title and the rows. */
    avatar?: boolean
    avatarShape?: 'round' | 'square'
    avatarSize?: number | string
    /** Shows an image block over the other bars. */
    image?: boolean
    /** The width and the height of the image block. Default: the full width, 16:9. */
    imageSize?: number | string
    /** A shimmer moves over the bars. It stops with reduced motion. */
    animate?: boolean
    /** Fully round bars. */
    round?: boolean
    /** Redacts the default slot in place: its lines of text show as bars. */
    redact?: boolean
    labels?: Partial<SkeletonLabels>
  }>(),
  { loading: true, rows: 0, rowWidth: '100%', title: false, titleWidth: '40%', avatar: false, avatarShape: 'round', avatarSize: 40, image: false, animate: true, round: false, redact: false },
)
defineSlots<{
  /** The content. */
  default?: () => unknown
  /** A placeholder of your own, in place of the bars. Give its parts the class `lg-skeleton__bar`. */
  template?: () => unknown
}>()

const text = computed<SkeletonLabels>(() => ({ ...SKELETON_LABELS, ...props.labels }))
const imageStyle = computed(() => (props.imageSize === undefined ? undefined : { width: cssLength(props.imageSize), height: cssLength(props.imageSize) }))

const content = ref<HTMLElement | null>(null)
const layer = ref<HTMLElement | null>(null)
let stop: (() => void) | null = null
watch(
  [content, layer],
  ([c, l]) => {
    stop?.()
    stop = c && l ? attachRedact(c, l) : null
  },
  { flush: 'post', immediate: true },
)
onBeforeUnmount(() => stop?.())
</script>

<template>
  <div class="lg-skeleton" :class="{ 'is-loading': loading, 'is-animated': animate, 'is-round': round, 'lg-skeleton--redact': redact }" :aria-busy="loading">
    <template v-if="redact">
      <div ref="content" class="lg-skeleton__content" :aria-hidden="loading || undefined" :inert="loading"><slot /></div>
      <div v-if="loading" ref="layer" class="lg-skeleton__redaction" aria-hidden="true" />
    </template>
    <div v-else-if="loading" class="lg-skeleton__placeholder" aria-hidden="true">
      <slot name="template">
        <span v-if="image" class="lg-skeleton__bar lg-skeleton__image" :class="{ 'is-sized': imageSize !== undefined }" :style="imageStyle"><IconPhoto /></span>
        <div v-if="avatar || title || rows" class="lg-skeleton__body">
          <span
            v-if="avatar"
            class="lg-skeleton__bar lg-skeleton__avatar"
            :class="`is-${avatarShape}`"
            :style="{ width: cssLength(avatarSize), height: cssLength(avatarSize) }"
          />
          <div v-if="title || rows" class="lg-skeleton__lines">
            <span v-if="title" class="lg-skeleton__bar lg-skeleton__title" :style="{ width: cssLength(titleWidth) }" />
            <span v-for="i in rows" :key="i" class="lg-skeleton__bar lg-skeleton__row" :style="{ width: skeletonRowWidth(rowWidth, i - 1, rows) }" />
          </div>
        </div>
      </slot>
    </div>
    <div v-else class="lg-skeleton__content"><slot /></div>
    <span v-if="loading" class="lg-skeleton__status">{{ text.loading }}</span>
  </div>
</template>
