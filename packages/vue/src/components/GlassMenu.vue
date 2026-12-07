<script setup lang="ts">
import { computed, ref, type Component } from 'vue'
import { useGlass } from '../composables/useGlass'
import { useSurface } from '../composables/context'
import { useAnchored } from '../composables/useAnchored'
import type { Placement } from '@bitoflab/liquid-glass-core'
import { IconCheck } from '../icons'

export interface MenuItem {
  label: string
  value?: string
  icon?: Component
  role?: 'default' | 'destructive'
  disabled?: boolean
  /** Draws a divider above this item. */
  divider?: boolean
  /** Set on any item to give the menu a check column; true shows the check. */
  checked?: boolean
}
const props = withDefaults(defineProps<{ items: MenuItem[]; placement?: Placement; label?: string }>(), { placement: 'auto' })
const open = defineModel<boolean>('open', { default: false })
const emit = defineEmits<{ select: [item: MenuItem] }>()

const { overlay, inSurface } = useSurface()
const trigger = ref<HTMLElement | null>(null)
const panel = ref<HTMLElement | null>(null)
useGlass(panel, { material: 'thick' })
const { style, side } = useAnchored(open, trigger, panel, overlay, () => props.placement)
const checks = computed(() => props.items.some((i) => i.checked !== undefined))

const rows = ref<HTMLElement[]>([])
function focusFirst() {
  rows.value.find((r) => !r.hasAttribute('disabled'))?.focus({ preventScroll: true })
}

function choose(item: MenuItem) {
  if (item.disabled) return
  emit('select', item)
  open.value = false
  // Give focus back to the control that opened the menu.
  trigger.value?.querySelector<HTMLElement>('button, a, [tabindex]')?.focus({ preventScroll: true })
}
function key(e: KeyboardEvent) {
  const d = e.key === 'ArrowDown' ? 1 : e.key === 'ArrowUp' ? -1 : 0
  if (!d) return
  e.preventDefault()
  const enabled = rows.value.filter((r) => !r.hasAttribute('disabled'))
  const i = enabled.indexOf(document.activeElement as HTMLElement)
  enabled[(i + d + enabled.length) % enabled.length]?.focus()
}
const toggle = () => (open.value = !open.value)
</script>

<template>
  <span ref="trigger" class="lg-anchor" @click="toggle">
    <slot name="trigger" :open="open" :toggle="toggle" />
  </span>
  <Teleport :to="overlay" defer>
    <div class="lg-layer lg-layer--passive" :class="{ 'lg-layer--fixed': !inSurface }">
      <Transition name="lg-grow" @after-enter="focusFirst">
        <div v-if="open" ref="panel" class="lg-glass lg-menu" :class="`is-${side}`" :style="style" role="menu" :aria-label="label" @keydown="key">
          <template v-for="item in items" :key="item.label">
            <hr v-if="item.divider" class="lg-menu__divider" />
            <button
              ref="rows"
              type="button"
              :role="checks ? 'menuitemradio' : 'menuitem'"
              class="lg-menu__item"
              :class="{ 'is-destructive': item.role === 'destructive' }"
              :aria-checked="checks ? !!item.checked : undefined"
              :disabled="item.disabled"
              @click="choose(item)"
            >
              <span v-if="checks" class="lg-menu__check"><IconCheck v-if="item.checked" /></span>
              <span class="lg-menu__label">{{ item.label }}</span>
              <component :is="item.icon" v-if="item.icon" class="lg-menu__icon" />
            </button>
          </template>
        </div>
      </Transition>
    </div>
  </Teleport>
</template>
