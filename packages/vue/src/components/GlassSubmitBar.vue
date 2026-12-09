<script setup lang="ts">
/**
 * The checkout bar at the bottom of a cart: a glass capsule with an optional
 * select-all checkbox, the total price and a prominent submit button. A tip
 * line can show over the bar.
 *
 * Slots: default (content at the leading edge, after the checkbox), `top`
 * (content over the bar), `tip` (in place of `tip`), `button` (in place of
 * the button).
 */
import { computed, ref, watch, type Component } from 'vue'
import { BAR_BUTTON_TINTS, SUBMIT_BAR_LABELS, formatPrice, type BarButtonType, type GlassOptions, type SubmitBarLabels } from '@bitoflab/liquid-glass-core'
import { useGlass } from '../composables/useGlass'
import { usePress } from '../composables/usePress'
import { IconXmark } from '../icons'
import GlassCheckbox from './GlassCheckbox.vue'
import GlassNumberText from './GlassNumberText.vue'
import GlassProgress from './GlassProgress.vue'
import ItemIcon from './ItemIcon.vue'

const props = withDefaults(
  defineProps<{
    /** The total in the smallest unit of the currency, such as cents. Without it, the bar shows no total. */
    price?: number
    /** An ISO 4217 code, such as `USD` or `CNY`, or a symbol, such as `¥`. */
    currency?: string
    /** The number of digits after the decimal sign. Defaults to the digits of the currency. */
    decimalLength?: number
    /** The locale of the price, such as `de-DE`. Defaults to the browser locale. */
    locale?: string
    /** The text before the price. Defaults to `labels.total`. */
    label?: string
    /** The changed digits of the price roll to the new value, as GlassNumberText. */
    rolling?: boolean
    /** A text after the price, such as "Tax included". */
    suffixLabel?: string
    /** `right`: the total is next to the button. `left`: the total is at the leading edge. */
    textAlign?: 'left' | 'right'
    /** The text of the button. Defaults to `labels.submit`. */
    buttonText?: string
    /** The colour type of the button. */
    buttonType?: BarButtonType
    /** The colour of the button. Any CSS colour. It replaces the colour of `buttonType`. */
    tint?: string
    /** A text in a line over the bar. */
    tip?: string
    /** An icon before the tip: an icon component, the name of a built-in icon, or the URL of a picture. */
    tipIcon?: Component | string
    /** The tip has a close button. */
    tipClosable?: boolean
    /** Shows a spinner in the button, and ignores clicks. */
    loading?: boolean
    disabled?: boolean
    /** Shows a dash in the checkbox: some, not all, items are selected. */
    indeterminate?: boolean
    /** Adds the bottom safe area under the bar, for the home indicator. */
    safeAreaInsetBottom?: boolean
    labels?: Partial<SubmitBarLabels>
  }>(),
  {
    price: undefined,
    currency: 'USD',
    rolling: false,
    textAlign: 'right',
    buttonType: 'primary',
    tipClosable: false,
    loading: false,
    disabled: false,
    indeterminate: false,
    safeAreaInsetBottom: true,
  },
)
/** The select-all checkbox. It shows when this model is bound. */
const checked = defineModel<boolean | undefined>('checked', { default: undefined })
const emit = defineEmits<{
  /** The button was pressed. */
  submit: []
  /** The close button of the tip was pressed. The tip hides until `tip` changes. */
  'close-tip': []
}>()

const text = computed<SubmitBarLabels>(() => ({ ...SUBMIT_BAR_LABELS, ...props.labels }))
const format = (price: number | string) => formatPrice(Number(price), { currency: props.currency, decimalLength: props.decimalLength, locale: props.locale })
const priceText = computed(() => (typeof props.price === 'number' ? format(props.price) : ''))
const tint = computed(() => props.tint ?? BAR_BUTTON_TINTS[props.buttonType])

const bar = ref<HTMLElement | null>(null)
const tipEl = ref<HTMLElement | null>(null)
const button = ref<HTMLElement | null>(null)
useGlass(bar, { material: 'regular' })
useGlass(tipEl, { material: 'regular' })
useGlass(button, (): GlassOptions => (tint.value ? { material: 'tinted', tint: tint.value } : { material: 'regular' }))
const { pressed, on } = usePress()

const tipClosed = ref(false)
watch(
  () => props.tip,
  () => (tipClosed.value = false),
)
function closeTip() {
  tipClosed.value = true
  emit('close-tip')
}
function submit() {
  if (!props.disabled && !props.loading) emit('submit')
}
</script>

<template>
  <div class="lg-submitbar" :class="{ 'is-safe-area': safeAreaInsetBottom }">
    <div v-if="(tip || $slots.tip) && !tipClosed" ref="tipEl" class="lg-submitbar__tip lg-glass">
      <ItemIcon v-if="tipIcon" :icon="tipIcon" class="lg-submitbar__tip-icon" />
      <span class="lg-submitbar__tip-text"><slot name="tip">{{ tip }}</slot></span>
      <button v-if="tipClosable" type="button" class="lg-submitbar__tip-close" :aria-label="text.closeTip" @click="closeTip">
        <IconXmark />
      </button>
    </div>
    <slot name="top" />
    <div ref="bar" class="lg-submitbar__bar lg-glass">
      <GlassCheckbox v-if="checked !== undefined" v-model="checked" class="lg-submitbar__check" :indeterminate="indeterminate" :tint="tint ?? undefined">
        {{ text.selectAll }}
      </GlassCheckbox>
      <slot />
      <div v-if="priceText" class="lg-submitbar__total" :class="`is-${textAlign}`" role="status">
        <span class="lg-submitbar__label">{{ label ?? text.total }}</span>
        <GlassNumberText v-if="rolling" class="lg-submitbar__price" :value="price!" :format="format" />
        <span v-else class="lg-submitbar__price">{{ priceText }}</span>
        <span v-if="suffixLabel" class="lg-submitbar__suffix">{{ suffixLabel }}</span>
      </div>
      <slot name="button">
        <button
          ref="button"
          type="button"
          class="lg-submitbar__button lg-glass lg-interactive"
          :class="{ 'is-tinted': !!tint, 'is-loading': loading, 'is-pressed': pressed && !disabled && !loading }"
          :style="{ '--lg-tint': tint }"
          :disabled="disabled"
          :aria-busy="loading ? 'true' : undefined"
          v-on="on"
          @click="submit"
        >
          <GlassProgress v-if="loading" class="lg-submitbar__spinner" />
          <span class="lg-submitbar__button-text">{{ buttonText ?? text.submit }}</span>
        </button>
      </slot>
    </div>
  </div>
</template>
