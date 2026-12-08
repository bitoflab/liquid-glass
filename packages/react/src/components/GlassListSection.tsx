import { useContext, useEffect, useId, useRef, type ReactNode } from 'react'
import { attachReorder } from '@bitoflab/liquid-glass-core'
import { ListEditContext } from '../context'
import { cx } from '../util'

export interface GlassListSectionProps {
  header?: ReactNode
  footer?: ReactNode
  /** In edit mode: a row moved from index `from` to index `to` (its index after the move). Change the order of your data. */
  onMove?: (from: number, to: number) => void
  className?: string
  children?: ReactNode
}

const shows = (n: ReactNode) => n != null && n !== false && n !== ''

/**
 * One card of rows in a GlassList, with an optional header and footer.
 * In edit mode, a drag on the handle of a `movable` row calls `onMove`.
 */
export function GlassListSection({ header, footer, onMove, className, children }: GlassListSectionProps) {
  const id = useId()
  const hasHeader = shows(header)
  const editing = useContext(ListEditContext)
  const card = useRef<HTMLDivElement | null>(null)
  const latest = useRef(onMove)
  latest.current = onMove

  useEffect(() => {
    if (!editing || !card.current) return
    const c = attachReorder(card.current, { onMove: (from, to) => latest.current?.(from, to) })
    return () => c.destroy()
  }, [editing])

  return (
    <section className={cx('lg-list-section', className)} aria-labelledby={hasHeader ? id : undefined}>
      {hasHeader && (
        <div id={id} className="lg-list-section__header">
          {header}
        </div>
      )}
      <div ref={card} className="lg-list-section__card" role="list">
        {children}
      </div>
      {shows(footer) && <div className="lg-list-section__footer">{footer}</div>}
    </section>
  )
}
