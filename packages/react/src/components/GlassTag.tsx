import { useId, useRef, type CSSProperties, type HTMLAttributes, type MouseEvent } from 'react'
import { TAG_LABELS, type TagLabels, type TagType } from '@bitoflab/liquid-glass-core'
import { useControllable, useGlass, useMergeRefs } from '../hooks'
import { usePresence } from '../transition'
import { cx } from '../util'
import { IconXmark } from '../icons'

export interface GlassTagProps extends HTMLAttributes<HTMLSpanElement> {
  type?: TagType
  /** The colour of the tag, in place of the type colour. Any CSS colour. */
  tint?: string
  /** The colour of the text. Any CSS colour. */
  textColor?: string
  /** An outline with tinted text, in place of a filled tag. */
  plain?: boolean
  /** A capsule shape. */
  round?: boolean
  /** A mark shape: round at the end edge only. */
  mark?: boolean
  size?: 'small' | 'medium' | 'large'
  closable?: boolean
  /** A glass tag, for use over pictures. */
  glass?: boolean
  labels?: Partial<TagLabels>
  /** The tag shows. The close button sets it to false. */
  show?: boolean
  defaultShow?: boolean
  onShowChange?: (show: boolean) => void
  /** The close button was pressed. The tag shrinks away. */
  onClose?: (event: MouseEvent<HTMLButtonElement>) => void
  /** The tag finished its shrink after a close. Remove its data here. */
  onClosed?: () => void
}

/**
 * A small label in a capsule or a rounded rectangle, as a status or a
 * category. `type` or `tint` sets the colour. `plain` gives an outline.
 * `closable` adds a close button: it fires `onClose`, and the tag shrinks
 * away. `glass` gives a glass tag for use over pictures.
 */
export function GlassTag({
  type = 'default',
  tint,
  textColor,
  plain = false,
  round = false,
  mark = false,
  size = 'medium',
  closable = false,
  glass = false,
  labels,
  show,
  defaultShow = true,
  onShowChange,
  onClose,
  onClosed,
  className,
  style,
  children,
  ...rest
}: GlassTagProps) {
  const [shown, setShown] = useControllable(show, defaultShow, onShowChange)
  const text: TagLabels = { ...TAG_LABELS, ...labels }
  const uid = useId()
  const p = usePresence<HTMLSpanElement>(shown, 'lg-tag', { onAfterLeave: () => onClosed?.() })
  const el = useRef<HTMLSpanElement | null>(null)
  // A tinted tag is tinted glass. The glass needs a real colour, so read the colour from the CSS.
  const glassRef = useGlass(() => {
    const color = el.current && (type !== 'default' || tint) && !plain ? getComputedStyle(el.current).getPropertyValue('--lg-tag-color').trim() : ''
    return color ? { material: 'tinted', tint: color } : { material: 'regular' }
  }, glass)
  const refs = useMergeRefs<HTMLSpanElement>(el, p.ref, glassRef)

  function close(e: MouseEvent<HTMLButtonElement>) {
    onClose?.(e)
    setShown(false)
  }

  if (!p.mounted) return null
  return (
    <span
      {...rest}
      ref={refs}
      className={cx(
        'lg-tag',
        `lg-tag--${type}`,
        `lg-tag--${size}`,
        plain && 'is-plain',
        round && 'is-round',
        mark && 'is-mark',
        !!tint && 'is-tinted',
        closable && 'has-close',
        glass && 'lg-glass',
        p.className,
        className,
      )}
      style={{ '--lg-tag-tint': tint, '--lg-tag-text': textColor, ...style } as CSSProperties}
    >
      <span id={`${uid}-label`} className="lg-tag__label">
        {children}
      </span>
      {closable && (
        <button id={`${uid}-close`} type="button" className="lg-tag__close" aria-label={text.close} aria-labelledby={`${uid}-close ${uid}-label`} onClick={close}>
          <IconXmark />
        </button>
      )}
    </span>
  )
}
