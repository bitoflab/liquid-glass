<script setup lang="ts">
import type { Component } from 'vue'
import GlassSheet from './GlassSheet.vue'

export interface ShareTarget {
  label: string
  value?: string
  /** An image URL, or an icon component. */
  icon?: string | Component
}

/**
 * The share sheet: a glass sheet with the item at the top, a row of apps and
 * a row of actions (Copy, Add to Reading List…). A press on a target fires
 * `select` and closes the sheet. With `dismissible` (the default), a drag
 * down, a press on the dimmed page or Escape closes it.
 *
 * Slots: `preview` (in place of the `image`).
 */
withDefaults(
  defineProps<{
    title?: string
    /** A second line, such as the link's domain. */
    subtitle?: string
    /** Image URL of the item's thumbnail. */
    image?: string
    apps?: ShareTarget[]
    actions?: ShareTarget[]
    /** The heights the sheet can rest at. */
    detents?: ('medium' | 'large')[]
    dismissible?: boolean
    label?: string
  }>(),
  { apps: () => [], actions: () => [], detents: () => ['medium', 'large'], dismissible: true },
)
const open = defineModel<boolean>('open', { default: false })
/** The height the sheet rests at. */
const detent = defineModel<'medium' | 'large'>('detent', { default: 'medium' })
const emit = defineEmits<{ select: [target: ShareTarget] }>()

function choose(t: ShareTarget) {
  emit('select', t)
  open.value = false
}
</script>

<template>
  <GlassSheet v-model:open="open" v-model:detent="detent" :detents="detents" :dismissible="dismissible" :label="label ?? title ?? 'Share'">
    <template v-if="title || subtitle || image || $slots.preview" #header>
      <div class="lg-share__head">
        <span v-if="image || $slots.preview" class="lg-share__thumb">
          <slot name="preview"><img :src="image" alt="" /></slot>
        </span>
        <span class="lg-share__meta">
          <span v-if="title" class="lg-share__title">{{ title }}</span>
          <span v-if="subtitle" class="lg-share__subtitle">{{ subtitle }}</span>
        </span>
      </div>
    </template>
    <div v-if="apps.length" class="lg-share__row" role="list" aria-label="Apps">
      <button v-for="(t, i) in apps" :key="i" type="button" role="listitem" class="lg-share__target" @click="choose(t)">
        <span class="lg-share__app">
          <img v-if="typeof t.icon === 'string'" :src="t.icon" alt="" />
          <component :is="t.icon" v-else-if="t.icon" />
          <span v-else class="lg-share__letter" aria-hidden="true">{{ t.label.charAt(0) }}</span>
        </span>
        <span class="lg-share__label">{{ t.label }}</span>
      </button>
    </div>
    <div v-if="actions.length" class="lg-share__row" role="list" aria-label="Actions">
      <button v-for="(t, i) in actions" :key="i" type="button" role="listitem" class="lg-share__target" @click="choose(t)">
        <span class="lg-share__action">
          <img v-if="typeof t.icon === 'string'" :src="t.icon" alt="" />
          <component :is="t.icon" v-else-if="t.icon" />
          <span v-else class="lg-share__letter" aria-hidden="true">{{ t.label.charAt(0) }}</span>
        </span>
        <span class="lg-share__label">{{ t.label }}</span>
      </button>
    </div>
    <slot />
  </GlassSheet>
</template>
