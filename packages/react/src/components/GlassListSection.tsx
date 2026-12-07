import { useId, type ReactNode } from 'react'
import { cx } from '../util'

export interface GlassListSectionProps {
  header?: ReactNode
  footer?: ReactNode
  className?: string
  children?: ReactNode
}

const shows = (n: ReactNode) => n != null && n !== false && n !== ''

/** One card of rows in a GlassList, with an optional header and footer. */
export function GlassListSection({ header, footer, className, children }: GlassListSectionProps) {
  const id = useId()
  const hasHeader = shows(header)
  return (
    <section className={cx('lg-list-section', className)} aria-labelledby={hasHeader ? id : undefined}>
      {hasHeader && (
        <div id={id} className="lg-list-section__header">
          {header}
        </div>
      )}
      <div className="lg-list-section__card" role="list">
        {children}
      </div>
      {shows(footer) && <div className="lg-list-section__footer">{footer}</div>}
    </section>
  )
}
