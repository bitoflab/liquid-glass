import { useEffect, useId, useRef, type ComponentType, type CSSProperties, type FocusEvent, type KeyboardEvent, type Ref } from 'react'
import { rovingKey, wake, type FormRule } from '@bitoflab/liquid-glass-core'
import { useFormField } from '../form'
import { useControllable, useGlass } from '../hooks'
import { IconCheck } from '../icons'
import { cx } from '../util'

/** One choice of a GlassRadioGroup. A string or a number is its own label. */
export type RadioOption =
  | string
  | number
  | {
      label: string
      value: string | number
      /** A second line under the label. */
      description?: string
      icon?: ComponentType<{ className?: string }>
      disabled?: boolean
    }

export interface GlassRadioGroupProps {
  options: RadioOption[]
  value?: string | number
  defaultValue?: string | number
  onChange?: (value: string | number) => void
  /** `list`: rows in a list section. `compact`: round radio buttons. */
  variant?: 'list' | 'compact'
  /** The direction of the compact radio buttons. */
  orientation?: 'vertical' | 'horizontal'
  /** The accessible name. The list variant also shows it as the section header. */
  label?: string
  /** Text under the list card. */
  footer?: string
  /** The colour of the check mark and of the chosen radio button. Any CSS colour. */
  tint?: string
  disabled?: boolean
  /** The key of the value in a GlassForm. */
  name?: string
  /** The rules that a GlassForm checks. The list variant shows the message under its card. */
  rules?: FormRule[]
  className?: string
}

type Item = Exclude<RadioOption, string | number>

function RadioDot({ on, tint }: { on: boolean; tint: string }) {
  const glass = useGlass(() => (on ? { material: 'tinted', tint } : { material: 'regular' }))
  return (
    <span ref={glass} className="lg-glass lg-radio__dot">
      <span className="lg-radio__inner" />
    </span>
  )
}

/**
 * A single choice in a form, as a SwiftUI Picker with the `.inline` style in
 * a Form: a card of rows, with a check mark on the chosen row. Put it in a
 * GlassList, as a section. `variant="compact"` shows round radio buttons in
 * a column or a row, for layouts that are not lists.
 *
 * The arrow keys move the choice.
 */
export function GlassRadioGroup({
  options,
  value,
  defaultValue,
  onChange,
  variant = 'list',
  orientation = 'vertical',
  label,
  footer,
  tint,
  disabled = false,
  name,
  rules,
  className,
}: GlassRadioGroupProps) {
  const [current, set] = useControllable<string | number | undefined>(value, defaultValue, onChange as (v: string | number | undefined) => void)
  const id = useId()
  const items: Item[] = options.map((o) => (typeof o === 'object' ? o : { label: String(o), value: o }))
  const index = items.findIndex((o) => o.value === current)
  const off = (i: number) => disabled || !!items[i]?.disabled
  // One radio takes the Tab key: the chosen one, else the first one that is on.
  const tabStop = index >= 0 && !off(index) ? index : items.findIndex((_, i) => !off(i))
  const root = useRef<HTMLElement | null>(null)
  const radios = () => [...(root.current?.querySelectorAll<HTMLElement>('[role="radio"]') ?? [])]
  const field = useFormField({ name, rules, value: current, el: () => root.current, focus: () => radios()[tabStop]?.focus({ preventScroll: true }) })
  // The list variant shows the message under its card. In a GlassFormField, the row shows it.
  const message = field.inRow ? '' : field.error || field.help
  // The group loses the focus when it leaves all radios.
  const focusout = (e: FocusEvent<HTMLElement>) => {
    if (!root.current?.contains(e.relatedTarget as Node | null)) field.blur()
  }
  const style = tint ? ({ '--lg-tint': tint } as CSSProperties) : undefined

  const first = useRef(true)
  useEffect(() => {
    if (first.current) first.current = false
    else wake(400)
  }, [current, tint])

  function choose(i: number) {
    if (!off(i)) set(items[i].value)
  }
  function key(e: KeyboardEvent<HTMLElement>) {
    const from = radios().indexOf(document.activeElement as HTMLElement)
    const rtl = !!root.current && getComputedStyle(root.current).direction === 'rtl'
    const i = rovingKey(items.length, from < 0 ? index : from, e.key, { axis: 'both', rtl, skip: off })
    if (i < 0) return
    e.preventDefault()
    choose(i)
    requestAnimationFrame(() => radios()[i]?.focus())
  }

  if (variant === 'list')
    return (
      <section ref={root} className={cx('lg-list-section lg-radiogroup', disabled && 'is-disabled', className)} style={style}>
        {label && (
          <div id={id} className="lg-list-section__header">
            {label}
          </div>
        )}
        <div className="lg-list-section__card" role="radiogroup"
          aria-labelledby={label ? id : undefined}
          aria-disabled={disabled || undefined}
          {...field.aria}
          onKeyDown={key}
          onBlur={focusout}
        >
          {items.map((o, i) => {
            const Icon = o.icon
            return (
              <div key={o.value} className={cx('lg-listrow is-clickable', Icon && 'has-icon', off(i) && 'is-disabled', i === index && 'is-checked')}>
                <button
                  type="button"
                  role="radio"
                  className="lg-listrow__main lg-radiogroup__option"
                  aria-checked={i === index}
                  tabIndex={i === tabStop ? 0 : -1}
                  disabled={off(i)}
                  onClick={() => choose(i)}
                >
                  {Icon && (
                    <span className="lg-listrow__icon" aria-hidden="true">
                      <Icon />
                    </span>
                  )}
                  <span className="lg-listrow__text">
                    <span className="lg-listrow__label">{o.label}</span>
                    {o.description && <span className="lg-listrow__subtitle">{o.description}</span>}
                  </span>
                  {i === index && <IconCheck className="lg-radiogroup__check" />}
                </button>
              </div>
            )
          })}
        </div>
        {message && (
          <div id={field.messageId} className={cx('lg-list-section__footer lg-radiogroup__message', !!field.error && 'is-error')} role={field.error ? 'alert' : undefined}>
            {message}
          </div>
        )}
        {footer && <div className="lg-list-section__footer">{footer}</div>}
      </section>
    )

  return (
    <div
      ref={root as Ref<HTMLDivElement>}
      className={cx('lg-radiogroup lg-radiogroup--compact', `is-${orientation}`, disabled && 'is-disabled', className)}
      style={style}
      role="radiogroup"
      aria-label={label}
      aria-disabled={disabled || undefined}
      {...field.aria}
      onKeyDown={key}
      onBlur={focusout}
    >
      {items.map((o, i) => {
        const Icon = o.icon
        return (
          <button
            key={o.value}
            type="button"
            role="radio"
            className={cx('lg-radio', i === index && 'is-on')}
            aria-checked={i === index}
            tabIndex={i === tabStop ? 0 : -1}
            disabled={off(i)}
            onClick={() => choose(i)}
          >
            <RadioDot on={i === index} tint={tint ?? '#0a84ff'} />
            {Icon && <Icon className="lg-radio__icon" />}
            <span className="lg-radio__text">
              <span className="lg-radio__label">{o.label}</span>
              {o.description && <span className="lg-radio__description">{o.description}</span>}
            </span>
          </button>
        )
      })}
    </div>
  )
}
