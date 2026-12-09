import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type HTMLAttributes, type KeyboardEvent, type ReactNode, type Ref } from 'react'
import { CALL_LABELS, DIALPAD, dialKey, holdGesture, type CallLabels, type GlassOptions } from '@bitoflab/liquid-glass-core'
import { chain, useControllable, useGlass, useMergeRefs, usePress } from '../hooks'
import { IconKeypad, IconMicOff, IconPersonAdd, IconPhone, IconPhoneDown, IconSpeaker, IconVideo } from '../icons'
import { GlassSlideToConfirm } from './GlassSlideToConfirm'
import { cx } from '../util'

export interface GlassCallControlsProps extends Omit<HTMLAttributes<HTMLDivElement>, 'onChange'> {
  /** `active`: the call controls. `incoming`: Decline and Accept. */
  state?: 'active' | 'incoming'
  /** How to answer an incoming call: two buttons, or a slide to answer. */
  answer?: 'buttons' | 'slide'
  /** The caller name in the header. */
  name?: ReactNode
  /** The line under the name, such as the call time or "mobile". */
  status?: ReactNode
  /** Content in place of `name` and `status`. */
  header?: ReactNode
  labels?: Partial<CallLabels>
  /** The speaker is on. */
  speaker?: boolean
  defaultSpeaker?: boolean
  onSpeakerChange?: (on: boolean) => void
  /** The microphone is off. */
  muted?: boolean
  defaultMuted?: boolean
  onMutedChange?: (muted: boolean) => void
  /** The dial pad shows in place of the buttons. */
  keypad?: boolean
  defaultKeypad?: boolean
  onKeypadChange?: (open: boolean) => void
  /** The keys typed on the dial pad. */
  digits?: string
  defaultDigits?: string
  onDigitsChange?: (digits: string) => void
  /** End was pressed. */
  onEnd?: () => void
  onFacetime?: () => void
  /** Add Call was pressed. */
  onAdd?: () => void
  onAccept?: () => void
  onDecline?: () => void
  /** A dial pad key: a digit, `*`, `#` or `+`. */
  onDigit?: (key: string) => void
  ref?: Ref<HTMLDivElement>
}

/** A round glass button with a label under it. */
function CallButton({ label, on, tint, onClick, children }: { label: string; on?: boolean; tint?: string; onClick: () => void; children: ReactNode }) {
  // On, the glass is white, as on iOS.
  const options: GlassOptions = tint ? { material: 'tinted', tint } : on ? { material: 'tinted', tint: '#ffffff' } : { material: 'regular' }
  const glass = useGlass(options)
  const { pressed, handlers } = usePress()
  return (
    <button
      type="button"
      className={cx('lg-call__control', on && 'is-on', !!tint && 'is-tinted', pressed && 'is-pressed')}
      style={tint ? ({ '--lg-call-tint': tint } as CSSProperties) : undefined}
      aria-pressed={on}
      {...handlers}
      onClick={onClick}
    >
      <span ref={glass} className={cx('lg-call__circle lg-glass lg-interactive', pressed && 'is-pressed')} aria-hidden="true">
        {children}
      </span>
      <span className="lg-call__label">{label}</span>
    </button>
  )
}

/**
 * The controls of the iOS in-call screen: a header with the caller, and a
 * grid of round glass buttons. Keypad shows a dial pad. For an incoming call,
 * the controls are Decline and Accept, or a slide to answer.
 */
export function GlassCallControls({
  state = 'active',
  answer = 'buttons',
  name,
  status,
  header,
  labels,
  speaker: speakerProp,
  defaultSpeaker = false,
  onSpeakerChange,
  muted: mutedProp,
  defaultMuted = false,
  onMutedChange,
  keypad: keypadProp,
  defaultKeypad = false,
  onKeypadChange,
  digits: digitsProp,
  defaultDigits = '',
  onDigitsChange,
  onEnd,
  onFacetime,
  onAdd,
  onAccept,
  onDecline,
  onDigit,
  className,
  ref,
  ...rest
}: GlassCallControlsProps) {
  const text: CallLabels = { ...CALL_LABELS, ...labels }
  const [speaker, setSpeaker] = useControllable(speakerProp, defaultSpeaker, onSpeakerChange)
  const [muted, setMuted] = useControllable(mutedProp, defaultMuted, onMutedChange)
  const [keypad, setKeypad] = useControllable(keypadProp, defaultKeypad, onKeypadChange)
  const [digits, setDigits] = useControllable(digitsProp, defaultDigits, onDigitsChange)
  const dialing = state === 'active' && keypad
  const root = useRef<HTMLDivElement | null>(null)
  const refs = useMergeRefs(root, ref)
  const keyGlass = useGlass({ material: 'regular' })

  // The button that opened or closed the dial pad goes away: keep the focus in the controls.
  const focusLost = useRef(false)
  const before = useRef(dialing)
  if (before.current !== dialing) {
    before.current = dialing
    const active = typeof document === 'undefined' ? null : document.activeElement
    focusLost.current = !active || active === document.body || !!root.current?.contains(active)
  }
  useLayoutEffect(() => {
    if (!focusLost.current) return
    focusLost.current = false
    root.current?.querySelector<HTMLElement>(dialing ? '.lg-call__key' : '.lg-call__grid > .lg-call__control:last-child')?.focus()
  }, [dialing])

  // ————— Dial pad —————
  const [pressed, setPressed] = useState<string | null>(null)
  const latest = useRef(digits)
  latest.current = digits
  const press = (key: string) => {
    latest.current += key
    setDigits(latest.current)
    onDigit?.(key)
  }
  const pressRef = useRef(press)
  pressRef.current = press
  // A long press on 0 types +, as on the phone.
  const plus = useMemo(() => holdGesture(() => pressRef.current('+')), [])
  useEffect(() => plus.end, [plus])
  const flash = useRef(0)
  useEffect(() => () => clearTimeout(flash.current), [])
  const up = () => {
    setPressed(null)
    plus.end()
  }

  function keydown(e: KeyboardEvent<HTMLDivElement>) {
    if (!dialing || e.metaKey || e.ctrlKey || e.altKey) return
    if (e.key === 'Escape') {
      setKeypad(false)
      return
    }
    const key = dialKey(e.key)
    if (key === null) return
    e.preventDefault()
    setPressed(key === '+' ? '0' : key)
    clearTimeout(flash.current)
    flash.current = window.setTimeout(() => setPressed(null), 120)
    press(key)
  }

  const endButton = (
    <CallButton label={text.end} tint="#ff3b30" onClick={() => onEnd?.()}>
      <IconPhoneDown />
    </CallButton>
  )

  return (
    <div {...rest} ref={refs} className={cx('lg-call', `is-${state}`, dialing && 'is-dialing', className)} tabIndex={-1} onKeyDown={chain(rest.onKeyDown, keydown)}>
      <div className="lg-call__header">
        {dialing && digits ? (
          <div className="lg-call__digits">{digits}</div>
        ) : (
          (header ?? (
            <>
              {name != null && name !== '' && <div className="lg-call__name">{name}</div>}
              {status != null && status !== '' && <div className="lg-call__status">{status}</div>}
            </>
          ))
        )}
      </div>

      {state === 'incoming' && answer === 'slide' ? (
        <div className="lg-call__answer is-slide">
          <GlassSlideToConfirm className="lg-call__slide" label={text.slide} tint="#34c759" icon={<IconPhone />} onConfirm={() => onAccept?.()} />
        </div>
      ) : state === 'incoming' ? (
        <div className="lg-call__answer" role="group" aria-label={text.controls}>
          <CallButton label={text.decline} tint="#ff3b30" onClick={() => onDecline?.()}>
            <IconPhoneDown />
          </CallButton>
          <CallButton label={text.accept} tint="#34c759" onClick={() => onAccept?.()}>
            <IconPhone />
          </CallButton>
        </div>
      ) : (
        <div className="lg-call__grid" role="group" aria-label={text.controls}>
          {dialing ? (
            <>
              {DIALPAD.map((k) => (
                <button
                  key={k.digit}
                  ref={keyGlass}
                  type="button"
                  className={cx('lg-call__key lg-passcode__key lg-glass', pressed === k.digit && 'is-pressed')}
                  aria-label={k.digit === '0' ? '0 +' : k.digit}
                  onPointerDown={(e) => {
                    if (e.button !== 0) return
                    setPressed(k.digit)
                    if (k.digit === '0') plus.down(e.nativeEvent)
                  }}
                  onPointerMove={(e) => k.digit === '0' && plus.move(e.nativeEvent)}
                  onPointerUp={up}
                  onPointerLeave={up}
                  onPointerCancel={up}
                  onContextMenu={(e) => e.preventDefault()}
                  onClick={() => {
                    if (k.digit === '0' && plus.consumed()) return
                    press(k.digit)
                  }}
                >
                  <span className="lg-passcode__digit">{k.digit}</span>
                  {/* * and # have no letter line, so their sign is centred. */}
                  {k.digit !== '*' && k.digit !== '#' && <span className="lg-passcode__letters">{k.letters}</span>}
                </button>
              ))}
              <span className="lg-call__spacer" />
              {endButton}
              <button type="button" className="lg-call__hide" onClick={() => setKeypad(false)}>
                {text.hide}
              </button>
            </>
          ) : (
            <>
              <CallButton label={text.speaker} on={speaker} onClick={() => setSpeaker(!speaker)}>
                <IconSpeaker />
              </CallButton>
              <CallButton label={text.facetime} onClick={() => onFacetime?.()}>
                <IconVideo />
              </CallButton>
              <CallButton label={text.mute} on={muted} onClick={() => setMuted(!muted)}>
                <IconMicOff />
              </CallButton>
              <CallButton label={text.add} onClick={() => onAdd?.()}>
                <IconPersonAdd />
              </CallButton>
              {endButton}
              <CallButton label={text.keypad} onClick={() => setKeypad(true)}>
                <IconKeypad />
              </CallButton>
            </>
          )}
        </div>
      )}
    </div>
  )
}
