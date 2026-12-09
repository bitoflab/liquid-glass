/**
 * The on-screen keyboard of iOS: the key layouts, the labels, the shift
 * rules, the text edits in a bound field and the press logic. The Vue and
 * React components only draw the state that `createKeyboard` gives them.
 */
import { isTextEntry, type FieldTarget } from './keyboard'

/** The key set on screen: letters, numbers (123) or symbols (#+=). */
export type KeyboardLayer = 'letters' | 'numbers' | 'symbols'
/** Off; on for the next letter (`once`); on until the next tap (`lock`, Caps Lock). */
export type ShiftState = 'off' | 'once' | 'lock'
/** The label of the return key. `return` shows the return arrow. */
export type ReturnKeyType = 'return' | 'go' | 'search' | 'send' | 'done'
/** The key between the layer key and the space bar. `none` removes it. */
export type KeyboardSwitcher = 'emoji' | 'globe' | 'none'

/** One key of the keyboard. */
export interface KeyboardKey {
  kind: 'char' | 'shift' | 'delete' | 'layer' | 'switcher' | 'space' | 'return'
  /** The character of a `char` key. The layer that a `layer` key opens. */
  value: string
  /** The text on a `layer` key, such as 123. */
  text?: string
  /** A wider punctuation key, as in the third row of 123 and #+=. */
  wide?: boolean
}

/** The texts of the keyboard. Replace them to translate the keyboard. */
export interface KeyboardLabels {
  /** The accessible name of the keyboard. */
  keyboard: string
  shift: string
  capsLock: string
  delete: string
  space: string
  /** The accessible names of the layer keys. */
  numbers: string
  symbols: string
  letters: string
  emoji: string
  globe: string
  /** The return key texts, by `returnKey`. */
  return: string
  go: string
  search: string
  send: string
  done: string
}

export const KEYBOARD_LABELS: KeyboardLabels = {
  keyboard: 'Keyboard',
  shift: 'Shift',
  capsLock: 'Caps Lock',
  delete: 'Delete',
  space: 'space',
  numbers: 'Numbers',
  symbols: 'Symbols',
  letters: 'Letters',
  emoji: 'Emoji',
  globe: 'Next keyboard',
  return: 'return',
  go: 'go',
  search: 'search',
  send: 'send',
  done: 'done',
}

const chars = (s: string): KeyboardKey[] => [...s].map((value) => ({ kind: 'char', value }))
const wide = (s: string): KeyboardKey[] => [...s].map((value) => ({ kind: 'char', value, wide: true }))
const layer = (value: KeyboardLayer, text: string): KeyboardKey => ({ kind: 'layer', value, text })
const DELETE: KeyboardKey = { kind: 'delete', value: '' }

/** The first three rows of each layer, as on an English iPhone keyboard. */
export const KEYBOARD_ROWS: Record<KeyboardLayer, KeyboardKey[][]> = {
  letters: [chars('qwertyuiop'), chars('asdfghjkl'), [{ kind: 'shift', value: '' }, ...chars('zxcvbnm'), DELETE]],
  numbers: [chars('1234567890'), chars('-/:;()$&@"'), [layer('symbols', '#+='), ...wide(".,?!'"), DELETE]],
  symbols: [chars('[]{}#%^*+='), chars('_\\|~<>€£¥•'), [layer('numbers', '123'), ...wide(".,?!'"), DELETE]],
}

/** All rows of a layer: the three rows of `KEYBOARD_ROWS` and the bottom row. */
export function keyboardRows(name: KeyboardLayer, switcher: KeyboardSwitcher = 'emoji'): KeyboardKey[][] {
  const bottom: KeyboardKey[] = [name === 'letters' ? layer('numbers', '123') : layer('letters', 'ABC')]
  if (switcher !== 'none') bottom.push({ kind: 'switcher', value: switcher })
  bottom.push({ kind: 'space', value: ' ' }, { kind: 'return', value: '\n' })
  return [...KEYBOARD_ROWS[name], bottom]
}

/** The character that a key types: a capital letter while shift is on. */
export function keyChar(key: KeyboardKey, shift: ShiftState): string {
  return shift === 'off' ? key.value : key.value.toUpperCase()
}

/**
 * The shift state after a tap on shift. `double` is true for the second tap
 * of a double tap: it turns on Caps Lock.
 */
export function nextShift(shift: ShiftState, double: boolean): ShiftState {
  if (shift === 'lock') return 'off'
  if (double) return 'lock'
  return shift === 'off' ? 'once' : 'off'
}

/** True when the text before the caret ends a sentence, so the next letter is a capital. */
export function startsSentence(before: string): boolean {
  return before.trim() === '' || /(\n|[.!?]\s+)$/.test(before)
}

/**
 * True when a field takes a capital at the start of a sentence. An email, URL or
 * password input does not, and neither does a field with `autocapitalize="off"` or `"none"`.
 */
export function capitalizes(field: HTMLElement): boolean {
  const attr = field.getAttribute('autocapitalize')
  if (attr === 'off' || attr === 'none') return false
  return !(field instanceof HTMLInputElement && ['email', 'url', 'password'].includes(field.type))
}

/**
 * The field that the keyboard types into. It is the focused field in `target`.
 * Without one, it is `target` itself when `target` is a field (or selects one).
 * Without `target`, the keyboard types into no field.
 */
export function keyboardField(target: FieldTarget, focused: HTMLElement | null): HTMLElement | null {
  if (!target || typeof document === 'undefined') return null
  if (focused) return focused
  const el = typeof target === 'string' ? document.querySelector(target) : target
  return isTextEntry(el) ? el : null
}

type TextControl = HTMLInputElement | HTMLTextAreaElement
const isControl = (el: Element): el is TextControl => el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement

function range(el: TextControl): [number, number] {
  // Some input types (email, number) have no selection.
  try {
    if (el.selectionStart !== null) return [el.selectionStart, el.selectionEnd ?? el.selectionStart]
  } catch {
    /* no selection API */
  }
  return [el.value.length, el.value.length]
}

function edit(el: TextControl, start: number, end: number, text: string, inputType: string) {
  try {
    el.setRangeText(text, start, end, 'end')
  } catch {
    // The prototype setter: frameworks that watch `value` still see a change.
    const proto = el instanceof HTMLInputElement ? HTMLInputElement.prototype : HTMLTextAreaElement.prototype
    Object.getOwnPropertyDescriptor(proto, 'value')?.set?.call(el, el.value.slice(0, start) + text + el.value.slice(end))
  }
  el.dispatchEvent(new InputEvent('input', { bubbles: true, inputType, data: text || null }))
}

/** Editable content takes commands only while it has focus. */
function focusEditable(el: HTMLElement) {
  if (!el.contains(document.activeElement)) el.focus({ preventScroll: true })
}

/**
 * Types `text` at the caret of a field (an input, a textarea or editable content),
 * in place of the selected text. Fires an `input` event, as typing does.
 * A line break does not go into a one-line input. Keeps `maxlength`.
 */
export function insertText(field: HTMLElement, text: string): void {
  if (isControl(field)) {
    if (field.readOnly || field.disabled) return
    if (field instanceof HTMLInputElement && text === '\n') return
    const [start, end] = range(field)
    if (field.maxLength >= 0 && field.value.length - (end - start) + text.length > field.maxLength) return
    edit(field, start, end, text, text === '\n' ? 'insertLineBreak' : 'insertText')
  } else if (field.isContentEditable) {
    focusEditable(field)
    document.execCommand(text === '\n' ? 'insertParagraph' : 'insertText', false, text)
  }
}

/** Deletes the selected text, or the character before the caret. Fires an `input` event. */
export function deleteBackward(field: HTMLElement): void {
  if (isControl(field)) {
    if (field.readOnly || field.disabled) return
    const [start, end] = range(field)
    if (start !== end) return edit(field, start, end, '', 'deleteContentBackward')
    if (start === 0) return
    // An emoji or another character outside the BMP is two code units.
    const low = /[\uDC00-\uDFFF]/.test(field.value[start - 1]) && start > 1 && /[\uD800-\uDBFF]/.test(field.value[start - 2])
    edit(field, start - (low ? 2 : 1), end, '', 'deleteContentBackward')
  } else if (field.isContentEditable) {
    focusEditable(field)
    document.execCommand('delete')
  }
}

/** The text of a field from its start to the caret. */
export function textBeforeCaret(field: HTMLElement): string {
  if (isControl(field)) return field.value.slice(0, range(field)[0])
  const sel = document.getSelection()
  if (!sel?.rangeCount || !field.contains(sel.anchorNode)) return ''
  const r = sel.getRangeAt(0).cloneRange()
  r.setStart(field, 0)
  return r.toString()
}

/** The key element nearest to a point. A press in the space between keys goes to the nearest key, as on iOS. */
export function nearestKey(root: Element, x: number, y: number): HTMLElement | null {
  let best: HTMLElement | null = null
  let bestD = Infinity
  for (const el of root.querySelectorAll<HTMLElement>('[data-key]')) {
    const r = el.getBoundingClientRect()
    const dx = Math.max(r.left - x, 0, x - r.right)
    const dy = Math.max(r.top - y, 0, y - r.bottom)
    const d = dx * dx + dy * dy
    if (d < bestD) {
      bestD = d
      best = el
    }
  }
  return best
}

/** The pop-up over a pressed character key. The box of the key is in px from the top-left corner of the keyboard. */
export interface KeyPreview {
  text: string
  x: number
  y: number
  width: number
  height: number
}

/** What the keyboard shows. */
export interface KeyboardState {
  layer: KeyboardLayer
  shift: ShiftState
  /** The id (`row-column`) of the pressed key. */
  pressed: string | null
  preview: KeyPreview | null
  /** The id of the key that Tab goes to. */
  focus: string
}

export interface KeyboardOptions {
  root(): HTMLElement | null
  switcher(): KeyboardSwitcher
  returnKey(): ReturnKeyType
  /** The field to type into, or null. */
  field(): HTMLElement | null
  autoCapitalize(): boolean
  preview(): boolean
  disabled(): boolean
  /** The state changed: draw it again. */
  change(state: KeyboardState): void
  input(text: string): void
  delete(): void
  return(): void
  switch(): void
}

export interface KeyboardController {
  readonly state: KeyboardState
  /** Pointer events on the keyboard element. */
  down(e: PointerEvent): void
  move(e: PointerEvent): void
  up(e: PointerEvent): void
  cancel(e: PointerEvent): void
  /** A click on a key from a keyboard or assistive technology. Pointer clicks are ignored. */
  click(e: MouseEvent): void
  /** The arrow keys, Home and End move the focus between keys. */
  keydown(e: KeyboardEvent): void
  /** A key got the focus: Tab comes back to it. */
  focusin(e: FocusEvent): void
  /** Sets shift from the text before the caret of the field. */
  sync(): void
  destroy(): void
}

const DOUBLE_TAP = 320
const REPEAT_DELAY = 450
const REPEAT_EVERY = 80

/** The press logic of the on-screen keyboard. The keys must carry `data-key="row-column"`. */
export function createKeyboard(o: KeyboardOptions): KeyboardController {
  let state: KeyboardState = { layer: 'letters', shift: 'off', pressed: null, preview: null, focus: '0-0' }
  /** The press in progress: its pointer, its key and the layer before a layer key slide. */
  let press: { pointer: number; id: string; origin: KeyboardKey['kind']; from: KeyboardLayer | null } | null = null
  let lastShift = 0
  let repeat = 0

  const set = (patch: Partial<KeyboardState>) => {
    state = { ...state, ...patch }
    o.change(state)
  }
  const keyOf = (id: string | null | undefined): KeyboardKey | undefined => {
    if (!id) return undefined
    const [r, c] = id.split('-').map(Number)
    return keyboardRows(state.layer, o.switcher())[r]?.[c]
  }
  const stopRepeat = () => {
    clearTimeout(repeat)
    clearInterval(repeat)
    repeat = 0
  }

  function autoShift() {
    const f = o.field()
    if (!f || !o.autoCapitalize() || state.layer !== 'letters' || state.shift === 'lock') return
    const shift = capitalizes(f) && startsSentence(textBeforeCaret(f)) ? 'once' : 'off'
    if (shift !== state.shift) set({ shift })
  }
  function type(text: string) {
    o.input(text)
    const f = o.field()
    if (f) insertText(f, text)
  }
  function erase() {
    o.delete()
    const f = o.field()
    if (f) deleteBackward(f)
    autoShift()
  }
  function tapShift() {
    const now = Date.now()
    const double = now - lastShift < DOUBLE_TAP
    lastShift = double ? 0 : now
    set({ shift: nextShift(state.shift, double) })
  }
  function setLayer(layer: KeyboardLayer) {
    set({ layer, shift: 'off' })
    autoShift()
  }
  /** Runs a key that acts on release: a character, space, return or the switcher. */
  function act(key: KeyboardKey) {
    if (key.kind === 'char') {
      type(keyChar(key, state.layer === 'letters' ? state.shift : 'off'))
      if (state.shift === 'once') set({ shift: 'off' })
    } else if (key.kind === 'space') {
      type(' ')
      if (state.layer !== 'letters') return setLayer('letters')
    } else if (key.kind === 'return') {
      const f = o.field()
      if (f && o.returnKey() === 'return' && !(f instanceof HTMLInputElement)) insertText(f, '\n')
      o.return()
    } else if (key.kind === 'switcher') {
      o.switch()
      return
    }
    autoShift()
  }
  function previewOf(el: HTMLElement, key: KeyboardKey | undefined): KeyPreview | null {
    const root = o.root()
    if (!root || !key || key.kind !== 'char' || !o.preview()) return null
    const r = el.getBoundingClientRect()
    const b = root.getBoundingClientRect()
    return { text: keyChar(key, state.layer === 'letters' ? state.shift : 'off'), x: r.left - b.left, y: r.top - b.top, width: r.width, height: r.height }
  }
  function commit() {
    stopRepeat()
    const p = press
    press = null
    if (!p) return
    const key = keyOf(p.id)
    if (key && p.origin !== 'shift' && p.origin !== 'delete' && key.kind !== 'layer' && key.kind !== 'shift' && key.kind !== 'delete') {
      act(key)
      // A slide from 123 to a character types it and goes back, as on iOS.
      if (p.from && key.kind === 'char') setLayer(p.from)
    }
    set({ pressed: null, preview: null })
  }

  return {
    get state() {
      return state
    },
    down(e) {
      const root = o.root()
      if (!root || o.disabled() || e.button !== 0) return
      // Keep the focus (and the caret) in the text field.
      e.preventDefault()
      const el = nearestKey(root, e.clientX, e.clientY)
      const id = el?.dataset.key
      const key = keyOf(id)
      if (!el || !id || !key) return
      // A second finger types the first key, as fast typing does on iOS.
      if (press) commit()
      try {
        root.setPointerCapture(e.pointerId)
      } catch {
        /* synthetic pointer */
      }
      press = { pointer: e.pointerId, id, origin: key.kind, from: null }
      if (key.kind === 'shift') tapShift()
      else if (key.kind === 'delete') {
        erase()
        repeat = window.setTimeout(() => (repeat = window.setInterval(erase, REPEAT_EVERY)), REPEAT_DELAY)
      } else if (key.kind === 'layer') {
        press.from = state.layer
        setLayer(key.value as KeyboardLayer)
      }
      set({ pressed: id, preview: previewOf(el, keyOf(id)) })
    },
    move(e) {
      const root = o.root()
      if (!root || !press || e.pointerId !== press.pointer) return
      if (press.origin === 'shift' || press.origin === 'delete') return
      const el = nearestKey(root, e.clientX, e.clientY)
      const id = el?.dataset.key
      if (!el || !id || id === press.id) return
      press.id = id
      set({ pressed: id, preview: previewOf(el, keyOf(id)) })
    },
    up(e) {
      if (press && e.pointerId === press.pointer) commit()
    },
    cancel(e) {
      if (!press || e.pointerId !== press.pointer) return
      stopRepeat()
      press = null
      set({ pressed: null, preview: null })
    },
    click(e) {
      if (e.detail !== 0 || o.disabled()) return
      const id = (e.target as Element | null)?.closest<HTMLElement>('[data-key]')?.dataset.key
      const key = keyOf(id)
      if (!key) return
      if (key.kind === 'shift') tapShift()
      else if (key.kind === 'delete') erase()
      else if (key.kind === 'layer') setLayer(key.value as KeyboardLayer)
      else act(key)
    },
    keydown(e) {
      const root = o.root()
      const el = (e.target as Element | null)?.closest<HTMLElement>('[data-key]')
      if (!root || !el?.dataset.key) return
      const rows = [...root.querySelectorAll<HTMLElement>('.lg-keyboard__row')].map((r) => [...r.querySelectorAll<HTMLElement>('[data-key]')])
      const r = rows.findIndex((row) => row.includes(el))
      const c = rows[r]?.indexOf(el) ?? -1
      if (c < 0) return
      let next: HTMLElement | undefined
      if (e.key === 'ArrowLeft') next = rows[r][c - 1]
      else if (e.key === 'ArrowRight') next = rows[r][c + 1]
      else if (e.key === 'Home') next = rows[r][0]
      else if (e.key === 'End') next = rows[r][rows[r].length - 1]
      else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
        // The key in the next row whose centre is nearest.
        const row = rows[r + (e.key === 'ArrowUp' ? -1 : 1)]
        const box = el.getBoundingClientRect()
        const mid = box.left + box.width / 2
        const dist = (k: HTMLElement) => {
          const b = k.getBoundingClientRect()
          return Math.abs(b.left + b.width / 2 - mid)
        }
        next = row?.reduce((a, k) => (dist(k) < dist(a) ? k : a), row[0])
      } else return
      e.preventDefault()
      next?.focus()
    },
    focusin(e) {
      const id = (e.target as Element | null)?.closest<HTMLElement>('[data-key]')?.dataset.key
      if (id && id !== state.focus) set({ focus: id })
    },
    sync: autoShift,
    destroy: stopRepeat,
  }
}

/** The id of the key that Tab goes to: `focus` while the layer has that key, else the first key. */
export function tabKey(rows: KeyboardKey[][], focus: string): string {
  const [r, c] = focus.split('-').map(Number)
  return rows[r]?.[c] ? focus : '0-0'
}
