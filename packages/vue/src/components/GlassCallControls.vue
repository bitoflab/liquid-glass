<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue'
import { CALL_LABELS, DIALPAD, attachGlass, dialKey, holdGesture, type CallLabels, type GlassHandle } from '@bitoflab/liquid-glass-core'
import CallButton from './CallButton.vue'
import GlassSlideToConfirm from './GlassSlideToConfirm.vue'
import { IconKeypad, IconMicOff, IconPersonAdd, IconPhone, IconPhoneDown, IconSpeaker, IconVideo } from '../icons'

/**
 * The controls of the iOS in-call screen: a header with the caller, and a
 * grid of round glass buttons (Speaker, FaceTime, Mute, Add Call, End and
 * Keypad). Keypad shows a dial pad. For an incoming call, the controls are
 * Decline and Accept, or a slide to answer.
 *
 * Slots: `header` (in place of `name` and `status`).
 */
const props = withDefaults(
  defineProps<{
    /** `active`: the call controls. `incoming`: Decline and Accept. */
    state?: 'active' | 'incoming'
    /** How to answer an incoming call: two buttons, or a slide to answer. */
    answer?: 'buttons' | 'slide'
    /** The caller name in the header. */
    name?: string
    /** The line under the name, such as the call time or "mobile". */
    status?: string
    labels?: Partial<CallLabels>
  }>(),
  { state: 'active', answer: 'buttons' },
)
/** The speaker is on. */
const speaker = defineModel<boolean>('speaker', { default: false })
/** The microphone is off. */
const muted = defineModel<boolean>('muted', { default: false })
/** The dial pad shows in place of the buttons. */
const keypad = defineModel<boolean>('keypad', { default: false })
/** The keys typed on the dial pad. */
const digits = defineModel<string>('digits', { default: '' })
const emit = defineEmits<{
  /** End was pressed. */
  end: []
  facetime: []
  /** Add Call was pressed. */
  add: []
  accept: []
  decline: []
  /** A dial pad key: a digit, `*`, `#` or `+`. */
  digit: [key: string]
}>()

const text = computed<CallLabels>(() => ({ ...CALL_LABELS, ...props.labels }))
const dialing = computed(() => props.state === 'active' && keypad.value)

// The button that opened or closed the dial pad goes away: keep the focus in the controls.
const root = ref<HTMLElement | null>(null)
watch(dialing, async (on) => {
  const active = document.activeElement
  const lost = !active || active === document.body || !!root.value?.contains(active)
  await nextTick()
  if (!lost || !root.value) return
  const target = root.value.querySelector<HTMLElement>(on ? '.lg-call__key' : '.lg-call__grid > .lg-call__control:last-child')
  target?.focus()
})

// ————— Dial pad —————
const keys = ref<HTMLElement[]>([])
let handles: GlassHandle[] = []
watch(
  () => [...keys.value],
  (els) => {
    handles.forEach((h) => h.destroy())
    handles = els.map((el) => attachGlass(el, () => ({ material: 'regular' })))
  },
  { flush: 'post', immediate: true },
)
onBeforeUnmount(() => handles.forEach((h) => h.destroy()))

const pressed = ref<string | null>(null)
function press(key: string) {
  digits.value += key
  emit('digit', key)
}
// A long press on 0 types +, as on the phone.
const plus = holdGesture(() => press('+'))
onBeforeUnmount(plus.end)
function down(e: PointerEvent, key: string) {
  if (e.button !== 0) return
  pressed.value = key
  if (key === '0') plus.down(e)
}
function up() {
  pressed.value = null
  plus.end()
}
function click(key: string) {
  if (key === '0' && plus.consumed()) return
  press(key)
}

let flash = 0
onBeforeUnmount(() => clearTimeout(flash))
function keydown(e: KeyboardEvent) {
  if (!dialing.value || e.metaKey || e.ctrlKey || e.altKey) return
  if (e.key === 'Escape') {
    keypad.value = false
    return
  }
  const key = dialKey(e.key)
  if (key === null) return
  e.preventDefault()
  pressed.value = key === '+' ? '0' : key
  clearTimeout(flash)
  flash = window.setTimeout(() => (pressed.value = null), 120)
  press(key)
}
</script>

<template>
  <div ref="root" class="lg-call" :class="[`is-${state}`, { 'is-dialing': dialing }]" tabindex="-1" @keydown="keydown">
    <div class="lg-call__header">
      <div v-if="dialing && digits" class="lg-call__digits">{{ digits }}</div>
      <slot v-else name="header">
        <div v-if="name" class="lg-call__name">{{ name }}</div>
        <div v-if="status" class="lg-call__status">{{ status }}</div>
      </slot>
    </div>

    <div v-if="state === 'incoming' && answer === 'slide'" class="lg-call__answer is-slide">
      <GlassSlideToConfirm class="lg-call__slide" :label="text.slide" tint="#34c759" @confirm="emit('accept')">
        <template #icon><IconPhone /></template>
      </GlassSlideToConfirm>
    </div>
    <div v-else-if="state === 'incoming'" class="lg-call__answer" role="group" :aria-label="text.controls">
      <CallButton :label="text.decline" tint="#ff3b30" @click="emit('decline')"><IconPhoneDown /></CallButton>
      <CallButton :label="text.accept" tint="#34c759" @click="emit('accept')"><IconPhone /></CallButton>
    </div>

    <div v-else class="lg-call__grid" role="group" :aria-label="text.controls">
      <template v-if="dialing">
        <button
          v-for="k in DIALPAD"
          :key="k.digit"
          ref="keys"
          type="button"
          class="lg-call__key lg-passcode__key lg-glass"
          :class="{ 'is-pressed': pressed === k.digit }"
          :aria-label="k.digit === '0' ? '0 +' : k.digit"
          @pointerdown="down($event, k.digit)"
          @pointermove="k.digit === '0' && plus.move($event)"
          @pointerup="up"
          @pointerleave="up"
          @pointercancel="up"
          @contextmenu.prevent
          @click="click(k.digit)"
        >
          <span class="lg-passcode__digit">{{ k.digit }}</span>
          <!-- * and # have no letter line, so their sign is centred. -->
          <span v-if="k.digit !== '*' && k.digit !== '#'" class="lg-passcode__letters">{{ k.letters }}</span>
        </button>
      </template>
      <template v-else>
        <CallButton :label="text.speaker" :on="speaker" @click="speaker = !speaker"><IconSpeaker /></CallButton>
        <CallButton :label="text.facetime" @click="emit('facetime')"><IconVideo /></CallButton>
        <CallButton :label="text.mute" :on="muted" @click="muted = !muted"><IconMicOff /></CallButton>
        <CallButton :label="text.add" @click="emit('add')"><IconPersonAdd /></CallButton>
      </template>
      <span v-if="dialing" class="lg-call__spacer" />
      <CallButton :label="text.end" tint="#ff3b30" @click="emit('end')"><IconPhoneDown /></CallButton>
      <button v-if="dialing" type="button" class="lg-call__hide" @click="keypad = false">{{ text.hide }}</button>
      <CallButton v-else :label="text.keypad" @click="keypad = true"><IconKeypad /></CallButton>
    </div>
  </div>
</template>
