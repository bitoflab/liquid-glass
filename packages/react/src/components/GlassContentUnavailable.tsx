import type { ReactNode } from 'react'
import { IconSearch } from '../icons'
import { cx } from '../util'

export interface GlassContentUnavailableProps {
  title?: ReactNode
  description?: ReactNode
  /** The search text. Gives the search version of the title, icon and description. */
  search?: string
  icon?: ReactNode
  /** Buttons under the text. */
  actions?: ReactNode
  className?: string
  /** The description, in place of `description`. */
  children?: ReactNode
}

/**
 * An empty state, as SwiftUI `ContentUnavailableView`: an icon, a title, a
 * description and actions, in the centre of the space it fills. With
 * `search` it is the search version: "No Results for “…”" (an empty
 * search gives "No Results").
 */
export function GlassContentUnavailable({ title, description, search, icon, actions, className, children }: GlassContentUnavailableProps) {
  const isSearch = search !== undefined
  const heading = title ?? (isSearch ? (search.trim() ? `No Results for “${search}”` : 'No Results') : null)
  const text = children ?? description ?? (isSearch ? 'Check the spelling or try a new search.' : null)
  const symbol = icon ?? (isSearch ? <IconSearch /> : null)
  return (
    <div className={cx('lg-unavailable', className)} role="status">
      {symbol != null && (
        <span className="lg-unavailable__icon" aria-hidden="true">
          {symbol}
        </span>
      )}
      {heading != null && <p className="lg-unavailable__title">{heading}</p>}
      {text != null && <div className="lg-unavailable__description">{text}</div>}
      {actions != null && <div className="lg-unavailable__actions">{actions}</div>}
    </div>
  )
}
