<script setup lang="ts">
import { computed, nextTick, ref, shallowReactive, shallowRef, toRaw, useId, watch, type SetupContext } from 'vue'
import {
  CASCADER_LABELS,
  cascaderFields,
  cascaderPath,
  revealInRow,
  rovingKey,
  slideLevel,
  type CascaderFieldNames,
  type CascaderLabels,
  type CascaderOption,
  type CascaderValue,
} from '@bitoflab/liquid-glass-core'
import GlassButton from './GlassButton.vue'
import GlassProgress from './GlassProgress.vue'
import GlassSheet from './GlassSheet.vue'
import { IconCheck, IconChevronLeft, IconChevronRight, IconXmark } from '../icons'

// Attributes such as `class` go to the cascader, also in a sheet.
defineOptions({ inheritAttrs: false })

/** The data of the `change` and `finish` events. */
export interface CascaderChange {
  value: CascaderValue
  /** The chosen options, from the first level to the new one. */
  selectedOptions: CascaderOption[]
  /** The level of the new choice, from 0. */
  tabIndex: number
}

/**
 * A choice through levels, such as a state, then a city, then a district.
 * Each level is a list that pushes to the next level, as a navigation stack.
 * A row of the chosen path goes back to a level. The chosen option has a
 * check mark. With `v-model:open`, the cascader shows in a sheet.
 *
 * Keys: the arrow keys move in the list, Enter chooses, and Backspace or
 * Escape goes back a level.
 */
const props = withDefaults(
  defineProps<{
    options: CascaderOption[]
    /** The keys of the text, the value and the children in the options. */
    fieldNames?: CascaderFieldNames
    /** The title over the levels. Defaults to `labels.title`. */
    title?: string
    /**
     * Gives the children of an option that has no `children` and no `leaf`.
     * A spinner shows on the row while it loads. An empty list makes the option the last level.
     */
    load?: (option: CascaderOption) => CascaderOption[] | void | Promise<CascaderOption[] | void>
    /** Shows a close button that fires `close`. */
    closeable?: boolean
    /** In a sheet, the last choice closes the sheet. */
    closeOnFinish?: boolean
    /** The colour of the check mark and the current level. Any CSS colour. */
    tint?: string
    labels?: Partial<CascaderLabels>
  }>(),
  { closeable: true, closeOnFinish: true },
)
/** The value of the last level, after `finish`. */
const model = defineModel<CascaderValue>()
/** With `v-model:open`, the cascader shows in a sheet. */
const open = defineModel<boolean | undefined>('open', { default: undefined })
const emit = defineEmits<{
  /** An option was chosen, on any level. */
  change: [e: CascaderChange]
  /** An option without children was chosen. */
  finish: [e: Omit<CascaderChange, 'tabIndex'>]
  /** The close button was pressed. */
  close: []
}>()

const id = useId()
const text = computed<CascaderLabels>(() => ({ ...CASCADER_LABELS, ...props.labels }))
const keys = computed(() => cascaderFields(props.fieldNames))
const inSheet = computed(() => open.value !== undefined)

// The children that `load` gave, by option.
const loaded = shallowReactive(new Map<CascaderOption, CascaderOption[]>())
const loading = shallowRef<CascaderOption | null>(null)
const kids = (o: CascaderOption) => (o[keys.value.children] as CascaderOption[] | undefined) ?? loaded.get(toRaw(o))
const lazy = (o: CascaderOption) => !!props.load && !o.leaf && kids(o) === undefined
const deeper = (o: CascaderOption) => !!kids(o)?.length || lazy(o)
const label = (o: CascaderOption) => String(o[keys.value.text] ?? '')
const valueOf = (o: CascaderOption) => o[keys.value.value] as CascaderValue

/** The chosen options, one per level. */
const path = shallowRef<CascaderOption[]>([])
/** The level in view. */
const level = ref(0)
const tabs = computed(() => {
  const last = path.value[path.value.length - 1]
  const out = path.value.map((o) => ({ text: label(o), placeholder: false }))
  if (!last || deeper(last)) out.push({ text: text.value.placeholder, placeholder: true })
  return out
})
const list = computed(() => (level.value === 0 ? props.options : (kids(path.value[level.value - 1]) ?? [])))
const chosen = computed(() => path.value[level.value])
// One option takes the Tab key: the chosen one, else the first one that is on.
const tabStop = computed(() => {
  const i = list.value.findIndex((o) => o === chosen.value)
  return i >= 0 && !list.value[i].disabled ? i : list.value.findIndex((o) => !o.disabled)
})

const panel = ref<HTMLElement | null>(null)
const tabRow = ref<HTMLElement | null>(null)
const optionEls = () => [...(panel.value?.querySelectorAll<HTMLElement>('[role="option"]') ?? [])]

/** Shows the path to `value`, at its last level. */
function sync() {
  const p = cascaderPath(props.options, model.value, keys.value.value, kids)
  path.value = p
  level.value = Math.max(0, p.length - 1)
}
watch(model, (v) => {
  const last = path.value[path.value.length - 1]
  if (!last || valueOf(last) !== v) sync()
})
watch(() => props.options, sync)
sync()
// A sheet that opens again shows the value, not an unfinished choice.
watch(open, (v) => v && sync())

// The current level stays in view in the row of levels.
const reveal = () => revealInRow(tabRow.value, tabRow.value?.querySelector<HTMLElement>('[aria-selected="true"]'))
// In a sheet, the row mounts after the cascader: watch the element too.
watch([level, path, tabRow], reveal, { flush: 'post' })

function go(n: number) {
  if (n === level.value || n < 0 || n >= tabs.value.length) return
  const inside = !!panel.value?.contains(document.activeElement)
  const dir = n > level.value ? 1 : -1
  level.value = n
  nextTick(() => {
    slideLevel(panel.value?.firstElementChild, dir)
    if (inside) optionEls()[Math.max(0, tabStop.value)]?.focus({ preventScroll: true })
  })
}

async function choose(o: CascaderOption) {
  if (o.disabled || loading.value) return
  const at = level.value
  const next = [...path.value.slice(0, at), o]
  path.value = next
  emit('change', { value: valueOf(o), selectedOptions: next, tabIndex: at })
  if (lazy(o)) {
    loading.value = o
    let sub: CascaderOption[] | void
    try {
      sub = await props.load!(o)
    } catch {
      // A failed load leaves the option as it was: a press tries again.
      loading.value = null
      return
    }
    loading.value = null
    loaded.set(toRaw(o), sub ?? [])
    // The person chose something else while it loaded.
    if (path.value[path.value.length - 1] !== o) return
  }
  if (kids(o)?.length) return go(at + 1)
  model.value = valueOf(o)
  emit('finish', { value: valueOf(o), selectedOptions: next })
  if (inSheet.value && props.closeOnFinish) open.value = false
}

// Inline, the cascader has no wrapper: this renders only its slot. One element
// (not a fragment), so that scoped styles of the parent reach the cascader.
const Inline = (_: unknown, { slots }: SetupContext) => slots.default?.()[0]

function close() {
  emit('close')
  if (inSheet.value) open.value = false
}

function listKey(e: KeyboardEvent) {
  if (e.key === 'Backspace' || e.key === 'Escape') {
    if (level.value === 0) return
    e.preventDefault()
    // Escape goes back a level before it closes the sheet.
    e.stopPropagation()
    go(level.value - 1)
    return
  }
  const from = optionEls().indexOf(document.activeElement as HTMLElement)
  const i = rovingKey(list.value.length, from, e.key, { axis: 'y', wrap: false, skip: (n) => !!list.value[n]?.disabled })
  if (i < 0) return
  e.preventDefault()
  optionEls()[i]?.focus()
}
function tabKey(e: KeyboardEvent) {
  const rtl = !!tabRow.value && getComputedStyle(tabRow.value).direction === 'rtl'
  const i = rovingKey(tabs.value.length, level.value, e.key, { axis: 'x', wrap: false, rtl })
  if (i < 0) return
  e.preventDefault()
  go(i)
  nextTick(() => tabRow.value?.querySelectorAll<HTMLElement>('[role="tab"]')[i]?.focus())
}
</script>

<template>
  <component :is="inSheet ? GlassSheet : Inline" v-bind="inSheet ? { open, label: title ?? text.title, 'onUpdate:open': (v: boolean) => (open = v) } : {}">
    <div v-bind="$attrs" class="lg-cascader" :class="{ 'lg-cascader--sheet': inSheet }" :style="tint ? { '--lg-tint': tint } : undefined">
      <div class="lg-cascader__bar">
        <span class="lg-cascader__side">
          <GlassButton v-if="level > 0" shape="circle" size="sm" :label="text.back" @click="go(level - 1)"><IconChevronLeft /></GlassButton>
        </span>
        <h2 class="lg-cascader__title">{{ title ?? text.title }}</h2>
        <span class="lg-cascader__side">
          <GlassButton v-if="closeable" shape="circle" size="sm" :label="text.close" @click="close"><IconXmark /></GlassButton>
        </span>
      </div>
      <div ref="tabRow" class="lg-cascader__tabs" role="tablist" :aria-label="text.levels" @keydown="tabKey">
        <template v-for="(t, i) in tabs" :key="i">
          <IconChevronRight v-if="i > 0" class="lg-cascader__sep" />
          <button
            :id="`${id}-tab-${i}`"
            type="button"
            role="tab"
            class="lg-cascader__tab"
            :class="{ 'is-placeholder': t.placeholder, 'is-current': i === level }"
            :aria-selected="i === level"
            :aria-controls="`${id}-panel`"
            :tabindex="i === level ? 0 : -1"
            @click="go(i)"
          >
            {{ t.text }}
          </button>
        </template>
      </div>
      <div :id="`${id}-panel`" ref="panel" class="lg-cascader__panel" role="tabpanel" :aria-labelledby="`${id}-tab-${level}`">
        <div class="lg-list-section__card lg-cascader__list" role="listbox" :aria-label="tabs[level]?.text" @keydown="listKey">
          <div
            v-for="(o, i) in list"
            :key="String(valueOf(o))"
            class="lg-listrow is-clickable"
            :class="{ 'is-disabled': o.disabled, 'is-checked': o === chosen, 'has-trailing': deeper(o) }"
            role="presentation"
          >
            <button
              type="button"
              role="option"
              class="lg-listrow__main lg-cascader__option"
              :aria-selected="o === chosen"
              :aria-busy="o === loading || undefined"
              :disabled="o.disabled"
              :tabindex="i === tabStop ? 0 : -1"
              :data-autofocus="(inSheet && i === tabStop) || undefined"
              @click="choose(o)"
            >
              <span class="lg-listrow__text"><span class="lg-listrow__label">{{ label(o) }}</span></span>
              <GlassProgress v-if="o === loading" :label="text.loading" />
              <IconCheck v-else-if="o === chosen" class="lg-cascader__check" />
              <IconChevronRight v-if="deeper(o)" class="lg-listrow__chevron" />
            </button>
          </div>
        </div>
      </div>
    </div>
  </component>
</template>
