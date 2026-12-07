import { ICONS, iconAttrs, type IconData } from '@bitoflab/liquid-glass-core'

/** DOM attribute names to React prop names (stroke-width → strokeWidth). */
function reactAttrs(data: IconData) {
  const out: Record<string, unknown> = {}
  for (const [k, v] of Object.entries(iconAttrs(data))) out[k.startsWith('aria-') ? k : k.replace(/-(\w)/g, (_, c: string) => c.toUpperCase())] = v
  return out
}

function icon(data: IconData) {
  const attrs = reactAttrs(data)
  return function Icon({ className }: { className?: string }) {
    return (
      <svg {...attrs} className={className}>
        {data.paths.map((d) => (
          <path key={d} d={d} />
        ))}
      </svg>
    )
  }
}

export const IconSearch = icon(ICONS.search)
export const IconClear = icon(ICONS.clear)
export const IconChevronLeft = icon(ICONS.chevronLeft)
export const IconChevronRight = icon(ICONS.chevronRight)
export const IconChevronDown = icon(ICONS.chevronDown)
export const IconMinus = icon(ICONS.minus)
export const IconPlus = icon(ICONS.plus)
export const IconCheck = icon(ICONS.check)
export const IconChevronUpDown = icon(ICONS.chevronUpDown)
export const IconArrowRight = icon(ICONS.arrowRight)
export const IconXmark = icon(ICONS.xmark)
export const IconEyedropper = icon(ICONS.eyedropper)
export const IconSidebar = icon(ICONS.sidebar)
