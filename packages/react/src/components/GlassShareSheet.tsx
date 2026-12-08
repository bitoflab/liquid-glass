import type { ComponentType, ReactNode } from 'react'
import { useControllable } from '../hooks'
import { GlassSheet, type SheetDetent } from './GlassSheet'

export interface ShareTarget {
  label: string
  value?: string
  /** An image URL, or an icon component. */
  icon?: string | ComponentType<{ className?: string }>
}

export interface GlassShareSheetProps {
  open?: boolean
  defaultOpen?: boolean
  onOpenChange?: (open: boolean) => void
  /** The height the sheet rests at. */
  detent?: SheetDetent
  defaultDetent?: SheetDetent
  onDetentChange?: (detent: SheetDetent) => void
  /** The heights the sheet can rest at. */
  detents?: SheetDetent[]
  /** A drag down, a press on the dimmed page or Escape closes it. */
  dismissible?: boolean
  title?: ReactNode
  /** A second line, such as the link's domain. */
  subtitle?: ReactNode
  /** Image URL of the item's thumbnail. */
  image?: string
  /** Content in place of the `image`. */
  preview?: ReactNode
  apps?: ShareTarget[]
  actions?: ShareTarget[]
  /** A press on a target. It also closes the sheet. */
  onSelect?: (target: ShareTarget) => void
  label?: string
  className?: string
  /** More content under the rows. */
  children?: ReactNode
}

const NONE: ShareTarget[] = []
const DETENTS: SheetDetent[] = ['medium', 'large']

function TargetIcon({ target }: { target: ShareTarget }) {
  const Icon = target.icon
  if (typeof Icon === 'string') return <img src={Icon} alt="" />
  if (Icon) return <Icon />
  return (
    <span className="lg-share__letter" aria-hidden="true">
      {target.label.charAt(0)}
    </span>
  )
}

/**
 * The share sheet: a glass sheet with the item at the top, a row of apps and
 * a row of actions (Copy, Add to Reading List…). A press on a target calls
 * `onSelect` and closes the sheet. With `dismissible` (the default), a drag
 * down, a press on the dimmed page or Escape closes it.
 */
export function GlassShareSheet({ open, defaultOpen = false, onOpenChange, detent, defaultDetent, onDetentChange, detents = DETENTS, dismissible = true, title, subtitle, image, preview, apps = NONE, actions = NONE, onSelect, label, className, children }: GlassShareSheetProps) {
  const [isOpen, setOpen] = useControllable(open, defaultOpen, onOpenChange)
  const choose = (t: ShareTarget) => {
    onSelect?.(t)
    setOpen(false)
  }
  const thumb = preview ?? (image ? <img src={image} alt="" /> : null)
  const hasHead = title != null || subtitle != null || thumb != null

  const row = (targets: ShareTarget[], name: string, kind: 'app' | 'action') =>
    targets.length > 0 && (
      <div className="lg-share__row" role="list" aria-label={name}>
        {targets.map((t, i) => (
          <button key={i} type="button" role="listitem" className="lg-share__target" onClick={() => choose(t)}>
            <span className={`lg-share__${kind}`}>
              <TargetIcon target={t} />
            </span>
            <span className="lg-share__label">{t.label}</span>
          </button>
        ))}
      </div>
    )

  return (
    <GlassSheet
      open={isOpen}
      onOpenChange={setOpen}
      detent={detent}
      defaultDetent={defaultDetent}
      onDetentChange={onDetentChange}
      detents={detents}
      dismissible={dismissible}
      label={label ?? (typeof title === 'string' ? title : 'Share')}
      className={className}
      header={
        hasHead ? (
          <div className="lg-share__head">
            {thumb != null && <span className="lg-share__thumb">{thumb}</span>}
            <span className="lg-share__meta">
              {title != null && <span className="lg-share__title">{title}</span>}
              {subtitle != null && <span className="lg-share__subtitle">{subtitle}</span>}
            </span>
          </div>
        ) : undefined
      }
    >
      {row(apps, 'Apps', 'app')}
      {row(actions, 'Actions', 'action')}
      {children}
    </GlassSheet>
  )
}
