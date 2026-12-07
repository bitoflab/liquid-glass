import { useEffect, type CSSProperties, type ReactNode } from 'react'
import { useControllable, useGlass, useMergeRefs, useNarrow } from '../hooks'
import { usePresence } from '../transition'
import { cx } from '../util'
import { GlassSheet, type SheetDetent } from './GlassSheet'

export interface GlassInspectorProps {
  title?: string
  /** Content in place of the title. */
  header?: ReactNode
  open?: boolean
  defaultOpen?: boolean
  onOpenChange?: (open: boolean) => void
  /** Column width, in px. */
  width?: number
  /** Below this parent width, in px, the inspector is a sheet. */
  collapseWidth?: number
  /** The sheet heights when it is a sheet. */
  detents?: SheetDetent[]
  label?: string
  className?: string
  children?: ReactNode
}

const DETENTS: SheetDetent[] = ['medium', 'large']

/**
 * An inspector, as SwiftUI `inspector`: a glass column on the trailing edge
 * with details or settings for the content. When its positioned parent is
 * narrower than `collapseWidth`, it shows as a sheet, as on iPhone.
 */
export function GlassInspector({
  title,
  header,
  open,
  defaultOpen = false,
  onOpenChange,
  width = 320,
  collapseWidth = 700,
  detents = DETENTS,
  label,
  className,
  children,
}: GlassInspectorProps) {
  const [isOpen, setOpen] = useControllable(open, defaultOpen, onOpenChange)
  const [host, compact] = useNarrow(collapseWidth)
  const panel = usePresence<HTMLElement>(isOpen && !compact, 'lg-inspector')
  const glass = useGlass({ material: 'thick' })
  const panelRefs = useMergeRefs<HTMLElement>(glass, panel.ref)
  const head = header ?? title

  useEffect(() => {
    if (!isOpen || compact) return
    const esc = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('keydown', esc)
    return () => document.removeEventListener('keydown', esc)
  }, [isOpen, compact, setOpen])

  return (
    <div ref={host} className="lg-inspector-host">
      {compact ? (
        <GlassSheet
          open={isOpen}
          onOpenChange={setOpen}
          detents={detents}
          label={label ?? title}
          className={className}
          header={head != null ? <div className="lg-inspector__header lg-inspector__header--sheet">{head}</div> : undefined}
        >
          {children}
        </GlassSheet>
      ) : (
        panel.mounted && (
          <aside
            ref={panelRefs}
            className={cx('lg-glass lg-inspector', panel.className, className)}
            style={{ '--lg-inspector-width': `${width}px` } as CSSProperties}
            aria-label={label ?? title}
          >
            {head != null && <div className="lg-inspector__header">{head}</div>}
            <div className="lg-inspector__body">{children}</div>
          </aside>
        )
      )}
    </div>
  )
}
