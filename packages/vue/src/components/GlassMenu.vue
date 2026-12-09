<script setup lang="ts">
import { computed, ref, type Component } from 'vue'
import { useGlass } from '../composables/useGlass'
import { useSurface } from '../composables/context'
import { useAnchored } from '../composables/useAnchored'
import { focusBack, menuKeyNav, type Placement } from '@bitoflab/liquid-glass-core'
import { IconCheck } from '../icons'

export interface MenuItem {
  label: string
  value?: string
  icon?: Component
  role?: 'default' | 'destructive'
  disabled?: boolean
  /** Draws a divider above this item. */
  divider?: boolean
  /** Set on any item to give the menu a check column; true shows the check. In a palette, it marks the chosen icon. */
  checked?: boolean
  /**
   * Makes this item a row of choices (`items`), as iOS menus show them:
   * `controls` is a control group (icon over label, such as Reply, Forward,
   * Archive); `palette` is a row of icons, such as flag colours. A palette
   * shows `label` above the row. A press on a choice selects that choice.
   */
  row?: 'controls' | 'palette'
  items?: MenuItem[]
  /** The colour of a palette icon. */
  color?: string
}
const props = withDefaults(
  defineProps<{
    items: MenuItem[]
    placement?: Placement
    label?: string
    /** An element to open at, in place of the `trigger` slot, such as a button that opens the menu in code. */
    anchor?: HTMLElement | null
  }>(),
  { placement: 'auto', anchor: null },
)
const open = defineModel<boolean>('open', { default: false })
const emit = defineEmits<{ select: [item: MenuItem] }>()

const { overlay, inSurface } = useSurface()
const trigger = ref<HTMLElement | null>(null)
const panel = ref<HTMLElement | null>(null)
useGlass(panel, { material: 'thick' })
const target = computed(() => props.anchor ?? trigger.value)
const { style, side } = useAnchored(open, target, panel, overlay, () => props.placement)
const checks = computed(() => props.items.some((i) => !i.row && i.checked !== undefined))

function focusFirst() {
  panel.value?.querySelector<HTMLElement>('.lg-menu__item:not(:disabled), .lg-menu__choice:not(:disabled)')?.focus({ preventScroll: true })
}

function choose(item: MenuItem) {
  if (item.disabled) return
  emit('select', item)
  open.value = false
  // Give focus back to the control that opened the menu.
  focusBack(target.value)
}
// Up and Down go from row to row (a row of choices counts as one); Left and Right go along a row.
function key(e: KeyboardEvent) {
  if (panel.value && menuKeyNav(panel.value, e.key)) e.preventDefault()
}
const toggle = () => (open.value = !open.value)
</script>

<template>
  <span v-if="!anchor || $slots.trigger" ref="trigger" class="lg-anchor" @click="toggle">
    <slot name="trigger" :open="open" :toggle="toggle" />
  </span>
  <Teleport :to="overlay" defer>
    <div class="lg-layer lg-layer--passive" :class="{ 'lg-layer--fixed': !inSurface }">
      <Transition name="lg-grow" @after-enter="focusFirst">
        <div v-if="open" ref="panel" class="lg-glass lg-menu" :class="`is-${side}`" :style="style" role="menu" :aria-label="label" @keydown="key">
          <!-- A long menu scrolls here: the glass stays on the panel. -->
          <div class="lg-menu__scroll">
            <template v-for="(item, n) in items" :key="n">
              <hr v-if="item.divider" class="lg-menu__divider" />
              <div v-if="item.row" class="lg-menu__row" role="group" :aria-label="item.label">
                <span v-if="item.row === 'palette' && item.label" class="lg-menu__row-label" aria-hidden="true">{{ item.label }}</span>
                <div class="lg-menu__choices" :class="`lg-menu__choices--${item.row}`">
                  <button
                    v-for="(c, k) in item.items ?? []"
                    :key="k"
                    type="button"
                    :role="item.row === 'palette' ? 'menuitemradio' : 'menuitem'"
                    class="lg-menu__choice"
                    :class="{ 'is-checked': item.row === 'palette' && c.checked, 'is-destructive': c.role === 'destructive' }"
                    :aria-checked="item.row === 'palette' ? !!c.checked : undefined"
                    :aria-label="item.row === 'palette' ? c.label : undefined"
                    :title="item.row === 'palette' ? c.label : undefined"
                    :disabled="c.disabled"
                    :style="c.color ? { color: c.color } : undefined"
                    @click="choose(c)"
                  >
                    <component :is="c.icon" v-if="c.icon" class="lg-menu__choice-icon" />
                    <span v-if="item.row === 'controls' || !c.icon" class="lg-menu__choice-label">{{ c.label }}</span>
                  </button>
                </div>
              </div>
              <button
                v-else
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
        </div>
      </Transition>
    </div>
  </Teleport>
</template>
