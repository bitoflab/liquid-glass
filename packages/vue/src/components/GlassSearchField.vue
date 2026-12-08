<script setup lang="ts">
import { ref } from 'vue'
import { useGlass } from '../composables/useGlass'
import { IconClear, IconSearch } from '../icons'

withDefaults(defineProps<{ placeholder?: string; label?: string; disabled?: boolean }>(), { placeholder: 'Search', disabled: false })
const model = defineModel<string>({ default: '' })
const emit = defineEmits<{ submit: [value: string] }>()

const el = ref<HTMLElement | null>(null)
const input = ref<HTMLInputElement | null>(null)
useGlass(el, { material: 'regular' })
const focused = ref(false)

function clear() {
  model.value = ''
  input.value?.focus()
}
defineExpose({ focus: () => input.value?.focus() })
</script>

<template>
  <form ref="el" class="lg-glass lg-search" :class="{ 'is-focused': focused }" role="search" @submit.prevent="emit('submit', model)">
    <IconSearch class="lg-search__icon" />
    <input
      ref="input"
      v-model="model"
      class="lg-search__input"
      type="search"
      enterkeyhint="search"
      :placeholder="placeholder"
      :aria-label="label ?? placeholder"
      :disabled="disabled"
      @focus="focused = true"
      @blur="focused = false"
    />
    <button v-if="model && !disabled" type="button" class="lg-search__clear" aria-label="Clear" @click="clear"><IconClear /></button>
  </form>
</template>
