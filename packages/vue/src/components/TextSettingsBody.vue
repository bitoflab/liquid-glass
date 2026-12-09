<script setup lang="ts">
import { computed, nextTick, ref, useId } from 'vue'
import { rovingKey, stepTextSize, type TextFont, type TextSettings, type TextSettingsLabels, type TextTheme } from '@bitoflab/liquid-glass-core'
import GlassRadioGroup from './GlassRadioGroup.vue'
import GlassToggle from './GlassToggle.vue'

/** The content of GlassTextSettings: the same in the inline panel and in the popover. */
const props = defineProps<{
  value: TextSettings
  themes: TextTheme[]
  fonts: TextFont[]
  sizes: number[]
  text: TextSettingsLabels
  dark: boolean
  tint?: string
}>()
const emit = defineEmits<{ change: [patch: Partial<TextSettings>] }>()

const id = useId()
const smaller = computed(() => stepTextSize(props.value.size, -1, props.sizes))
const larger = computed(() => stepTextSize(props.value.size, 1, props.sizes))
const fontOptions = computed(() => props.fonts.map((f) => ({ label: f.label, value: f.value })))

// ————— Themes: one radio group, the arrow keys move the choice —————
const row = ref<HTMLElement | null>(null)
const themeIndex = computed(() => props.themes.findIndex((t) => t.value === props.value.theme))
const swatches = () => [...(row.value?.querySelectorAll<HTMLElement>('[role="radio"]') ?? [])]
function themeKey(e: KeyboardEvent) {
  const from = swatches().indexOf(document.activeElement as HTMLElement)
  const rtl = !!row.value && getComputedStyle(row.value).direction === 'rtl'
  const i = rovingKey(props.themes.length, from < 0 ? themeIndex.value : from, e.key, { axis: 'both', rtl })
  if (i < 0) return
  e.preventDefault()
  emit('change', { theme: props.themes[i].value })
  nextTick(() => swatches()[i]?.focus())
}
function swatch(t: TextTheme) {
  const c = props.dark ? t.dark : t.light
  return { '--lg-swatch-bg': c.background, '--lg-swatch-fg': c.color, fontWeight: t.weight ?? 400 }
}
</script>

<template>
  <div class="lg-textsettings__size">
    <button type="button" class="lg-textsettings__step" :aria-label="text.smaller" :disabled="smaller === value.size" @click="emit('change', { size: smaller })">
      <span class="lg-textsettings__glyph is-small" aria-hidden="true">A</span>
    </button>
    <span class="lg-textsettings__percent" aria-live="polite">{{ text.size(value.size) }}</span>
    <button type="button" class="lg-textsettings__step" :aria-label="text.larger" :disabled="larger === value.size" @click="emit('change', { size: larger })">
      <span class="lg-textsettings__glyph is-large" aria-hidden="true">A</span>
    </button>
  </div>
  <div :id="`${id}-themes`" class="lg-textsettings__label">{{ text.themes }}</div>
  <div ref="row" class="lg-textsettings__themes" role="radiogroup" :aria-labelledby="`${id}-themes`" @keydown="themeKey">
    <button
      v-for="(t, i) in themes"
      :key="t.value"
      type="button"
      role="radio"
      class="lg-textsettings__theme"
      :class="{ 'is-on': i === themeIndex }"
      :aria-checked="i === themeIndex"
      :tabindex="i === themeIndex || (themeIndex < 0 && i === 0) ? 0 : -1"
      @click="emit('change', { theme: t.value })"
    >
      <span class="lg-textsettings__swatch" :style="swatch(t)" aria-hidden="true">Aa</span>
      <span class="lg-textsettings__name">{{ t.label }}</span>
    </button>
  </div>
  <GlassRadioGroup
    v-if="fonts.length"
    class="lg-textsettings__fonts"
    :label="text.font"
    :options="fontOptions"
    :tint="tint"
    :model-value="value.font"
    @update:model-value="emit('change', { font: String($event) })"
  />
  <div class="lg-textsettings__toggles">
    <div class="lg-textsettings__row">
      <span aria-hidden="true">{{ text.bold }}</span>
      <GlassToggle :label="text.bold" :model-value="value.bold" @update:model-value="emit('change', { bold: $event })" />
    </div>
    <div class="lg-textsettings__row">
      <span aria-hidden="true">{{ text.justify }}</span>
      <GlassToggle :label="text.justify" :model-value="value.justify" @update:model-value="emit('change', { justify: $event })" />
    </div>
  </div>
</template>
