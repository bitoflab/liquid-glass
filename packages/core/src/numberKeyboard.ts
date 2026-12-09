/**
 * The iOS number pad: the key layouts (number, decimal, phone and custom),
 * the labels, the value after a key and the arrow keys between keys.
 */
import { KEYPAD } from './passcode'

/** `number`: digits with letters. `decimal`: a decimal sign at the bottom left. `phone`: a `+*#` key. `custom`: your extra keys and a Done key. */
export type NumberKeyboardLayout = 'number' | 'decimal' | 'phone' | 'custom'

/** One key of the number pad. */
export interface NumberKey {
  /** `char` types `value`; `delete` deletes; `layer` changes the phone keys; `blank` is an empty place. */
  kind: 'char' | 'delete' | 'layer' | 'blank'
  value: string
  /** The small text under the digit: letters, or `pause` and `wait`. */
  letters?: string
  /** The key takes two columns. */
  wide?: boolean
}

/** The texts of the number pad. Replace them to translate the pad. */
export interface NumberKeyboardLabels {
  /** The accessible name of the pad. */
  keyboard: string
  delete: string
  done: string
  /** The `+*#` key of the phone layout. */
  symbols: string
  /** The `123` key that goes back to the digits. */
  digits: string
  /** The `,` key of the phone layout: a pause in a dialled number. */
  pause: string
  /** The `;` key of the phone layout: a wait in a dialled number. */
  wait: string
}

export const NUMBER_KEYBOARD_LABELS: NumberKeyboardLabels = {
  keyboard: 'Number pad',
  delete: 'Delete',
  done: 'Done',
  symbols: 'Symbols',
  digits: 'Digits',
  pause: 'pause',
  wait: 'wait',
}

/** The decimal sign of a locale: `.` in English, `,` in German. Without a locale, the browser's. */
export function decimalSeparator(locale?: string): string {
  try {
    return new Intl.NumberFormat(locale).formatToParts(1.5).find((p) => p.type === 'decimal')?.value ?? '.'
  } catch {
    return '.'
  }
}

/** The ten digits in a random order, for a PIN pad that hides the position of each digit. */
export function shuffleDigits(random: () => number = Math.random): string[] {
  const d = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0']
  for (let i = d.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1))
    ;[d[i], d[j]] = [d[j], d[i]]
  }
  return d
}

export interface NumberKeysOptions {
  /** The key or keys at the bottom left. `decimal` defaults to `separator`. `custom` takes up to two keys. */
  extraKey?: string | string[]
  /** The decimal sign of the `decimal` layout. */
  separator?: string
  /** The phone layout shows its symbols in place of the digits. */
  symbols?: boolean
  /** The order of the ten digits: 1 to 9 go in rows of three, the tenth digit goes in the bottom row. */
  order?: string[]
  /** Show the letters under the digits. */
  letters?: boolean
}

const PHONE_SYMBOLS: NumberKey[][] = [
  [
    { kind: 'char', value: '(' },
    { kind: 'char', value: '/' },
    { kind: 'char', value: ')' },
  ],
  [
    { kind: 'char', value: '-' },
    { kind: 'char', value: ',', letters: 'pause' },
    { kind: 'char', value: '.' },
  ],
  [
    { kind: 'char', value: '*' },
    { kind: 'char', value: ';', letters: 'wait' },
    { kind: 'char', value: '#' },
  ],
]

/**
 * The rows of keys of a layout, three keys in a row. The `custom` layout has
 * no delete key here: it is in the side column, over the Done key.
 */
export function numberKeys(layout: NumberKeyboardLayout, o: NumberKeysOptions = {}): NumberKey[][] {
  const order = o.order?.length === 10 ? o.order : ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0']
  const letters = o.letters ?? layout !== 'custom'
  const letterOf = (digit: string) => (letters ? (KEYPAD.find((k) => k.digit === digit)?.letters ?? '') : '')
  const digit = (d: string, wide = false): NumberKey => ({ kind: 'char', value: d, letters: letterOf(d), ...(wide ? { wide } : {}) })
  const extras = (Array.isArray(o.extraKey) ? o.extraKey : o.extraKey ? [o.extraKey] : []).filter(Boolean)
  const del: NumberKey = { kind: 'delete', value: 'delete' }
  const blank: NumberKey = { kind: 'blank', value: '' }
  const last = order[9]

  if (layout === 'phone' && o.symbols) return [...PHONE_SYMBOLS.map((r) => r.map((k) => ({ ...k }))), [{ kind: 'layer', value: 'digits' }, { kind: 'char', value: '+' }, del]]
  const rows = [0, 1, 2].map((r) => order.slice(r * 3, r * 3 + 3).map((d) => digit(d)))
  if (layout === 'phone') rows.push([{ kind: 'layer', value: 'symbols' }, digit(last), del])
  else if (layout === 'custom') {
    if (extras.length >= 2) rows.push([{ kind: 'char', value: extras[0] }, digit(last), { kind: 'char', value: extras[1] }])
    else if (extras.length === 1) rows.push([digit(last, true), { kind: 'char', value: extras[0] }])
    else rows.push([digit(last, true)])
  } else {
    const extra = extras[0] ?? (layout === 'decimal' ? (o.separator ?? '.') : '')
    rows.push([extra ? { kind: 'char', value: extra } : blank, digit(last), del])
  }
  return rows
}

/** The value after a key: `delete` removes the last character, any other key adds its text up to `maxlength` characters. */
export function numberKeyValue(value: string, key: string, maxlength = Infinity): string {
  if (key === 'delete') return [...value].slice(0, -1).join('')
  return [...value].length + [...key].length <= maxlength ? value + key : value
}

/**
 * The key that an arrow key, Home or End goes to, as `[row, column]` in `rows`.
 * Up and Down go to the key in the same column, or the last key of a shorter row.
 * Blank keys are skipped. Returns null for other keys.
 */
export function numberKeyMove(rows: NumberKey[][], row: number, column: number, key: string, rtl = false): [number, number] | null {
  const open = (r: number, c: number) => !!rows[r]?.[c] && rows[r][c].kind !== 'blank'
  if (key === 'Home' || key === 'End') {
    const all = rows.flatMap((keys, r) => keys.map((_, c) => [r, c] as [number, number])).filter(([r, c]) => open(r, c))
    return (key === 'Home' ? all[0] : all[all.length - 1]) ?? null
  }
  const dx = key === 'ArrowRight' ? (rtl ? -1 : 1) : key === 'ArrowLeft' ? (rtl ? 1 : -1) : 0
  const dy = key === 'ArrowDown' ? 1 : key === 'ArrowUp' ? -1 : 0
  if (!dx && !dy) return null
  if (dx) {
    for (let c = column + dx; c >= 0 && c < (rows[row]?.length ?? 0); c += dx) if (open(row, c)) return [row, c]
    return [row, column]
  }
  for (let r = row + dy; r >= 0 && r < rows.length; r += dy) {
    const c = Math.min(column, rows[r].length - 1)
    if (open(r, c)) return [r, c]
  }
  return [row, column]
}
