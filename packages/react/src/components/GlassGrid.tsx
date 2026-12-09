import { createContext, useRef, type CSSProperties, type HTMLAttributes, type KeyboardEvent, type ReactNode, type Ref } from 'react'
import { cssLength, gridColumns, gridKey } from '@bitoflab/liquid-glass-core'
import { chain, useGlass, useMergeRefs } from '../hooks'
import { cx } from '../util'

/** Set by GlassGrid for its GlassGridItem children. */
export const GridContext = createContext<{ variant: 'plain' | 'tiles' | 'panel' } | null>(null)

export interface GlassGridProps extends HTMLAttributes<HTMLDivElement> {
  /** The number of columns. */
  columnNum?: number
  /** The space between the items: a number in px, or a CSS length. */
  gutter?: number | string
  /** Each item is a square. */
  square?: boolean
  /** Hairlines between the items. */
  border?: boolean
  /** The icon and the text are in the centre of the item. */
  center?: boolean
  /** `vertical`: the text under the icon. `horizontal`: the text after the icon. */
  direction?: 'vertical' | 'horizontal'
  /** The text comes before the icon. */
  reverse?: boolean
  /** An item darkens while pressed. */
  clickable?: boolean
  /** The size of the icons: a number in px, or a CSS length. */
  iconSize?: number | string
  /** `plain`: no background. `tiles`: each item is a glass tile. `panel`: the grid is one glass panel. */
  variant?: 'plain' | 'tiles' | 'panel'
  /** The GlassGridItem children. */
  children?: ReactNode
  ref?: Ref<HTMLDivElement>
}

/**
 * A grid of entry tiles, such as service entries or a shortcut menu. Each
 * GlassGridItem is a button or a link with an icon and a text. The arrow
 * keys move the focus in the grid, and Home and End go to the first and the
 * last item.
 */
export function GlassGrid({
  columnNum = 4,
  gutter,
  square = false,
  border = false,
  center = true,
  direction = 'vertical',
  reverse = false,
  clickable = false,
  iconSize,
  variant = 'plain',
  className,
  style,
  children,
  ref,
  ...rest
}: GlassGridProps) {
  const root = useRef<HTMLDivElement | null>(null)
  const glass = useGlass({ material: 'regular' }, variant === 'panel')
  const refs = useMergeRefs<HTMLDivElement>(root, glass, ref)

  function keydown(e: KeyboardEvent<HTMLDivElement>) {
    const el = root.current
    if (e.metaKey || e.ctrlKey || e.altKey || !el) return
    const items = [...el.querySelectorAll<HTMLElement>(':scope > .lg-grid__item')]
    const at = items.indexOf(document.activeElement as HTMLElement)
    if (at < 0) return
    const rtl = getComputedStyle(el).direction === 'rtl'
    const next = gridKey(e.key, at, items.length, gridColumns(el), rtl)
    if (next < 0) return
    e.preventDefault()
    items[next].focus()
  }

  const vars = {
    '--lg-grid-columns': Math.max(1, Math.round(columnNum)),
    '--lg-grid-gap': gutter === undefined ? undefined : cssLength(gutter),
    '--lg-grid-icon': iconSize === undefined ? undefined : cssLength(iconSize),
    ...style,
  } as CSSProperties

  return (
    <div
      {...rest}
      ref={refs}
      className={cx(
        'lg-grid',
        `lg-grid--${variant}`,
        `lg-grid--${direction}`,
        variant === 'panel' && 'lg-glass',
        square && 'is-square',
        border && 'has-border',
        gutter !== undefined && gutter !== 0 && gutter !== '0' && 'has-gutter',
        center && 'is-center',
        reverse && 'is-reverse',
        clickable && 'is-clickable',
        className,
      )}
      style={vars}
      onKeyDown={chain(rest.onKeyDown, keydown)}
    >
      <GridContext value={{ variant }}>{children}</GridContext>
    </div>
  )
}
