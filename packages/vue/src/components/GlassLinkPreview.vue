<script setup lang="ts">
import { computed } from 'vue'

/**
 * A rich link preview, as LPLinkView draws one: the page's image, its title
 * and its domain. Without an `image`, or with `size="compact"`, it is one row
 * with the icon at the trailing edge. It is a link that opens in a new tab.
 *
 * Slots: `icon` (in place of the `icon` image).
 */
const props = withDefaults(
  defineProps<{
    url: string
    title?: string
    /** Image URL of the page's preview image. */
    image?: string
    /** Image URL of the site's icon. */
    icon?: string
    /** `large` shows the image; `compact` is one row. Defaults to `large` when there is an image. */
    size?: 'large' | 'compact'
    /** Background colour. The text turns white on it. */
    tint?: string
    /** Opens the link in a new tab. */
    newTab?: boolean
  }>(),
  { newTab: true },
)
const domain = computed(() => {
  try {
    return new URL(props.url).hostname.replace(/^www\./, '')
  } catch {
    return props.url
  }
})
const large = computed(() => (props.size ?? (props.image ? 'large' : 'compact')) === 'large')
</script>

<template>
  <a
    class="lg-link"
    :class="[large ? 'lg-link--large' : 'lg-link--compact', { 'is-tinted': tint }]"
    :href="url"
    :target="newTab ? '_blank' : undefined"
    :rel="newTab ? 'noopener noreferrer' : undefined"
    :style="tint ? { '--lg-link-bg': tint } : undefined"
  >
    <span v-if="large && image" class="lg-link__image"><img :src="image" alt="" loading="lazy" /></span>
    <span class="lg-link__footer">
      <span class="lg-link__text">
        <span class="lg-link__title">{{ title ?? domain }}</span>
        <span class="lg-link__domain">{{ domain }}</span>
      </span>
      <span v-if="$slots.icon || icon" class="lg-link__icon" aria-hidden="true">
        <slot name="icon"><img :src="icon" alt="" /></slot>
      </span>
    </span>
  </a>
</template>
