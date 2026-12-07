import { useId, type CSSProperties, type ReactNode } from 'react'
import { useControllable } from '../hooks'
import { IconChevronRight } from '../icons'
import { cx } from '../util'

export interface GlassDisclosureProps {
  label?: ReactNode
  icon?: ReactNode
  /** Colour of the icon. Any CSS colour. */
  tint?: string
  disabled?: boolean
  /** True when it is open. */
  value?: boolean
  defaultValue?: boolean
  onChange?: (open: boolean) => void
  className?: string
  /** The inner rows. */
  children?: ReactNode
}

/**
 * The iOS DisclosureGroup, for a GlassListSection: a row that shows or hides
 * the rows inside it.
 */
export function GlassDisclosure({ label, icon, tint, disabled = false, value, defaultValue = false, onChange, className, children }: GlassDisclosureProps) {
  const [open, setOpen] = useControllable(value, defaultValue, onChange)
  const id = useId()
  const hasIcon = icon != null && icon !== false
  return (
    <div className={cx('lg-disclosure', open && 'is-open', className)} role="listitem">
      <div className={cx('lg-listrow is-clickable', hasIcon && 'has-icon', disabled && 'is-disabled')}>
        <button type="button" className="lg-listrow__main" disabled={disabled} aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)}>
          {hasIcon && (
            <span className="lg-listrow__icon" style={{ '--lg-tint': tint } as CSSProperties} aria-hidden="true">
              {icon}
            </span>
          )}
          <span className="lg-listrow__text">
            <span className="lg-listrow__label">{label}</span>
          </span>
          <IconChevronRight className="lg-disclosure__chevron" />
        </button>
      </div>
      <div id={id} className="lg-disclosure__body" inert={!open}>
        <div className="lg-disclosure__inner" role="list">
          {children}
        </div>
      </div>
    </div>
  )
}
