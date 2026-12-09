<script setup lang="ts">
import { computed, ref } from 'vue'
import type { FormRule, Placement } from '@bitoflab/liquid-glass-core'
import { useFormField } from '../composables/form'
import GlassButton from './GlassButton.vue'
import GlassMenu, { type MenuItem } from './GlassMenu.vue'
import { IconChevronUpDown } from '../icons'

/**
 * A button that shows the chosen value and opens a menu of the others, as the
 * iOS menu Picker. For a wheel, use GlassPicker.
 */
export type SelectOption = string | number | { label: string; value: string | number; disabled?: boolean }

const props = withDefaults(
  defineProps<{
    options: SelectOption[]
    /** Shown while nothing is chosen. */
    placeholder?: string
    size?: 'sm' | 'md' | 'lg'
    placement?: Placement
    /** Accessible name of the menu. */
    label?: string
    disabled?: boolean
    /** The key of the value in a GlassForm. */
    name?: string
    /** The rules that a GlassForm checks. */
    rules?: FormRule[]
  }>(),
  { placeholder: 'Select', size: 'md', placement: 'auto', disabled: false },
)
const model = defineModel<string | number>()
const isOpen = defineModel<boolean>('open', { default: false })
const open = computed({
  get: () => isOpen.value && !props.disabled,
  set: (v: boolean) => (isOpen.value = v && !props.disabled),
})

const btn = ref<{ $el: HTMLElement } | null>(null)
const field = useFormField({
  name: () => props.name,
  rules: () => props.rules,
  value: () => model.value,
  el: () => btn.value?.$el,
  focus: () => btn.value?.$el.focus({ preventScroll: true }),
})
// The focus goes into the open menu: that is not a blur of the field.
function blur() {
  if (!open.value) field.blur()
}

const list = computed(() => props.options.map((o) => (typeof o === 'object' ? o : { label: String(o), value: o, disabled: false })))
const current = computed(() => list.value.find((o) => o.value === model.value))
// The item value is the option index: option values may be numbers.
const items = computed<MenuItem[]>(() => list.value.map((o, i) => ({ label: o.label, value: String(i), disabled: o.disabled, checked: o.value === model.value })))

function pick(item: MenuItem) {
  const o = list.value[Number(item.value)]
  if (o) model.value = o.value
}
</script>

<template>
  <GlassMenu v-model:open="open" :items="items" :placement="placement" :label="label" @select="pick">
    <template #trigger>
      <GlassButton
        ref="btn"
        v-bind="field.aria.value"
        class="lg-select" :class="{ 'is-empty': !current }" :size="size" :disabled="disabled" aria-haspopup="menu" :aria-expanded="open" @blur="blur">
        <span class="lg-select__value">{{ current?.label ?? placeholder }}</span>
        <IconChevronUpDown class="lg-select__chevron" />
      </GlassButton>
    </template>
  </GlassMenu>
</template>
