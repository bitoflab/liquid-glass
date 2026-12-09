<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import {
  FORMAT_LABELS,
  LIST_STYLES,
  PARAGRAPH_STYLES,
  TEXT_STYLES,
  TEXT_STYLE_MARKS,
  formatColor,
  nextFormat,
  revealInRow,
  sameColor,
  type FormatColor,
  type FormatCommand,
  type FormatLabels,
  type ParagraphStyle,
  type TextFormat,
} from '@bitoflab/liquid-glass-core'
import { useGlass } from '../composables/useGlass'
import { IconIndent, IconList, IconListDash, IconListNumber, IconOutdent } from '../icons'

/**
 * The text format panel of Notes and Mail: paragraph styles, Bold, Italic,
 * Underline and Strikethrough, lists, indentation and text colours.
 * `v-model` holds the formats at the caret. A press changes the model and
 * fires `command`; apply the command to your text, for example with `execFormat`.
 * A press does not take the focus from the text, so the selection stays.
 */
const props = withDefaults(
  defineProps<{
    /** The paragraph styles in the first row. An empty array hides the row. */
    styles?: ParagraphStyle[]
    /** Shows the list buttons and the indentation buttons. */
    lists?: boolean
    /** The colours of the colour row. Without colours, the row does not show. */
    colors?: FormatColor[]
    /** The colour of the chosen style and the pressed toggles. Any CSS colour. */
    tint?: string
    labels?: Partial<FormatLabels>
    disabled?: boolean
  }>(),
  { styles: () => PARAGRAPH_STYLES, lists: true, colors: () => [], tint: undefined, disabled: false },
)
/** The formats at the caret or the selection. */
const model = defineModel<TextFormat>({ default: () => ({}) })
const emit = defineEmits<{
  /** A press on the bar. Apply the command to your text. */
  command: [command: FormatCommand]
}>()

const text = computed<FormatLabels>(() => ({ ...FORMAT_LABELS, ...props.labels }))
const swatches = computed(() => props.colors.map(formatColor))
const root = ref<HTMLElement | null>(null)
useGlass(root, { material: 'regular' })
// The style row scrolls sideways: keep the chosen style in view.
const row = ref<HTMLElement | null>(null)
watch(
  [() => model.value.style, () => props.styles, row],
  () => revealInRow(row.value, row.value?.querySelector<HTMLElement>('.is-active')),
  { flush: 'post', immediate: true },
)

function run(cmd: FormatCommand) {
  if (props.disabled) return
  model.value = nextFormat(model.value, cmd)
  emit('command', cmd)
}
</script>

<template>
  <div
    ref="root"
    class="lg-glass lg-formatbar"
    :class="{ 'is-disabled': disabled }"
    role="group"
    :aria-label="text.format"
    :style="tint ? { '--lg-formatbar-tint': tint } : undefined"
    @pointerdown.prevent
    @mousedown.prevent
  >
    <div v-if="styles.length" ref="row" class="lg-formatbar__styles" role="group" :aria-label="text.paragraph">
      <button
        v-for="s in styles"
        :key="s"
        type="button"
        class="lg-formatbar__style"
        :class="[`lg-formatbar__style--${s}`, { 'is-active': (model.style ?? 'body') === s }]"
        :aria-pressed="(model.style ?? 'body') === s"
        :disabled="disabled"
        @click="run({ name: 'style', value: s })"
      >
        {{ text[s] }}
      </button>
    </div>
    <div class="lg-formatbar__row">
      <div class="lg-formatbar__group" role="group" :aria-label="text.text">
        <button
          v-for="s in TEXT_STYLES"
          :key="s"
          type="button"
          class="lg-formatbar__button"
          :class="[`lg-formatbar__button--${s}`, { 'is-active': !!model[s] }]"
          :aria-pressed="!!model[s]"
          :aria-label="text[s]"
          :disabled="disabled"
          @click="run({ name: s, value: !model[s] })"
        >
          {{ TEXT_STYLE_MARKS[s] }}
        </button>
      </div>
    </div>
    <div v-if="lists" class="lg-formatbar__row">
      <div class="lg-formatbar__group lg-formatbar__group--list" role="group" :aria-label="text.list">
        <button
          v-for="s in LIST_STYLES"
          :key="s"
          type="button"
          class="lg-formatbar__button"
          :class="{ 'is-active': model.list === s }"
          :aria-pressed="model.list === s"
          :aria-label="text[s]"
          :disabled="disabled"
          @click="run({ name: 'list', value: model.list === s ? null : s })"
        >
          <IconList v-if="s === 'bulleted'" />
          <IconListDash v-else-if="s === 'dashed'" />
          <IconListNumber v-else />
        </button>
      </div>
      <div class="lg-formatbar__group lg-formatbar__group--indent" role="group" :aria-label="text.indentation">
        <button type="button" class="lg-formatbar__button" :aria-label="text.outdent" :disabled="disabled" @click="run({ name: 'outdent' })">
          <IconOutdent />
        </button>
        <button type="button" class="lg-formatbar__button" :aria-label="text.indent" :disabled="disabled" @click="run({ name: 'indent' })">
          <IconIndent />
        </button>
      </div>
    </div>
    <div v-if="swatches.length" class="lg-formatbar__colors" role="group" :aria-label="text.color">
      <button
        v-for="c in swatches"
        :key="c.value"
        type="button"
        class="lg-formatbar__color"
        :class="{ 'is-active': sameColor(model.color, c.value) }"
        :style="{ '--lg-swatch': c.value }"
        :aria-pressed="sameColor(model.color, c.value)"
        :aria-label="c.label"
        :disabled="disabled"
        @click="run({ name: 'color', value: c.value })"
      />
    </div>
  </div>
</template>
