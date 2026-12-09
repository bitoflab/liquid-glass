import { useMemo, useRef, useState, type CSSProperties, type HTMLAttributes } from 'react'
import { TEXT_FONTS, TEXT_SETTINGS, TEXT_SETTINGS_LABELS, TEXT_SIZES, TEXT_THEMES, focusOverlay, type Placement, type TextFont, type TextSettings, type TextSettingsLabels, type TextTheme } from '@bitoflab/liquid-glass-core'
import { useAnchored } from '../anchored'
import { useSurface } from '../context'
import { useControllable, useGlass, useMergeRefs } from '../hooks'
import { Layer, renderTrigger, type TriggerSlot } from '../layer'
import { usePresence } from '../transition'
import { cx } from '../util'
import { TextSettingsBody } from './TextSettingsBody'

export interface GlassTextSettingsProps extends Omit<HTMLAttributes<HTMLDivElement>, 'onChange' | 'defaultValue'> {
  /** The text settings. Missing keys take the values of `TEXT_SETTINGS`. */
  value?: Partial<TextSettings>
  defaultValue?: Partial<TextSettings>
  onChange?: (value: TextSettings) => void
  /** The page themes. Default: the six themes of Books. */
  themes?: TextTheme[]
  /** The fonts. An empty list hides the font list. */
  fonts?: TextFont[]
  /** The text sizes, in percent, that the size buttons step through. */
  sizes?: number[]
  /** Shows the swatches in the colours of the dark appearance. Default: the theme of the surface. */
  dark?: boolean
  /** The colour of the font check mark. Any CSS colour. */
  tint?: string
  labels?: Partial<TextSettingsLabels>
  /** Where the popover opens. */
  placement?: Placement
  /** The control that opens the popover. A function gets `{ open, toggle }`. */
  trigger?: TriggerSlot
  /** An element to open the popover at, in place of `trigger`. */
  anchor?: HTMLElement | null
  /** The popover is open. */
  open?: boolean
  defaultOpen?: boolean
  onOpenChange?: (open: boolean) => void
}

const EMPTY: Partial<TextSettings> = {}
const ARROW = 11

/**
 * The "Aa" text settings of Books and Safari Reader on glass: smaller and
 * larger text with the size, a row of page themes, a font list, and Bold
 * Text and Justify. Without `anchor` and `trigger` it is an inline glass
 * panel. With `trigger`, or with `anchor` (an element, or null until it
 * mounts), it is a glass popover.
 */
export function GlassTextSettings({
  value: valueProp,
  defaultValue = EMPTY,
  onChange,
  themes = TEXT_THEMES,
  fonts = TEXT_FONTS,
  sizes = TEXT_SIZES,
  dark: darkProp,
  tint,
  labels,
  placement = 'auto',
  trigger,
  anchor,
  open,
  defaultOpen = false,
  onOpenChange,
  className,
  style: styleProp,
  ...rest
}: GlassTextSettingsProps) {
  const [raw, setRaw] = useControllable<Partial<TextSettings>>(valueProp, defaultValue, onChange as (v: Partial<TextSettings>) => void)
  const value: TextSettings = { ...TEXT_SETTINGS, ...raw }
  const change = (patch: Partial<TextSettings>) => setRaw({ ...value, ...patch })
  const text: TextSettingsLabels = { ...TEXT_SETTINGS_LABELS, ...labels }
  const [isOpen, setOpen] = useControllable(open, defaultOpen, onOpenChange)
  const popover = trigger !== undefined || anchor !== undefined
  const { overlay, theme } = useSurface()
  const dark = darkProp ?? theme === 'dark'

  const anchorEl = useRef<HTMLSpanElement | null>(null)
  const anchorProp = useRef(anchor)
  anchorProp.current = anchor
  const target = useMemo(() => ({ get current(): HTMLElement | null { return anchorProp.current ?? anchorEl.current } }), [])
  const [panel, setPanel] = useState<HTMLDivElement | null>(null)
  const shown = popover && isOpen
  const p = usePresence<HTMLDivElement>(shown, 'lg-grow', { onAfterEnter: () => panel && focusOverlay(panel) })
  const { style, side, pointX } = useAnchored(shown, () => setOpen(false), target, panel, overlay, placement, ARROW + 6)
  const popGlass = useGlass(() => ({ material: 'thick', blur: 10, tail: { side: side === 'bottom' ? 'top' : 'bottom', x: pointX, size: ARROW } }))
  const cardGlass = useGlass({ material: 'thick', blur: 10 })
  const refs = useMergeRefs<HTMLDivElement>(popGlass, p.ref, setPanel)
  const toggle = () => setOpen(!isOpen)

  const body = (
    <div className="lg-textsettings__scroll">
      <TextSettingsBody value={value} themes={themes} fonts={fonts} sizes={sizes} text={text} dark={dark} tint={tint} onChange={change} />
    </div>
  )

  if (!popover)
    return (
      <div {...rest} ref={cardGlass} className={cx('lg-glass lg-textsettings', className)} style={styleProp} role="group" aria-label={text.title}>
        {body}
      </div>
    )
  return (
    <>
      {(!anchor || trigger) && (
        <span ref={anchorEl} className="lg-anchor" onClick={toggle}>
          {renderTrigger(trigger, isOpen, toggle)}
        </span>
      )}
      <Layer className="lg-layer--passive">
        {p.mounted && (
          <div
            {...rest}
            ref={refs}
            className={cx('lg-glass lg-popover lg-textsettings has-arrow', `is-${side}`, p.className, className)}
            style={{ ...styleProp, ...style, '--lg-arrow-x': `${pointX}px` } as CSSProperties}
            role="dialog"
            aria-label={text.title}
            tabIndex={-1}
          >
            {body}
          </div>
        )}
      </Layer>
    </>
  )
}
