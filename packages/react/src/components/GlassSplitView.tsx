import { useEffect, useRef, useState, type CSSProperties, type HTMLAttributes, type ReactNode } from 'react'
import { SPLIT_VIEW_LABELS, splitStep, type SplitColumn, type SplitViewLabels } from '@bitoflab/liquid-glass-core'
import { useControllable, useMergeRefs, useNarrow } from '../hooks'
import { IconChevronLeft, IconSidebar } from '../icons'
import { cx } from '../util'
import { GlassButton } from './GlassButton'
import { GlassSidebar, type SidebarItem, type SidebarSection } from './GlassSidebar'

export interface GlassSplitViewProps extends Omit<HTMLAttributes<HTMLDivElement>, 'title' | 'content' | 'onSelect'> {
  /** The title of the sidebar. */
  title?: string
  /** The sections of items in the sidebar. */
  sections?: SidebarSection[]
  selection?: string | number
  defaultSelection?: string | number
  onSelectionChange?: (value: string | number) => void
  /** An item of the sidebar was chosen. */
  onSelect?: (item: SidebarItem) => void
  /** The sidebar shows (`visible`) or not (`hidden`). Only on a wide split view. */
  sidebar?: 'visible' | 'hidden'
  defaultSidebar?: 'visible' | 'hidden'
  onSidebarChange?: (sidebar: 'visible' | 'hidden') => void
  /** The column that shows on a narrow split view. */
  column?: SplitColumn
  defaultColumn?: SplitColumn
  onColumnChange?: (column: SplitColumn) => void
  /** Content in the sidebar, after the sections. */
  sidebarContent?: ReactNode
  /** The content column. Without it, the split view has two columns. */
  content?: ReactNode
  /** The detail column. */
  detail?: ReactNode
  /** The width of the sidebar, in px. */
  sidebarWidth?: number
  /** The width of the content column, in px. */
  contentWidth?: number
  /** Below this width, in px, the columns become a stack. */
  collapseWidth?: number
  /** The accessible name of the sidebar. Default: `title`. */
  label?: string
  labels?: Partial<SplitViewLabels>
}

const NO_SECTIONS: SidebarSection[] = []

/**
 * The iPad split view, as SwiftUI `NavigationSplitView`: a sidebar, an
 * optional content column and a detail column. The sidebar is a
 * `GlassSidebar` that floats as an inset glass panel. A button shows and
 * hides it. When the split view is narrower than `collapseWidth`, the
 * columns become a stack with a back button, as on iPhone.
 */
export function GlassSplitView({
  title,
  sections = NO_SECTIONS,
  selection,
  defaultSelection,
  onSelectionChange,
  onSelect,
  sidebar,
  defaultSidebar = 'visible',
  onSidebarChange,
  column,
  defaultColumn = 'sidebar',
  onColumnChange,
  sidebarContent,
  content,
  detail,
  sidebarWidth = 320,
  contentWidth = 320,
  collapseWidth = 700,
  label,
  labels,
  className,
  style,
  ...rest
}: GlassSplitViewProps) {
  const text: SplitViewLabels = { ...SPLIT_VIEW_LABELS, ...labels }
  const [side, setSide] = useControllable(sidebar, defaultSidebar, onSidebarChange)
  const [col, setCol] = useControllable(column, defaultColumn, onColumnChange)
  const [host, narrow] = useNarrow(collapseWidth)
  const root = useRef<HTMLDivElement | null>(null)
  const rootRefs = useMergeRefs<HTMLDivElement>(host, root)
  const hasContent = content != null && content !== false
  // The column that shows on a narrow split view. A content column that is not there shows the detail.
  const shown: SplitColumn = col === 'content' && !hasContent ? 'detail' : col
  const open = narrow || side === 'visible'
  const setOpen = (v: boolean) => {
    if (!narrow) setSide(v ? 'visible' : 'hidden')
  }
  // The column with the button at its top-leading corner: back when narrow, Show Sidebar when the sidebar is hidden.
  const lead: SplitColumn | null = narrow ? (shown === 'sidebar' ? null : shown) : side === 'hidden' ? (hasContent ? 'content' : 'detail') : null
  const [back, setBack] = useState(false)

  const go = (next: SplitColumn) => {
    setBack(next === 'sidebar' || (next === 'content' && shown === 'detail'))
    setCol(next)
  }
  const choose = (item: SidebarItem) => {
    onSelect?.(item)
    if (narrow) go(splitStep('sidebar', 1, hasContent))
  }
  const goBack = () => go(splitStep(shown, -1, hasContent))

  // On a narrow split view, the focus goes with the stack: to the back button, or into the column.
  const had = useRef(false)
  had.current = !!root.current?.contains(document.activeElement)
  const first = useRef(true)
  useEffect(() => {
    if (first.current) {
      first.current = false
      return
    }
    const el = root.current
    if (!narrow || !el || !had.current) return
    const target =
      el.querySelector<HTMLElement>('.lg-splitview__lead') ??
      el.querySelector<HTMLElement>('.lg-splitview__column.is-current [aria-current="page"]') ??
      el.querySelector<HTMLElement>('.lg-splitview__column.is-current')
    target?.focus({ preventScroll: true })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [shown])

  const cls = (name: SplitColumn) => cx('lg-splitview__column', `lg-splitview__${name}`, shown === name && 'is-current', lead === name && 'has-lead')

  return (
    <div
      {...rest}
      ref={rootRefs}
      className={cx('lg-splitview', narrow && 'is-narrow', !open && 'is-sidebar-hidden', hasContent && 'has-content', back && 'is-back', className)}
      style={{ ...style, '--lg-splitview-sidebar': `${sidebarWidth}px`, '--lg-splitview-content': `${contentWidth}px` } as CSSProperties}
    >
      {lead && narrow ? (
        <GlassButton className="lg-splitview__lead" shape="circle" label={text.back} onClick={goBack}>
          <IconChevronLeft />
        </GlassButton>
      ) : lead ? (
        <GlassButton className="lg-splitview__lead" shape="circle" label={text.show} onClick={() => setSide('visible')}>
          <IconSidebar />
        </GlassButton>
      ) : null}
      <div className={cls('sidebar')} tabIndex={-1}>
        <GlassSidebar
          open={open}
          onOpenChange={setOpen}
          selection={selection}
          defaultSelection={defaultSelection}
          onSelectionChange={onSelectionChange}
          title={title}
          sections={sections}
          width={sidebarWidth}
          collapseWidth={0}
          toggle={!narrow}
          label={label}
          onSelect={choose}
        >
          {sidebarContent}
        </GlassSidebar>
      </div>
      {hasContent && (
        <div className={cls('content')} tabIndex={-1}>
          {content}
        </div>
      )}
      <div className={cls('detail')} tabIndex={-1}>
        {detail}
      </div>
    </div>
  )
}
