import { defineComponent, h } from 'vue'
import { ICONS, iconAttrs, type IconData } from '@bitoflab/liquid-glass-core'

function icon(name: string, data: IconData) {
  return defineComponent({
    name,
    setup() {
      return () => h('svg', iconAttrs(data), data.paths.map((d) => h('path', { d })))
    },
  })
}

export const IconSearch = icon('IconSearch', ICONS.search)
export const IconClear = icon('IconClear', ICONS.clear)
export const IconChevronLeft = icon('IconChevronLeft', ICONS.chevronLeft)
export const IconChevronRight = icon('IconChevronRight', ICONS.chevronRight)
export const IconChevronDown = icon('IconChevronDown', ICONS.chevronDown)
export const IconMinus = icon('IconMinus', ICONS.minus)
export const IconPlus = icon('IconPlus', ICONS.plus)
export const IconCheck = icon('IconCheck', ICONS.check)
export const IconChevronUpDown = icon('IconChevronUpDown', ICONS.chevronUpDown)
export const IconArrowRight = icon('IconArrowRight', ICONS.arrowRight)
export const IconXmark = icon('IconXmark', ICONS.xmark)
export const IconEyedropper = icon('IconEyedropper', ICONS.eyedropper)
export const IconSidebar = icon('IconSidebar', ICONS.sidebar)
