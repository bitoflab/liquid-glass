import { useEffect, useRef, useState, type HTMLAttributes, type MouseEvent, type ReactNode, type Ref } from 'react'
import { animateHeight, clampText, watchTextBox, type EllipsisPosition } from '@bitoflab/liquid-glass-core'
import { useControllable, useIsoLayoutEffect, useMergeRefs } from '../hooks'
import { cx } from '../util'

export interface GlassExpandableTextProps extends Omit<HTMLAttributes<HTMLDivElement>, 'content'> {
  /** The text. `children` replaces it. */
  content?: string
  /** The number of lines of the clamped text. */
  rows?: number
  /** The text of the link that expands the text. */
  expandText?: string
  /** The text of the link that collapses the text. Empty: no link. */
  collapseText?: string
  /** The text in place of the cut part. */
  dots?: string
  /** Where the cut goes. `middle` keeps the end of a file name. */
  position?: EllipsisPosition
  /** The full text shows. */
  expanded?: boolean
  defaultExpanded?: boolean
  onExpandedChange?: (expanded: boolean) => void
  /** The "more" or "less" link was pressed. */
  onClickAction?: (event: MouseEvent<HTMLButtonElement>) => void
  /** The text. Only its text is clamped. */
  children?: ReactNode
  ref?: Ref<HTMLDivElement>
}

/**
 * A text clamped to `rows` lines, as the description of an app in the App
 * Store. The last line ends with an ellipsis and a "more" link. The link
 * expands the text with a height animation.
 *
 * The text is measured with the real font and width. It is measured again
 * when the width changes and when web fonts load.
 */
export function GlassExpandableText({
  content,
  rows = 3,
  expandText = 'more',
  collapseText = '',
  dots = '…',
  position = 'end',
  expanded,
  defaultExpanded = false,
  onExpandedChange,
  onClickAction,
  children,
  className,
  ref,
  ...rest
}: GlassExpandableTextProps) {
  const [isExpanded, setExpanded] = useControllable(expanded, defaultExpanded, onExpandedChange)
  const root = useRef<HTMLDivElement | null>(null)
  const refs = useMergeRefs<HTMLDivElement>(root, ref)
  const body = useRef<HTMLDivElement | null>(null)
  const full = useRef<HTMLSpanElement | null>(null)
  const box = useRef<HTMLDivElement | null>(null)
  const probe = useRef<HTMLSpanElement | null>(null)
  const probeAction = useRef<HTMLSpanElement | null>(null)

  /** The clamped text, or null when the full text fits. */
  const [clamped, setClamped] = useState<string | null>(null)
  /** The full text is on screen. It changes after the height animation of a collapse. */
  const [open, setOpen] = useState(isExpanded)
  const latest = useRef({ rows, position, dots, expandText })
  latest.current = { rows, position, dots, expandText }
  const source = useRef('')

  const measure = () => {
    if (!box.current || !probe.current || !full.current) return
    // A hidden text box has no width: measure it when it shows.
    if (!box.current.getBoundingClientRect().width) return
    const o = latest.current
    source.current = full.current.textContent ?? ''
    setClamped(clampText(box.current, probe.current, o.expandText ? probeAction.current : null, source.current, { rows: o.rows, position: o.position, dots: o.dots }))
  }
  // The text can change without a change of the props.
  const readSource = () => {
    if ((full.current?.textContent ?? '') !== source.current) measure()
  }
  useIsoLayoutEffect(measure, [content, rows, position, dots, expandText])
  useIsoLayoutEffect(readSource)
  useEffect(() => {
    if (!root.current || !full.current) return
    const stop = watchTextBox(root.current, measure)
    const mo = new MutationObserver(readSource)
    mo.observe(full.current, { characterData: true, childList: true, subtree: true })
    return () => {
      stop()
      mo.disconnect()
    }
  }, [])

  // The height before an expand, for the animation after the render.
  const grow = useRef<number | null>(null)
  const seq = useRef(0)
  const first = useRef(true)
  useIsoLayoutEffect(() => {
    if (first.current) {
      first.current = false
      return
    }
    const el = body.current
    const id = ++seq.current
    if (!el || clamped === null) {
      setOpen(isExpanded)
      return
    }
    const from = el.getBoundingClientRect().height
    if (isExpanded) {
      grow.current = from
      setOpen(true)
      return
    }
    // Collapse with the full text on screen, then show the clamped text.
    void animateHeight(el, from, box.current?.getBoundingClientRect().height ?? from).then(() => {
      if (id === seq.current) setOpen(false)
    })
  }, [isExpanded])
  useIsoLayoutEffect(() => {
    const el = body.current
    if (!open || grow.current === null || !el) return
    const from = grow.current
    grow.current = null
    void animateHeight(el, from, el.getBoundingClientRect().height)
  }, [open])

  const focusBody = useRef(false)
  useEffect(() => {
    if (!focusBody.current) return
    focusBody.current = false
    body.current?.focus({ preventScroll: true })
  }, [open])

  function action(e: MouseEvent<HTMLButtonElement>) {
    onClickAction?.(e)
    const next = !isExpanded
    // Without a "less" link, the link goes away: keep the focus in the text.
    if (next && !collapseText) focusBody.current = true
    setExpanded(next)
  }

  const label = open ? collapseText : expandText
  return (
    <div {...rest} ref={refs} className={cx('lg-expandable-text', clamped !== null && 'is-clamped', open && 'is-expanded', className)}>
      <div ref={body} className="lg-expandable-text__body" tabIndex={-1}>
        <span ref={full} className="lg-expandable-text__full">
          {children ?? content}
        </span>
        {clamped !== null && !open && (
          <span className="lg-expandable-text__text" aria-hidden="true">
            {clamped}
          </span>
        )}
        {clamped !== null && label && (
          <button type="button" className="lg-expandable-text__action" aria-expanded={open} onClick={action}>
            {label}
          </button>
        )}
      </div>
      <div ref={box} className="lg-expandable-text__body lg-expandable-text__measure" aria-hidden="true">
        <span ref={probe} />
        <span ref={probeAction} className="lg-expandable-text__action">
          {expandText}
        </span>
      </div>
    </div>
  )
}
