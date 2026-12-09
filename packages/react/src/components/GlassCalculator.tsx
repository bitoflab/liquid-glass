import { useEffect, useImperativeHandle, useRef, useState, type CSSProperties, type HTMLAttributes, type KeyboardEvent, type Ref } from 'react'
import {
  CALC_CLEAR,
  CALC_PAD,
  CALCULATOR_LABELS,
  attachCalcSwipe,
  calcClearKey,
  calcDisplay,
  calcKey,
  calcKeyFor,
  calcSet,
  fitCalcDisplay,
  type CalcKey,
  type CalcPadKey,
  type CalcState,
  type CalculatorLabels,
  wake,
} from '@bitoflab/liquid-glass-core'
import { chain, useControllable, useGlass, useIsoLayoutEffect } from '../hooks'
import { IconDeleteLeft, IconPlusMinus } from '../icons'
import { cx } from '../util'

export interface GlassCalculatorHandle {
  /** Presses one key, as a click on it does. */
  press(key: CalcKey): void
}

export interface GlassCalculatorProps extends Omit<HTMLAttributes<HTMLDivElement>, 'defaultValue' | 'onChange'> {
  /** The display value, as plain text: `'0'`, `'12.5'`, `'1.5e12'` or `'Error'`. */
  value?: string
  defaultValue?: string
  onChange?: (value: string) => void
  /** The locale of the grouping separator and the decimal sign. Defaults to the browser locale. */
  locale?: string
  /** The colour of the operator keys. Any CSS colour. */
  tint?: string
  labels?: Partial<CalculatorLabels>
  /** Focus the calculator on mount, so that the keyboard types. */
  autoFocus?: boolean
  ref?: Ref<GlassCalculatorHandle>
}

const isOperator = (k: CalcPadKey) => k.kind === 'operator' && k.key !== '='

interface KeyProps {
  k: CalcPadKey
  active: boolean
  pressed: boolean
  name: string
  tint: string
  /** The text of the AC / C key. */
  clear: string
  onPress: () => void
  onDown: () => void
  onUp: () => void
}

/** One round glass key. Each key has its own glass, so that the operator glass can invert. */
function CalcKeyButton({ k, active, pressed, name, tint, clear, onPress, onDown, onUp }: KeyProps) {
  const glass = useGlass(() => (k.kind === 'operator' ? { material: 'tinted', tint: active ? '#ffffff' : tint } : { material: 'regular', tint: k.kind === 'function' ? '#8e8e93' : undefined }))
  return (
    <button
      ref={glass}
      type="button"
      data-key={k.key}
      className={cx('lg-calc__key lg-glass', `lg-calc__key--${k.kind}`, active && 'is-active', pressed && 'is-pressed')}
      aria-label={name}
      aria-pressed={isOperator(k) ? active : undefined}
      onPointerDown={(e) => e.button === 0 && onDown()}
      onPointerUp={onUp}
      onPointerLeave={onUp}
      onPointerCancel={onUp}
      onClick={onPress}
    >
      {k.key === 'clear' ? (
        <span className="lg-calc__symbol lg-calc__symbol--text">{clear}</span>
      ) : (
        <span className="lg-calc__symbol">{k.key === 'negate' ? <IconPlusMinus /> : k.key === 'Backspace' ? <IconDeleteLeft /> : k.symbol}</span>
      )}
    </button>
  )
}

/**
 * The iOS 26 Calculator: a display and round glass keys. × and ÷ bind before
 * + and −, a second = repeats the last operation, and the active operator
 * shows inverted until the next digit. A swipe to the side on the display
 * deletes the last digit. The display font shrinks to fit.
 */
export function GlassCalculator({ value, defaultValue = '0', onChange, locale, tint = '#ff9f0a', labels, autoFocus = false, className, style, ref, ...rest }: GlassCalculatorProps) {
  const [display, setDisplay] = useControllable(value, defaultValue, onChange)
  const text: CalculatorLabels = { ...CALCULATOR_LABELS, ...labels }
  const [state, setState] = useState<CalcState>(() => (display && display !== '0' ? calcSet(CALC_CLEAR, display) : CALC_CLEAR))
  // The newest state, for presses that come before the next render.
  const latest = useRef(state)
  latest.current = state
  // A display value from the parent puts that value in the display.
  if (display !== state.display) {
    const next = calcSet(state, display ?? '0')
    latest.current = next
    setState(next)
  }

  function press(key: CalcKey) {
    const next = calcKey(latest.current, key)
    if (next === latest.current) return
    latest.current = next
    setState(next)
    setDisplay(next.display)
  }
  const pressRef = useRef(press)
  pressRef.current = press
  useImperativeHandle(ref, () => ({ press: (k) => pressRef.current(k) }))

  // The operator glass reads `active` on each frame: wake it when the active operator changes.
  useEffect(() => wake(300), [state.op])

  const shown = state.display === 'Error' ? text.error : calcDisplay(state.display, locale)
  const clearKey = calcClearKey(state)
  function name(k: CalcPadKey): string {
    const names: Partial<Record<CalcKey, string>> = {
      clear: clearKey === 'AC' ? text.allClear : text.clear,
      negate: text.negate,
      '%': text.percent,
      '/': text.divide,
      '*': text.multiply,
      '-': text.subtract,
      '+': text.add,
      '=': text.equals,
      '.': text.decimal,
      Backspace: text.delete,
    }
    return names[k.key] ?? k.key
  }

  // ————— Display: fit and swipe —————
  const root = useRef<HTMLDivElement | null>(null)
  const box = useRef<HTMLDivElement | null>(null)
  const valueEl = useRef<HTMLSpanElement | null>(null)
  const fit = () => {
    if (box.current && valueEl.current) fitCalcDisplay(box.current, valueEl.current)
  }
  useIsoLayoutEffect(fit, [shown])
  useEffect(() => {
    const el = box.current
    if (!el) return
    const stop = attachCalcSwipe(el, () => pressRef.current('Backspace'))
    const ro = new ResizeObserver(() => box.current && valueEl.current && fitCalcDisplay(box.current, valueEl.current))
    ro.observe(el)
    if (autoFocus) root.current?.focus({ preventScroll: true })
    return () => {
      stop()
      ro.disconnect()
    }
  }, [])

  // ————— Keyboard and press flash —————
  const [pressed, setPressed] = useState<CalcKey | null>(null)
  const flash = useRef(0)
  useEffect(() => () => clearTimeout(flash.current), [])
  function keydown(e: KeyboardEvent<HTMLDivElement>) {
    if (e.metaKey || e.ctrlKey || e.altKey) return
    // Enter and Space on a focused key press that key: leave them to the button.
    if ((e.key === 'Enter' || e.key === ' ') && (e.target as Element).closest('button')) return
    const key = calcKeyFor(e.key)
    if (!key) return
    e.preventDefault()
    // Escape (AC) lights the AC / C key.
    setPressed(key === 'AC' ? 'clear' : key)
    clearTimeout(flash.current)
    flash.current = window.setTimeout(() => setPressed(null), 120)
    press(key)
  }
  const up = () => setPressed(null)

  return (
    <div
      {...rest}
      ref={root}
      className={cx('lg-calc', className)}
      style={{ '--lg-calc-tint': tint, ...style } as CSSProperties}
      role="group"
      aria-label={text.calculator}
      tabIndex={-1}
      data-autofocus={autoFocus || undefined}
      onKeyDown={chain(rest.onKeyDown, keydown)}
    >
      <div ref={box} className={cx('lg-calc__display', state.display === 'Error' && 'is-error')} role="status" aria-atomic="true">
        <span ref={valueEl} className="lg-calc__value">
          {shown}
        </span>
      </div>
      <div className="lg-calc__keys">
        {CALC_PAD.map((k) => {
          const active = isOperator(k) && state.op === k.key
          return (
            <CalcKeyButton
              key={k.key}
              k={k}
              active={active}
              pressed={pressed === k.key}
              name={name(k)}
              tint={tint}
              clear={clearKey}
              onPress={() => press(k.key)}
              onDown={() => setPressed(k.key)}
              onUp={up}
            />
          )
        })}
      </div>
    </div>
  )
}
