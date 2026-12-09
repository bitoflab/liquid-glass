import { isValidElement, type ComponentType, type ReactNode } from 'react'
import { iconAttrs, namedIcon } from '@bitoflab/liquid-glass-core'

/** An icon component, the name of a built-in icon (such as `heart`), the URL of a picture, or a node. */
export type ItemIconValue = ComponentType<{ className?: string }> | string | ReactNode

/** DOM attribute names to React prop names (stroke-width → strokeWidth). */
const camel = (k: string) => (k.startsWith('aria-') ? k : k.replace(/-(\w)/g, (_, c: string) => c.toUpperCase()))

/** The icon of a grid item or a bar item. */
export function ItemIcon({ icon, className }: { icon?: ItemIconValue; className?: string }) {
  const data = namedIcon(icon)
  if (data) {
    const attrs = Object.fromEntries(Object.entries(iconAttrs(data)).map(([k, v]) => [camel(k), v]))
    return (
      <svg {...attrs} className={className}>
        {data.paths.map((d) => (
          <path key={d} d={d} />
        ))}
      </svg>
    )
  }
  if (typeof icon === 'string') return icon ? <img className={className} src={icon} alt="" draggable={false} /> : null
  if (typeof icon === 'function' || (icon && typeof icon === 'object' && !isValidElement(icon) && '$$typeof' in icon)) {
    const Icon = icon as ComponentType<{ className?: string }>
    return <Icon className={className} />
  }
  return <>{icon as ReactNode}</>
}
