import { useEffect, useImperativeHandle, useRef, useState, type HTMLAttributes, type KeyboardEvent, type ReactNode, type Ref } from 'react'
import { KEYPAD, PASSCODE_LABELS, passcodeKey, shake, type PasscodeLabels } from '@bitoflab/liquid-glass-core'
import { chain, useControllable, useGlass } from '../hooks'
import { cx } from '../util'

export interface GlassPasscodeHandle {
  /** Shakes the dots, then clears the code. */
  reject(): Promise<void>
  clear(): void
}

export interface GlassPasscodeProps extends Omit<HTMLAttributes<HTMLDivElement>, 'title' | 'defaultValue' | 'onChange'> {
  /** The digits typed so far. */
  value?: string
  defaultValue?: string
  onChange?: (value: string) => void
  /** The number of digits. */
  length?: number
  /** The title over the dots. Defaults to `labels.title`. */
  title?: ReactNode
  labels?: Partial<PasscodeLabels>
  /**
   * Checks a full code. On false the dots shake and the code clears.
   * Without it, check the code in `onComplete` and call `reject()` on the handle.
   */
  check?: (code: string) => boolean | Promise<boolean>
  /** All digits are in. */
  onComplete?: (code: string) => void
  onCancel?: () => void
  /** Shows Cancel in the bottom-right corner while the code is empty. */
  cancellable?: boolean
  disabled?: boolean
  /** Focus the keypad on mount, so that the number keys type. */
  autoFocus?: boolean
  /** The bottom-left corner, for example an Emergency button. */
  leading?: ReactNode
  ref?: Ref<GlassPasscodeHandle>
}

/** The lock-screen passcode keypad: a title, a row of dots and round glass keys. */
export function GlassPasscode({
  value,
  defaultValue = '',
  onChange,
  length = 6,
  title,
  labels,
  check,
  onComplete,
  onCancel,
  cancellable = true,
  disabled = false,
  autoFocus = false,
  leading,
  className,
  ref,
  ...rest
}: GlassPasscodeProps) {
  const [code, setCode] = useControllable(value, defaultValue, onChange)
  const text: PasscodeLabels = { ...PASSCODE_LABELS, ...labels }
  const root = useRef<HTMLDivElement | null>(null)
  const dots = useRef<HTMLDivElement | null>(null)
  const glass = useGlass({ material: 'regular' })
  const [pressed, setPressed] = useState<string | null>(null)
  const busy = useRef(false)
  // The newest code, for input that comes before the next render.
  const latest = useRef(code)
  latest.current = code
  const flash = useRef(0)

  const update = (next: string) => {
    latest.current = next
    setCode(next)
  }
  const lock = (on: boolean) => (busy.current = on)
  async function reject() {
    lock(true)
    await shake(dots.current)
    update('')
    lock(false)
  }
  useImperativeHandle(ref, () => ({ reject, clear: () => update('') }))
  useEffect(() => {
    if (autoFocus) root.current?.focus({ preventScroll: true })
  }, [])
  useEffect(() => () => clearTimeout(flash.current), [])

  async function input(key: string) {
    if (disabled || busy.current) return
    const next = passcodeKey(latest.current, key, length)
    if (next === null || next === latest.current) return
    update(next)
    if (next.length < length) return
    onComplete?.(next)
    if (!check) return
    lock(true)
    let ok = false
    try {
      ok = await check(next)
    } catch {
      ok = false
    }
    lock(false)
    if (!ok) await reject()
  }

  function keydown(e: KeyboardEvent<HTMLDivElement>) {
    if (e.metaKey || e.ctrlKey || e.altKey) return
    if (passcodeKey('', e.key, 1) === null) return
    e.preventDefault()
    setPressed(e.key)
    clearTimeout(flash.current)
    flash.current = window.setTimeout(() => setPressed(null), 120)
    void input(e.key)
  }
  const up = () => setPressed(null)
  const keys = [...KEYPAD, null, { digit: '0', letters: '' }]

  return (
    <div {...rest} ref={root} className={cx('lg-passcode', disabled && 'is-disabled', className)} tabIndex={-1} data-autofocus={autoFocus || undefined} onKeyDown={chain(rest.onKeyDown, keydown)}>
      <h2 className="lg-passcode__title">{title ?? text.title}</h2>
      <div ref={dots} className="lg-passcode__dots" role="status" aria-label={text.entered(code.length, length)}>
        {Array.from({ length }, (_, i) => (
          <span key={i} className={cx('lg-passcode__dot', i < code.length && 'is-filled')} />
        ))}
      </div>
      <div className="lg-passcode__keys">
        {keys.map((k, i) =>
          k ? (
            <button
              key={i}
              ref={glass}
              type="button"
              className={cx('lg-passcode__key lg-glass', pressed === k.digit && 'is-pressed')}
              disabled={disabled}
              aria-label={k.digit}
              onPointerDown={(e) => e.button === 0 && !disabled && setPressed(k.digit)}
              onPointerUp={up}
              onPointerLeave={up}
              onPointerCancel={up}
              onClick={() => void input(k.digit)}
            >
              <span className="lg-passcode__digit">{k.digit}</span>
              {/* 0 has no letter line, so its digit is centred. */}
              {k.digit !== '0' && <span className="lg-passcode__letters">{k.letters}</span>}
            </button>
          ) : (
            <div key={i} className="lg-passcode__side">
              {leading}
            </div>
          ),
        )}
        <div className="lg-passcode__side">
          {/* One button for Delete and Cancel, so the focus stays when the text changes. */}
          <button
            type="button"
            className="lg-passcode__text"
            hidden={!code.length && !cancellable}
            disabled={disabled}
            onClick={() => (latest.current.length ? void input('Backspace') : onCancel?.())}
          >
            {code.length ? text.delete : text.cancel}
          </button>
        </div>
      </div>
    </div>
  )
}
