import { useEffect, useState, type ComponentType, type ReactNode } from 'react'
import { trackScrollEdges } from '@bitoflab/liquid-glass-core'
import { useControllable } from '../hooks'
import { cx } from '../util'
import { GlassButton } from './GlassButton'
import { GlassSheet } from './GlassSheet'

/** One row of GlassWelcomeSheet. */
export interface WelcomeFeature {
  title: string
  /** A sentence under the title. */
  text?: string
  icon?: ComponentType<{ className?: string }>
  /** The icon colour. Default: the `tint` prop. */
  tint?: string
}

export interface GlassWelcomeSheetProps {
  title: string
  features: WelcomeFeature[]
  open?: boolean
  defaultOpen?: boolean
  onOpenChange?: (open: boolean) => void
  /** The text of the main button. */
  action?: string
  /** The text of a plain button under the main button. */
  secondary?: string
  /** The colour of the icons and the main button. */
  tint?: string
  /** A drag down, a press on the dimmed page or Escape closes it. */
  dismissible?: boolean
  /** Above the title, such as the app icon. */
  header?: ReactNode
  onContinue?: () => void
  onSecondary?: () => void
}

/**
 * The welcome or "What's New" sheet of iOS apps: a large title, a list of
 * features with an icon each, and a Continue button at the bottom. Continue
 * fires `onContinue` and closes the sheet. `secondary` adds a plain button
 * under it, such as "Not Now"; it fires `onSecondary`.
 */
export function GlassWelcomeSheet({
  title,
  features,
  open,
  defaultOpen = false,
  onOpenChange,
  action = 'Continue',
  secondary,
  tint = '#0a84ff',
  dismissible = false,
  header,
  onContinue,
  onSecondary,
}: GlassWelcomeSheetProps) {
  const [isOpen, setOpen] = useControllable(open, defaultOpen, onOpenChange)
  // The footer gets a scroll edge while features are under it.
  const [footer, setFooter] = useState<HTMLDivElement | null>(null)
  const [under, setUnder] = useState(false)
  useEffect(() => {
    setUnder(false)
    const body = footer?.closest<HTMLElement>('.lg-sheet__body')
    if (!footer || !body) return
    return trackScrollEdges(footer, body, (e) => setUnder(e.bottom)) ?? undefined
  }, [footer])
  return (
    <GlassSheet open={isOpen} onOpenChange={setOpen} detents={['large']} dismissible={dismissible} label={title}>
      <div className="lg-welcome">
        {header !== undefined && <div className="lg-welcome__header">{header}</div>}
        <h2 className="lg-welcome__title">{title}</h2>
        <ul className="lg-welcome__features">
          {features.map((f) => {
            const Icon = f.icon
            return (
              <li key={f.title} className="lg-welcome__feature">
                {Icon && (
                  <span className="lg-welcome__icon" style={{ color: f.tint ?? tint }} aria-hidden="true">
                    <Icon />
                  </span>
                )}
                <span className="lg-welcome__text">
                  <span className="lg-welcome__name">{f.title}</span>
                  {f.text && <span className="lg-welcome__detail">{f.text}</span>}
                </span>
              </li>
            )
          })}
        </ul>
        <div ref={setFooter} className={cx('lg-welcome__footer lg-edge-bottom lg-edge-auto', under && 'is-under')}>
          <GlassButton
            className="lg-welcome__action"
            variant="prominent"
            size="lg"
            tint={tint}
            data-autofocus
            onClick={() => {
              onContinue?.()
              setOpen(false)
            }}
          >
            {action}
          </GlassButton>
          {secondary && (
            <button type="button" className="lg-welcome__secondary" style={{ color: tint }} onClick={() => onSecondary?.()}>
              {secondary}
            </button>
          )}
        </div>
      </div>
    </GlassSheet>
  )
}
