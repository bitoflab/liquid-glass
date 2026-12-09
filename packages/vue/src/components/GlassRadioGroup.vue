<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, useId, watch, type Component } from 'vue'
import { attachGlass, rovingKey, wake, type FormRule, type GlassHandle } from '@bitoflab/liquid-glass-core'
import { useFormField } from '../composables/form'
import { IconCheck } from '../icons'

/** One choice of a GlassRadioGroup. A string or a number is its own label. */
export type RadioOption =
  | string
  | number
  | {
      label: string
      value: string | number
      /** A second line under the label. */
      description?: string
      icon?: Component
      disabled?: boolean
    }

/**
 * A single choice in a form, as a SwiftUI Picker with the `.inline` style in
 * a Form: a card of rows, with a check mark on the chosen row. Put it in a
 * GlassList, as a section. `variant="compact"` shows round radio buttons in
 * a column or a row, for layouts that are not lists.
 *
 * The arrow keys move the choice.
 */
const props = withDefaults(
  defineProps<{
    options: RadioOption[]
    /** `list`: rows in a list section. `compact`: round radio buttons. */
    variant?: 'list' | 'compact'
    /** The direction of the compact radio buttons. */
    orientation?: 'vertical' | 'horizontal'
    /** The accessible name. The list variant also shows it as the section header. */
    label?: string
    /** Text under the list card. */
    footer?: string
    /** The colour of the check mark and of the chosen radio button. Any CSS colour. */
    tint?: string
    disabled?: boolean
    /** The key of the value in a GlassForm. */
    name?: string
    /** The rules that a GlassForm checks. The list variant shows the message under its card. */
    rules?: FormRule[]
  }>(),
  { variant: 'list', orientation: 'vertical', disabled: false },
)
const model = defineModel<string | number>()

const id = useId()
const items = computed(() => props.options.map((o) => (typeof o === 'object' ? o : { label: String(o), value: o })))
const index = computed(() => items.value.findIndex((o) => o.value === model.value))
const off = (i: number) => props.disabled || !!items.value[i]?.disabled
// One radio takes the Tab key: the chosen one, else the first one that is on.
const tabStop = computed(() => (index.value >= 0 && !off(index.value) ? index.value : items.value.findIndex((_, i) => !off(i))))
const root = ref<HTMLElement | null>(null)
const radios = () => [...(root.value?.querySelectorAll<HTMLElement>('[role="radio"]') ?? [])]
const field = useFormField({
  name: () => props.name,
  rules: () => props.rules,
  value: () => model.value,
  el: () => root.value,
  focus: () => radios()[tabStop.value]?.focus({ preventScroll: true }),
})
// The list variant shows the message under its card. In a GlassFormField, the row shows it.
const message = computed(() => (field.inRow ? '' : field.error.value || field.help.value))
// The group loses the focus when it leaves all radios.
function focusout(e: FocusEvent) {
  if (!root.value?.contains(e.relatedTarget as Node | null)) field.blur()
}

function choose(i: number) {
  if (off(i)) return
  model.value = items.value[i].value
}
function key(e: KeyboardEvent) {
  const from = radios().indexOf(document.activeElement as HTMLElement)
  const rtl = !!root.value && getComputedStyle(root.value).direction === 'rtl'
  const i = rovingKey(items.value.length, from < 0 ? index.value : from, e.key, { axis: 'both', rtl, skip: off })
  if (i < 0) return
  e.preventDefault()
  choose(i)
  nextTick(() => radios()[i]?.focus())
}

// The compact dots: clear glass, or glass filled with the tint when chosen.
const dots = ref<HTMLElement[]>([])
let handles: GlassHandle[] = []
watch(
  () => [...dots.value],
  (els) => {
    handles.forEach((h) => h.destroy())
    handles = els.map((el) =>
      attachGlass(el, () => (el.parentElement?.getAttribute('aria-checked') === 'true' ? { material: 'tinted', tint: props.tint ?? '#0a84ff' } : { material: 'regular' })),
    )
  },
  { flush: 'post', immediate: true },
)
watch([model, () => props.tint], () => wake(400))
onBeforeUnmount(() => handles.forEach((h) => h.destroy()))
</script>

<template>
  <section
    v-if="variant === 'list'"
    ref="root"
    class="lg-list-section lg-radiogroup"
    :class="{ 'is-disabled': disabled }"
    :style="tint ? { '--lg-tint': tint } : undefined"
  >
    <div v-if="label" :id="id" class="lg-list-section__header">{{ label }}</div>
    <div class="lg-list-section__card" role="radiogroup"
      :aria-labelledby="label ? id : undefined"
      :aria-disabled="disabled || undefined"
      v-bind="field.aria.value"
      @keydown="key"
      @focusout="focusout"
    >
      <div
        v-for="(o, i) in items"
        :key="o.value"
        class="lg-listrow is-clickable"
        :class="{ 'has-icon': 'icon' in o && o.icon, 'is-disabled': off(i), 'is-checked': i === index }"
      >
        <button
          type="button"
          role="radio"
          class="lg-listrow__main lg-radiogroup__option"
          :aria-checked="i === index"
          :tabindex="i === tabStop ? 0 : -1"
          :disabled="off(i)"
          @click="choose(i)"
        >
          <span v-if="'icon' in o && o.icon" class="lg-listrow__icon" aria-hidden="true"><component :is="o.icon" /></span>
          <span class="lg-listrow__text">
            <span class="lg-listrow__label">{{ o.label }}</span>
            <span v-if="'description' in o && o.description" class="lg-listrow__subtitle">{{ o.description }}</span>
          </span>
          <IconCheck v-if="i === index" class="lg-radiogroup__check" />
        </button>
      </div>
    </div>
    <div v-if="message" :id="field.messageId" class="lg-list-section__footer lg-radiogroup__message" :class="{ 'is-error': !!field.error.value }" :role="field.error.value ? 'alert' : undefined">{{ message }}</div>
    <div v-if="footer" class="lg-list-section__footer">{{ footer }}</div>
  </section>
  <div
    v-else
    ref="root"
    class="lg-radiogroup lg-radiogroup--compact"
    :class="[`is-${orientation}`, { 'is-disabled': disabled }]"
    :style="tint ? { '--lg-tint': tint } : undefined"
    role="radiogroup"
    :aria-label="label"
    :aria-disabled="disabled || undefined"
    v-bind="field.aria.value"
    @keydown="key"
    @focusout="focusout"
  >
    <button
      v-for="(o, i) in items"
      :key="o.value"
      type="button"
      role="radio"
      class="lg-radio"
      :class="{ 'is-on': i === index }"
      :aria-checked="i === index"
      :tabindex="i === tabStop ? 0 : -1"
      :disabled="off(i)"
      @click="choose(i)"
    >
      <span ref="dots" class="lg-glass lg-radio__dot"><span class="lg-radio__inner" /></span>
      <component :is="o.icon" v-if="'icon' in o && o.icon" class="lg-radio__icon" />
      <span class="lg-radio__text">
        <span class="lg-radio__label">{{ o.label }}</span>
        <span v-if="'description' in o && o.description" class="lg-radio__description">{{ o.description }}</span>
      </span>
    </button>
  </div>
</template>
