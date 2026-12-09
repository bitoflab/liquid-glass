import { useEffect, useRef, type CSSProperties, type HTMLAttributes } from 'react'
import {
  FORMAT_LABELS,
  LIST_STYLES,
  PARAGRAPH_STYLES,
  TEXT_STYLES,
  TEXT_STYLE_MARKS,
  formatColor,
  nextFormat,
  revealInRow,
  sameColor,
  type FormatColor,
  type FormatCommand,
  type FormatLabels,
  type ParagraphStyle,
  type TextFormat,
} from '@bitoflab/liquid-glass-core'
import { chain, useControllable, useGlass } from '../hooks'
import { IconIndent, IconList, IconListDash, IconListNumber, IconOutdent } from '../icons'
import { cx } from '../util'

export interface GlassFormatBarProps extends Omit<HTMLAttributes<HTMLDivElement>, 'defaultValue' | 'onChange' | 'color'> {
  /** The formats at the caret or the selection. */
  value?: TextFormat
  defaultValue?: TextFormat
  onChange?: (value: TextFormat) => void
  /** A press on the bar. Apply the command to your text. */
  onCommand?: (command: FormatCommand) => void
  /** The paragraph styles in the first row. An empty array hides the row. */
  styles?: ParagraphStyle[]
  /** Shows the list buttons and the indentation buttons. */
  lists?: boolean
  /** The colours of the colour row. Without colours, the row does not show. */
  colors?: FormatColor[]
  /** The colour of the chosen style and the pressed toggles. Any CSS colour. */
  tint?: string
  labels?: Partial<FormatLabels>
  disabled?: boolean
}

const NONE: TextFormat = {}
const NO_COLORS: FormatColor[] = []

/**
 * The text format panel of Notes and Mail: paragraph styles, Bold, Italic,
 * Underline and Strikethrough, lists, indentation and text colours.
 * `value` holds the formats at the caret. A press calls `onChange` and
 * `onCommand`; apply the command to your text, for example with `execFormat`.
 * A press does not take the focus from the text, so the selection stays.
 */
export function GlassFormatBar({
  value,
  defaultValue = NONE,
  onChange,
  onCommand,
  styles = PARAGRAPH_STYLES,
  lists = true,
  colors = NO_COLORS,
  tint,
  labels,
  disabled = false,
  className,
  style,
  ...rest
}: GlassFormatBarProps) {
  const [format, setFormat] = useControllable(value, defaultValue, onChange)
  const text: FormatLabels = { ...FORMAT_LABELS, ...labels }
  const glass = useGlass({ material: 'regular' })
  const swatches = colors.map(formatColor)
  const current = format.style ?? 'body'
  // The style row scrolls sideways: keep the chosen style in view.
  const row = useRef<HTMLDivElement | null>(null)
  useEffect(() => revealInRow(row.current, row.current?.querySelector<HTMLElement>('.is-active')), [current, styles.join()])

  function run(cmd: FormatCommand) {
    if (disabled) return
    setFormat(nextFormat(format, cmd))
    onCommand?.(cmd)
  }

  return (
    <div
      {...rest}
      ref={glass}
      className={cx('lg-glass lg-formatbar', disabled && 'is-disabled', className)}
      role="group"
      aria-label={text.format}
      style={tint ? ({ ...style, '--lg-formatbar-tint': tint } as CSSProperties) : style}
      onPointerDown={chain(rest.onPointerDown, (e) => e.preventDefault())}
      onMouseDown={chain(rest.onMouseDown, (e) => e.preventDefault())}
    >
      {styles.length > 0 && (
        <div ref={row} className="lg-formatbar__styles" role="group" aria-label={text.paragraph}>
          {styles.map((s) => (
            <button
              key={s}
              type="button"
              className={cx('lg-formatbar__style', `lg-formatbar__style--${s}`, current === s && 'is-active')}
              aria-pressed={current === s}
              disabled={disabled}
              onClick={() => run({ name: 'style', value: s })}
            >
              {text[s]}
            </button>
          ))}
        </div>
      )}
      <div className="lg-formatbar__row">
        <div className="lg-formatbar__group" role="group" aria-label={text.text}>
          {TEXT_STYLES.map((s) => (
            <button
              key={s}
              type="button"
              className={cx('lg-formatbar__button', `lg-formatbar__button--${s}`, !!format[s] && 'is-active')}
              aria-pressed={!!format[s]}
              aria-label={text[s]}
              disabled={disabled}
              onClick={() => run({ name: s, value: !format[s] })}
            >
              {TEXT_STYLE_MARKS[s]}
            </button>
          ))}
        </div>
      </div>
      {lists && (
        <div className="lg-formatbar__row">
          <div className="lg-formatbar__group lg-formatbar__group--list" role="group" aria-label={text.list}>
            {LIST_STYLES.map((s) => (
              <button
                key={s}
                type="button"
                className={cx('lg-formatbar__button', format.list === s && 'is-active')}
                aria-pressed={format.list === s}
                aria-label={text[s]}
                disabled={disabled}
                onClick={() => run({ name: 'list', value: format.list === s ? null : s })}
              >
                {s === 'bulleted' ? <IconList /> : s === 'dashed' ? <IconListDash /> : <IconListNumber />}
              </button>
            ))}
          </div>
          <div className="lg-formatbar__group lg-formatbar__group--indent" role="group" aria-label={text.indentation}>
            <button type="button" className="lg-formatbar__button" aria-label={text.outdent} disabled={disabled} onClick={() => run({ name: 'outdent' })}>
              <IconOutdent />
            </button>
            <button type="button" className="lg-formatbar__button" aria-label={text.indent} disabled={disabled} onClick={() => run({ name: 'indent' })}>
              <IconIndent />
            </button>
          </div>
        </div>
      )}
      {swatches.length > 0 && (
        <div className="lg-formatbar__colors" role="group" aria-label={text.color}>
          {swatches.map((c) => (
            <button
              key={c.value}
              type="button"
              className={cx('lg-formatbar__color', sameColor(format.color, c.value) && 'is-active')}
              style={{ '--lg-swatch': c.value } as CSSProperties}
              aria-pressed={sameColor(format.color, c.value)}
              aria-label={c.label}
              disabled={disabled}
              onClick={() => run({ name: 'color', value: c.value })}
            />
          ))}
        </div>
      )}
    </div>
  )
}
