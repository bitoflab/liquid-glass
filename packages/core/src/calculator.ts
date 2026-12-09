/**
 * Calculator: a pure state machine with the rules of the iOS Calculator, the
 * display text and the swipe that deletes a digit.
 */

/** A binary operator. `*` is ×, `/` is ÷. */
export type CalcOperator = '+' | '-' | '*' | '/'

/**
 * One key of the calculator. `clear` is the AC / C key: C clears the entry,
 * AC clears everything. `negate` is ±.
 */
export type CalcKey = '0' | '1' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9' | '.' | CalcOperator | '=' | '%' | 'negate' | 'clear' | 'AC' | 'Backspace'

/** A pending operation: the left operand and the operator. */
export interface CalcPending {
  value: number
  op: CalcOperator
}

/** The state of the calculator. Treat it as read-only: `calcKey` returns a new state. */
export interface CalcState {
  /** The value in the display, as plain text: `'0'`, `'12.'`, `'-0.5'`, `'1.5e12'` or `'Error'`. */
  display: string
  /** True while the user types a number. */
  entering: boolean
  /** A pending + or −. */
  add: CalcPending | null
  /** A pending × or ÷. It binds before `add`. */
  mul: CalcPending | null
  /** The operator that was just pressed. It shows inverted until the next digit. */
  op: CalcOperator | null
  /** The pending operations before `op` was pressed, and its operand, so that another operator can replace it. */
  base: { add: CalcPending | null; mul: CalcPending | null; value: number } | null
  /** The last operation of `=`. A second `=` repeats it. */
  repeat: CalcPending | null
}

/** The most digits in an entry and in a result, as on iOS. */
export const CALC_DIGITS = 9

/** The state of a cleared calculator. */
export const CALC_CLEAR: CalcState = { display: '0', entering: false, add: null, mul: null, op: null, base: null, repeat: null }

/** The texts of the calculator. Replace them to translate the view. */
export interface CalculatorLabels {
  /** The accessible name of the calculator. */
  calculator: string
  allClear: string
  clear: string
  negate: string
  percent: string
  divide: string
  multiply: string
  subtract: string
  add: string
  equals: string
  decimal: string
  delete: string
  /** The display text after a division by zero. */
  error: string
}

export const CALCULATOR_LABELS: CalculatorLabels = {
  calculator: 'Calculator',
  allClear: 'All Clear',
  clear: 'Clear',
  negate: 'Plus Minus',
  percent: 'Percent',
  divide: 'Divide',
  multiply: 'Multiply',
  subtract: 'Minus',
  add: 'Plus',
  equals: 'Equals',
  decimal: 'Point',
  delete: 'Delete',
  error: 'Error',
}

/** One key of the keypad: the key, its kind, and its symbol (or null for an icon). */
export interface CalcPadKey {
  key: CalcKey
  kind: 'digit' | 'function' | 'operator'
  symbol: string | null
}

const fn = (key: CalcKey, symbol: string | null): CalcPadKey => ({ key, kind: 'function', symbol })
const dig = (key: CalcKey): CalcPadKey => ({ key, kind: 'digit', symbol: key })
const op = (key: CalcKey, symbol: string): CalcPadKey => ({ key, kind: 'operator', symbol })

/** The keypad, row by row, as on iOS 26: 5 rows of 4 keys. Backspace is at the bottom left. */
export const CALC_PAD: CalcPadKey[] = [
  fn('clear', null),
  fn('negate', null),
  fn('%', '%'),
  op('/', '÷'),
  dig('7'),
  dig('8'),
  dig('9'),
  op('*', '×'),
  dig('4'),
  dig('5'),
  dig('6'),
  op('-', '−'),
  dig('1'),
  dig('2'),
  dig('3'),
  op('+', '+'),
  { key: 'Backspace', kind: 'digit', symbol: null },
  dig('0'),
  dig('.'),
  op('=', '='),
]

const isOp = (k: string): k is CalcOperator => k === '+' || k === '-' || k === '*' || k === '/'
const high = (o: CalcOperator) => o === '*' || o === '/'
const digitCount = (s: string) => s.replace(/[^0-9]/g, '').length

function apply(a: number, o: CalcOperator, b: number): number {
  if (o === '+') return a + b
  if (o === '-') return a - b
  if (o === '*') return a * b
  return b === 0 ? NaN : a / b
}

/**
 * A number as display text: at most `CALC_DIGITS` digits, else in exponent
 * form, such as `1.2345e12`. Not a finite number gives `'Error'`.
 */
export function calcFormat(value: number): string {
  if (!Number.isFinite(value)) return 'Error'
  if (value === 0) return '0'
  const abs = Math.abs(value)
  const sign = value < 0 ? '-' : ''
  if (abs < 1e9) {
    const whole = abs < 1 ? 1 : Math.floor(Math.log10(abs)) + 1
    const fixed = abs.toFixed(Math.max(0, CALC_DIGITS - whole))
    const text = fixed.includes('.') ? fixed.replace(/\.?0+$/, '') : fixed
    // A value that rounds to 0 or to 10 digits takes the exponent form.
    if (text !== '0' && digitCount(text) <= CALC_DIGITS) return sign + text
  }
  // The exponent takes digits too: the mantissa gets the rest.
  const exp = Math.floor(Math.log10(abs))
  const room = Math.max(1, CALC_DIGITS - String(Math.abs(exp)).length - 1)
  const [m, e] = abs.toExponential(room - 1).split('e')
  const mantissa = m.includes('.') ? m.replace(/\.?0+$/, '') : m
  return `${sign}${mantissa}e${Number(e)}`
}

/** The display text as a number. `'Error'` gives NaN. */
export function calcValue(state: CalcState): number {
  return state.display === 'Error' ? NaN : Number(state.display)
}

/** The text of the AC / C key: C while there is something to clear in the display. */
export function calcClearKey(state: CalcState): 'AC' | 'C' {
  return state.display !== 'Error' && (state.entering || state.display !== '0') ? 'C' : 'AC'
}

/** Puts a value in the display, as when the app sets `v-model`. Pending operations stay. */
export function calcSet(state: CalcState, display: string): CalcState {
  const n = Number(display)
  if (display === 'Error') return { ...state, display, entering: false, op: null }
  return { ...state, display: Number.isFinite(n) ? calcFormat(n) : '0', entering: false, op: null }
}

/**
 * The state after one key, with the rules of the iOS Calculator:
 * - × and ÷ bind before + and −: `2 + 3 × 4 =` gives 14.
 * - An operator after an operator replaces it.
 * - `=` without a second operand uses the display: `5 + =` gives 10.
 * - A second `=` repeats the last operation: `5 + 3 = =` gives 11.
 * - `%` after + or − takes a percent of the left operand: `50 + 10 %` gives 5.
 *   In other cases it divides by 100.
 * - A division by zero shows `Error`. The next digit or AC clears it.
 */
export function calcKey(state: CalcState, key: CalcKey): CalcState {
  const s = state
  if (key === 'AC') return CALC_CLEAR
  if (s.display === 'Error') {
    if (/^[0-9.]$/.test(key)) return calcKey(CALC_CLEAR, key)
    return key === 'clear' ? CALC_CLEAR : s
  }
  if (/^[0-9]$/.test(key)) {
    if (!s.entering) return { ...s, display: key, entering: true, op: null, base: null }
    if (digitCount(s.display) >= CALC_DIGITS) return s
    const display = s.display === '0' ? key : s.display === '-0' ? `-${key}` : s.display + key
    return { ...s, display }
  }
  if (key === '.') {
    if (!s.entering) return { ...s, display: '0.', entering: true, op: null, base: null }
    if (s.display.includes('.') || digitCount(s.display) >= CALC_DIGITS) return s
    return { ...s, display: s.display + '.' }
  }
  if (key === 'Backspace') {
    if (!s.entering) return s
    const rest = s.display.slice(0, -1)
    return { ...s, display: rest === '' || rest === '-' ? '0' : rest }
  }
  if (key === 'clear') {
    if (calcClearKey(s) === 'AC') return CALC_CLEAR
    // C clears the entry. The pending operator shows again, and another operator can replace it.
    if (s.op) return { ...s, display: '0', entering: false }
    const base = s.mul ? { add: s.add, mul: null, value: s.mul.value } : s.add ? { add: null, mul: null, value: s.add.value } : null
    return { ...s, display: '0', entering: false, op: s.mul?.op ?? s.add?.op ?? null, base }
  }
  if (key === 'negate') {
    // After an operator, ± starts a new entry: -0.
    if (s.op) return { ...s, display: '-0', entering: true, op: null, base: null }
    const display = s.display.startsWith('-') ? s.display.slice(1) : `-${s.display}`
    return { ...s, display }
  }
  const x = calcValue(s)
  if (key === '%') {
    const pct = s.add && !s.mul ? (s.add.value * x) / 100 : x / 100
    return { ...s, display: calcFormat(pct), entering: false, op: null, base: null }
  }
  if (isOp(key)) {
    // An operator right after an operator replaces it.
    const from = s.op && s.base ? s.base : { add: s.add, mul: s.mul, value: x }
    let v = from.value
    let add = from.add
    let mul = from.mul
    if (mul) {
      v = apply(mul.value, mul.op, v)
      mul = null
    }
    if (high(key)) {
      // The pending + or − waits: × and ÷ bind first. The display shows the product so far.
      mul = { value: v, op: key }
    } else {
      if (add) v = apply(add.value, add.op, v)
      add = { value: v, op: key }
    }
    if (!Number.isFinite(v)) return { ...CALC_CLEAR, display: 'Error' }
    return { display: calcFormat(v), entering: false, add, mul, op: key, base: from, repeat: null }
  }
  if (key === '=') {
    if (!s.add && !s.mul) {
      if (!s.repeat) return { ...s, display: calcFormat(x), entering: false }
      const v = apply(x, s.repeat.op, s.repeat.value)
      if (!Number.isFinite(v)) return { ...CALC_CLEAR, display: 'Error' }
      return { ...s, display: calcFormat(v), entering: false, op: null, base: null }
    }
    // The last operator and its operand repeat on the next =.
    const last = s.mul ?? s.add!
    let v = x
    if (s.mul) v = apply(s.mul.value, s.mul.op, v)
    if (s.add) v = apply(s.add.value, s.add.op, v)
    if (!Number.isFinite(v)) return { ...CALC_CLEAR, display: 'Error' }
    return { display: calcFormat(v), entering: false, add: null, mul: null, op: null, base: null, repeat: { value: x, op: last.op } }
  }
  return s
}

/**
 * The calculator key for a keyboard key, or null. Enter and = give `=`,
 * Escape gives `AC`, and a comma is the decimal point.
 */
export function calcKeyFor(key: string): CalcKey | null {
  if (/^[0-9]$/.test(key) || isOp(key) || key === '%' || key === '.' || key === '=' || key === 'Backspace') return key as CalcKey
  if (key === ',') return '.'
  if (key === 'Enter') return '='
  if (key === 'Escape') return 'AC'
  if (key === 'Delete') return 'clear'
  if (key === 'x' || key === 'X' || key === '×') return '*'
  if (key === '÷') return '/'
  return null
}

/**
 * The display text for the screen: grouping separators in the whole part,
 * the decimal sign of `locale`, and a true minus sign. Exponent forms and
 * `Error` stay as they are.
 */
export function calcDisplay(display: string, locale?: string): string {
  if (display === 'Error' || display.includes('e')) return display.replace('-', '−')
  const parts = new Intl.NumberFormat(locale).formatToParts(-1234.5)
  const group = parts.find((p) => p.type === 'group')?.value ?? ','
  const decimal = parts.find((p) => p.type === 'decimal')?.value ?? '.'
  const neg = display.startsWith('-')
  const [whole, frac] = (neg ? display.slice(1) : display).split('.')
  const grouped = whole.replace(/\B(?=(\d{3})+(?!\d))/g, group)
  return (neg ? '−' : '') + grouped + (frac !== undefined ? decimal + frac : '')
}

/**
 * Scales the font of `text` down so that it fits the width of `box`. Sets the
 * CSS variable `--lg-calc-scale` on `box` (1 or less). Call it after each
 * change of the text, and when `box` resizes.
 */
export function fitCalcDisplay(box: HTMLElement, text: HTMLElement): void {
  box.style.setProperty('--lg-calc-scale', '1')
  const room = box.clientWidth - parseFloat(getComputedStyle(box).paddingLeft || '0') - parseFloat(getComputedStyle(box).paddingRight || '0')
  const need = text.scrollWidth
  if (need > room && need > 0) box.style.setProperty('--lg-calc-scale', String(Math.max(0.3, room / need).toFixed(3)))
}

/**
 * A horizontal swipe on `el` (40 px or more, to the left or to the right)
 * calls `onSwipe` once, as the swipe that deletes the last digit on iOS.
 * Returns a function that stops it.
 */
export function attachCalcSwipe(el: HTMLElement, onSwipe: () => void): () => void {
  let x = 0
  let y = 0
  let id = -1
  const down = (e: PointerEvent) => {
    if (e.button !== 0) return
    id = e.pointerId
    x = e.clientX
    y = e.clientY
  }
  const move = (e: PointerEvent) => {
    if (e.pointerId !== id) return
    const dx = e.clientX - x
    if (Math.abs(dx) >= 40 && Math.abs(dx) > Math.abs(e.clientY - y) * 1.5) {
      id = -1
      onSwipe()
    }
  }
  const up = () => (id = -1)
  el.addEventListener('pointerdown', down)
  el.addEventListener('pointermove', move)
  el.addEventListener('pointerup', up)
  el.addEventListener('pointercancel', up)
  return () => {
    el.removeEventListener('pointerdown', down)
    el.removeEventListener('pointermove', move)
    el.removeEventListener('pointerup', up)
    el.removeEventListener('pointercancel', up)
  }
}
