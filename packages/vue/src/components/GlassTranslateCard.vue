<script setup lang="ts">
import { computed, ref } from 'vue'
import { TRANSLATE_LABELS, languageName, translateLanguages, type TranslateLabels, type TranslateLanguage } from '@bitoflab/liquid-glass-core'
import { useGlass } from '../composables/useGlass'
import GlassMenu, { type MenuItem } from './GlassMenu.vue'
import { IconArrowLeftRight, IconChevronDown, IconCopy, IconSpeaker } from '../icons'

/**
 * The Translate card: a source language button and a target language button
 * with a swap button between them, the source text and the translation in
 * two sections, play and copy buttons, and "Replace with Translation".
 * Each language button opens a GlassMenu of `languages`.
 *
 * The card does not translate, speak or copy. Do these in the events.
 */
const props = withDefaults(
  defineProps<{
    /** The source text. */
    text?: string
    /** The translated text. */
    translation?: string
    /** A translation runs: the translation section shows a shimmer. */
    busy?: boolean
    /** The languages of the menus. Default: `TRANSLATE_CODES`, with names in `locale`. */
    languages?: TranslateLanguage[]
    /** The locale of the default language names. Default: the browser language. */
    locale?: string
    /** Shows the "Replace with Translation" button. */
    replaceable?: boolean
    labels?: Partial<TranslateLabels>
  }>(),
  { text: '', translation: '', busy: false, replaceable: true },
)
/** The code of the source language. */
const from = defineModel<string>('from', { default: 'en-US' })
/** The code of the target language. */
const to = defineModel<string>('to', { default: 'es' })
const emit = defineEmits<{
  /** The swap button. `from` and `to` change places before the event. */
  swap: []
  /** A play button: the language code and the text to speak. */
  speak: [lang: string, text: string]
  copy: [text: string]
  replace: [text: string]
}>()

const t = computed<TranslateLabels>(() => ({ ...TRANSLATE_LABELS, ...props.labels }))
const card = ref<HTMLElement | null>(null)
useGlass(card, { material: 'thick', blur: 10 })

const list = computed(() => props.languages ?? translateLanguages(undefined, props.locale))
const name = (code: string) => list.value.find((l) => l.code === code)?.name ?? languageName(code, props.locale)
const items = (chosen: string): MenuItem[] => list.value.map((l) => ({ label: l.name, value: l.code, checked: l.code === chosen }))
const ready = computed(() => !props.busy && props.translation.trim() !== '')

function swap() {
  const a = from.value
  from.value = to.value
  to.value = a
  emit('swap')
}
</script>

<template>
  <div ref="card" class="lg-glass lg-translate" :class="{ 'is-busy': busy }" role="group" :aria-label="t.label">
    <div class="lg-translate__langs">
      <GlassMenu :items="items(from)" :label="t.from" @select="(i) => i.value && (from = i.value)">
        <template #trigger>
          <button type="button" class="lg-translate__lang" aria-haspopup="menu" :aria-label="`${t.from}: ${name(from)}`">
            <span class="lg-translate__lang-name">{{ name(from) }}</span>
            <IconChevronDown class="lg-translate__chevron" />
          </button>
        </template>
      </GlassMenu>
      <button type="button" class="lg-translate__swap" :aria-label="t.swap" :title="t.swap" @click="swap"><IconArrowLeftRight /></button>
      <GlassMenu :items="items(to)" :label="t.to" @select="(i) => i.value && (to = i.value)">
        <template #trigger>
          <button type="button" class="lg-translate__lang" aria-haspopup="menu" :aria-label="`${t.to}: ${name(to)}`">
            <span class="lg-translate__lang-name">{{ name(to) }}</span>
            <IconChevronDown class="lg-translate__chevron" />
          </button>
        </template>
      </GlassMenu>
    </div>
    <section class="lg-translate__section" :aria-label="name(from)">
      <div class="lg-translate__head">
        <span class="lg-translate__name">{{ name(from) }}</span>
        <button type="button" class="lg-translate__icon" :aria-label="t.speak(name(from))" :title="t.speak(name(from))" :disabled="!text.trim()" @click="emit('speak', from, text)"><IconSpeaker /></button>
      </div>
      <p class="lg-translate__text" :lang="from">{{ text }}</p>
    </section>
    <section class="lg-translate__section is-target" :aria-label="name(to)">
      <div class="lg-translate__head">
        <span class="lg-translate__name">{{ name(to) }}</span>
        <button type="button" class="lg-translate__icon" :aria-label="t.speak(name(to))" :title="t.speak(name(to))" :disabled="!ready" @click="emit('speak', to, translation)"><IconSpeaker /></button>
        <button type="button" class="lg-translate__icon" :aria-label="t.copy" :title="t.copy" :disabled="!ready" @click="emit('copy', translation)"><IconCopy /></button>
      </div>
      <div class="lg-translate__result" aria-live="polite" :aria-busy="busy">
        <span v-if="busy" class="lg-translate__shimmer">
          <span class="lg-translate__status">{{ t.translating }}</span>
          <span class="lg-translate__line" aria-hidden="true" />
          <span class="lg-translate__line" aria-hidden="true" />
        </span>
        <p v-else class="lg-translate__text" :lang="to">{{ translation }}</p>
      </div>
    </section>
    <button v-if="replaceable" type="button" class="lg-translate__replace" :disabled="!ready" @click="emit('replace', translation)">{{ t.replace }}</button>
  </div>
</template>
