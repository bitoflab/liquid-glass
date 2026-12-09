import { type AnchorHTMLAttributes, type CSSProperties, type MouseEvent, type ReactNode, type Ref } from 'react'
import type { BarButtonType } from '@bitoflab/liquid-glass-core'
import { chain, usePress } from '../hooks'
import { cx } from '../util'
import { GlassProgress } from './GlassProgress'
import { ItemIcon, type ItemIconValue } from './ItemIcon'

export interface GlassActionBarButtonProps extends Omit<AnchorHTMLAttributes<HTMLElement>, 'onClick' | 'type'> {
  text?: ReactNode
  /** The colour type. */
  type?: BarButtonType
  /** The fill. Any CSS colour or gradient. It replaces the colour of `type`. */
  tint?: string
  /** An icon before the text: an icon component, the name of a built-in icon, the URL of a picture, or a node. */
  icon?: ItemIconValue
  disabled?: boolean
  /** Shows a spinner in place of the text, and ignores clicks. */
  loading?: boolean
  /** Renders a link. */
  href?: string
  target?: string
  onClick?: (event: MouseEvent<HTMLElement>) => void
  /** Content in place of `text`. */
  children?: ReactNode
  ref?: Ref<HTMLElement>
}

/**
 * A big button of a GlassActionBar, such as Add to Cart or Buy Now. Buttons
 * that come one after the other join as one split capsule: the first and the
 * last button have the round outer ends. It is a link with `href`, else a
 * button.
 */
export function GlassActionBarButton({ text, type = 'primary', tint, icon, disabled = false, loading = false, href, target, className, style, onClick, children, ref, ...rest }: GlassActionBarButtonProps) {
  const { pressed, handlers } = usePress()
  const Tag = (href ? 'a' : 'button') as 'a'

  return (
    <Tag
      {...rest}
      ref={ref as Ref<HTMLAnchorElement>}
      className={cx(
        'lg-actionbar__button',
        `lg-actionbar__button--${type}`,
        !!tint && 'is-tinted',
        pressed && !disabled && !loading && 'is-pressed',
        loading && 'is-loading',
        disabled && 'is-disabled',
        className,
      )}
      style={{ '--lg-actionbar-tint': tint, ...style } as CSSProperties}
      href={disabled ? undefined : href}
      target={href ? target : undefined}
      {...(href ? {} : { type: 'button', disabled: disabled || undefined })}
      aria-disabled={href && disabled ? true : undefined}
      role={href && disabled ? 'link' : undefined}
      aria-busy={loading || undefined}
      onPointerDown={chain(rest.onPointerDown, handlers.onPointerDown)}
      onPointerUp={chain(rest.onPointerUp, handlers.onPointerUp)}
      onPointerCancel={chain(rest.onPointerCancel, handlers.onPointerCancel)}
      onPointerLeave={chain(rest.onPointerLeave, handlers.onPointerLeave)}
      onClick={(e) => {
        if (disabled || loading) e.preventDefault()
        else onClick?.(e)
      }}
    >
      {loading && <GlassProgress className="lg-actionbar__spinner" />}
      <span className="lg-actionbar__label">
        {icon != null && icon !== false && icon !== '' && <ItemIcon icon={icon} />}
        {children ?? text}
      </span>
    </Tag>
  )
}
