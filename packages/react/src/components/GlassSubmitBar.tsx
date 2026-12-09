import { useState, type CSSProperties, type HTMLAttributes, type ReactNode, type Ref } from 'react'
import { BAR_BUTTON_TINTS, SUBMIT_BAR_LABELS, formatPrice, type BarButtonType, type GlassOptions, type SubmitBarLabels } from '@bitoflab/liquid-glass-core'
import { useControllable, useGlass, usePress } from '../hooks'
import { cx } from '../util'
import { IconXmark } from '../icons'
import { GlassCheckbox } from './GlassCheckbox'
import { GlassNumberText } from './GlassNumberText'
import { GlassProgress } from './GlassProgress'
import { ItemIcon, type ItemIconValue } from './ItemIcon'

export interface GlassSubmitBarProps extends Omit<HTMLAttributes<HTMLDivElement>, 'onSubmit' | 'defaultChecked'> {
  /** The total in the smallest unit of the currency, such as cents. Without it, the bar shows no total. */
  price?: number
  /** An ISO 4217 code, such as `USD` or `CNY`, or a symbol, such as `¥`. */
  currency?: string
  /** The number of digits after the decimal sign. Defaults to the digits of the currency. */
  decimalLength?: number
  /** The locale of the price, such as `de-DE`. Defaults to the browser locale. */
  locale?: string
  /** The changed digits of the price roll to the new value, as GlassNumberText. */
  rolling?: boolean
  /** The text before the price. Defaults to `labels.total`. */
  label?: ReactNode
  /** A text after the price, such as "Tax included". */
  suffixLabel?: ReactNode
  /** `right`: the total is next to the button. `left`: the total is at the leading edge. */
  textAlign?: 'left' | 'right'
  /** The text of the button. Defaults to `labels.submit`. */
  buttonText?: ReactNode
  /** The colour type of the button. */
  buttonType?: BarButtonType
  /** The colour of the button. Any CSS colour. It replaces the colour of `buttonType`. */
  tint?: string
  /** The content of a line over the bar. */
  tip?: ReactNode
  /** An icon before the tip: an icon component, the name of a built-in icon, the URL of a picture, or a node. */
  tipIcon?: ItemIconValue
  /** The tip has a close button. */
  tipClosable?: boolean
  /** Shows a spinner in the button, and ignores clicks. */
  loading?: boolean
  disabled?: boolean
  /** The select-all checkbox. It shows when `checked` or `defaultChecked` is set. */
  checked?: boolean
  defaultChecked?: boolean
  onCheckedChange?: (checked: boolean) => void
  /** Shows a dash in the checkbox: some, not all, items are selected. */
  indeterminate?: boolean
  /** Adds the bottom safe area under the bar, for the home indicator. */
  safeAreaInsetBottom?: boolean
  labels?: Partial<SubmitBarLabels>
  /** The button was pressed. */
  onSubmit?: () => void
  /** The close button of the tip was pressed. The tip hides until `tip` changes. */
  onCloseTip?: () => void
  /** Content over the bar. */
  top?: ReactNode
  /** Content in place of the button. */
  button?: ReactNode
  /** Content at the leading edge, after the checkbox. */
  children?: ReactNode
  ref?: Ref<HTMLDivElement>
}

/**
 * The checkout bar at the bottom of a cart: a glass capsule with an optional
 * select-all checkbox, the total price and a prominent submit button. A tip
 * line can show over the bar.
 */
export function GlassSubmitBar({
  price,
  currency = 'USD',
  decimalLength,
  locale,
  rolling = false,
  label,
  suffixLabel,
  textAlign = 'right',
  buttonText,
  buttonType = 'primary',
  tint: tintProp,
  tip,
  tipIcon,
  tipClosable = false,
  loading = false,
  disabled = false,
  checked,
  defaultChecked,
  onCheckedChange,
  indeterminate = false,
  safeAreaInsetBottom = true,
  labels,
  onSubmit,
  onCloseTip,
  top,
  button,
  className,
  children,
  ref,
  ...rest
}: GlassSubmitBarProps) {
  const text: SubmitBarLabels = { ...SUBMIT_BAR_LABELS, ...labels }
  const hasCheck = checked !== undefined || defaultChecked !== undefined
  const [all, setAll] = useControllable(checked, defaultChecked ?? false, onCheckedChange)
  const format = (v: number | string) => formatPrice(Number(v), { currency, decimalLength, locale })
  const tint = tintProp ?? BAR_BUTTON_TINTS[buttonType]
  const barGlass = useGlass({ material: 'regular' })
  const tipGlass = useGlass({ material: 'regular' })
  const buttonGlass = useGlass((tint ? { material: 'tinted', tint } : { material: 'regular' }) as GlassOptions)
  const { pressed, handlers } = usePress()

  // The tip hides after a close, until its text changes. A node tip stays closed.
  const tipKey = typeof tip === 'string' || typeof tip === 'number' ? tip : null
  const [closedTip, setClosedTip] = useState<{ key: string | number | null } | null>(null)
  const tipShown = tip != null && tip !== false && tip !== '' && !(closedTip && closedTip.key === tipKey)

  return (
    <div {...rest} ref={ref} className={cx('lg-submitbar', safeAreaInsetBottom && 'is-safe-area', className)}>
      {tipShown && (
        <div ref={tipGlass} className="lg-submitbar__tip lg-glass">
          {tipIcon != null && tipIcon !== false && tipIcon !== '' && <ItemIcon icon={tipIcon} className="lg-submitbar__tip-icon" />}
          <span className="lg-submitbar__tip-text">{tip}</span>
          {tipClosable && (
            <button
              type="button"
              className="lg-submitbar__tip-close"
              aria-label={text.closeTip}
              onClick={() => {
                setClosedTip({ key: tipKey })
                onCloseTip?.()
              }}
            >
              <IconXmark />
            </button>
          )}
        </div>
      )}
      {top}
      <div ref={barGlass} className="lg-submitbar__bar lg-glass">
        {hasCheck && (
          <GlassCheckbox value={all} onChange={setAll} className="lg-submitbar__check" indeterminate={indeterminate} tint={tint}>
            {text.selectAll}
          </GlassCheckbox>
        )}
        {children}
        {typeof price === 'number' && (
          <div className={cx('lg-submitbar__total', `is-${textAlign}`)} role="status">
            <span className="lg-submitbar__label">{label ?? text.total}</span>
            {rolling ? <GlassNumberText className="lg-submitbar__price" value={price} format={format} /> : <span className="lg-submitbar__price">{format(price)}</span>}
            {suffixLabel != null && suffixLabel !== '' && <span className="lg-submitbar__suffix">{suffixLabel}</span>}
          </div>
        )}
        {button ?? (
          <button
            ref={buttonGlass}
            type="button"
            className={cx('lg-submitbar__button lg-glass lg-interactive', !!tint && 'is-tinted', loading && 'is-loading', pressed && !disabled && !loading && 'is-pressed')}
            style={{ '--lg-tint': tint } as CSSProperties}
            disabled={disabled}
            aria-busy={loading || undefined}
            onPointerDown={handlers.onPointerDown}
            onPointerUp={handlers.onPointerUp}
            onPointerCancel={handlers.onPointerCancel}
            onPointerLeave={handlers.onPointerLeave}
            onClick={() => {
              if (!disabled && !loading) onSubmit?.()
            }}
          >
            {loading && <GlassProgress className="lg-submitbar__spinner" />}
            <span className="lg-submitbar__button-text">{buttonText ?? text.submit}</span>
          </button>
        )}
      </div>
    </div>
  )
}
