import { useCallback, useContext, useEffect, useRef, type ButtonHTMLAttributes, type CSSProperties, type ReactNode, type Ref } from 'react'
import { attachGlass, joinGroup, wake, type GlassOptions } from '@bitoflab/liquid-glass-core'
import { ButtonGroupContext, MergeContext } from '../context'
import { chain, useMergeRefs, useGlass, usePress } from '../hooks'
import { IconArrowRight } from '../icons'
import { cx } from '../util'

export interface GlassButtonProps extends Omit<ButtonHTMLAttributes<HTMLElement>, 'type'> {
  /** `glass`: clear glass. `prominent`: glass filled with the tint, for the main action. */
  variant?: 'glass' | 'prominent'
  size?: 'sm' | 'md' | 'lg'
  /** `circle` is for a single icon. */
  shape?: 'capsule' | 'circle'
  /** Tint for `prominent`. Any CSS colour. */
  tint?: string
  disabled?: boolean
  /** Renders a link when set. */
  href?: string
  target?: string
  rel?: string
  type?: 'button' | 'submit' | 'reset'
  /** Accessible name, needed for icon-only buttons. */
  label?: string
  /** A glass droplet with an arrow after the text. Same as `accessory={<IconArrowRight />}`. */
  arrow?: boolean
  /** A glass droplet after the text, with this content. A press melts it into the button. */
  accessory?: ReactNode
  ref?: Ref<HTMLElement>
}

export function GlassButton({
  variant = 'glass',
  size = 'md',
  shape = 'capsule',
  tint = '#0a84ff',
  disabled = false,
  href,
  type = 'button',
  label,
  arrow = false,
  accessory,
  ref,
  className,
  style,
  children,
  ...rest
}: GlassButtonProps) {
  // In a button group the group's capsule is the glass; the button itself stays flat.
  const flat = useContext(ButtonGroupContext)
  // In a GlassGroup the button is one member of the group's glass.
  const merging = useContext(MergeContext)
  const options: GlassOptions = variant === 'prominent' ? { material: 'tinted', tint } : { material: 'regular' }
  const latest = useRef(options)
  latest.current = options
  const read = () => latest.current

  // The accessory is a droplet beside the capsule. Both are members of one small
  // glass group on the button, so a press melts the droplet into the capsule.
  const hasAccessory = shape !== 'circle' && (arrow || accessory != null)
  const droplet = hasAccessory && !flat && !merging

  const glass = useGlass(options, !flat && !droplet)
  const group = useCallback(
    (el: HTMLElement | null) => {
      if (!el || !droplet) return
      const handle = attachGlass(el, read, { merge: () => 6 })
      return () => handle.destroy()
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [droplet],
  )
  const member = useCallback(
    (el: HTMLElement | null) => {
      if (!el || !droplet) return
      return joinGroup(el, read)
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [droplet],
  )
  const { pressed, handlers } = usePress()
  // The droplet moves on a spring: keep the glass drawing until it settles.
  useEffect(() => {
    if (droplet) wake(700)
  }, [pressed, droplet])
  useEffect(() => {
    if (droplet) wake(300)
  }, [variant, tint, droplet])
  const refs = useMergeRefs(glass, group, ref)
  const Tag = href ? 'a' : 'button'
  return (
    <Tag
      {...rest}
      ref={refs as Ref<never>}
      className={cx(
        'lg-button lg-interactive',
        flat ? 'lg-button--flat' : droplet ? 'lg-button--drop' : 'lg-glass',
        `lg-button--${variant}`,
        `lg-button--${size}`,
        `lg-button--${shape}`,
        hasAccessory && 'has-accessory',
        pressed && !disabled && 'is-pressed',
        className,
      )}
      style={variant === 'prominent' ? ({ '--lg-tint': tint, ...style } as CSSProperties) : style}
      href={href}
      type={href ? undefined : type}
      disabled={href ? undefined : disabled}
      aria-disabled={disabled || undefined}
      aria-label={label ?? rest['aria-label']}
      onPointerDown={chain(rest.onPointerDown, handlers.onPointerDown)}
      onPointerUp={chain(rest.onPointerUp, handlers.onPointerUp)}
      onPointerCancel={chain(rest.onPointerCancel, handlers.onPointerCancel)}
      onPointerLeave={chain(rest.onPointerLeave, handlers.onPointerLeave)}
    >
      <MergeContext value={false}>
        {hasAccessory ? (
          <>
            <span ref={member} className={cx('lg-button__body', droplet && 'lg-glass')}>
              <span className="lg-button__content">{children}</span>
            </span>
            <span ref={member} className={cx('lg-button__accessory', droplet && 'lg-glass')} aria-hidden="true">
              {accessory ?? <IconArrowRight />}
            </span>
          </>
        ) : (
          <span className="lg-button__content">{children}</span>
        )}
      </MergeContext>
    </Tag>
  )
}
