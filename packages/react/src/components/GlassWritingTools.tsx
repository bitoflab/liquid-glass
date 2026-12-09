import { useEffect, useRef, useState, type ComponentType, type CSSProperties, type FormEvent } from 'react'
import {
  WRITING_TOOLS_FORMATS,
  WRITING_TOOLS_LABELS,
  WRITING_TOOLS_MAIN,
  WRITING_TOOLS_TONES,
  addVersion,
  anchor as anchorPanel,
  focusOverlay,
  stepVersion,
  type Placement,
  type WritingToolsAction,
  type WritingToolsLabels,
  type WritingVersions,
} from '@bitoflab/liquid-glass-core'
import { useSurface } from '../context'
import { useControllable, useGlass, useIsoLayoutEffect, useMergeRefs } from '../hooks'
import { IconArrowUp, IconBriefcase, IconConcise, IconFaceSmile, IconListDash, IconListNumber, IconParagraph, IconProofread, IconRedo, IconRewrite, IconTable, IconUndo } from '../icons'
import { Layer } from '../layer'
import { usePresence } from '../transition'
import { cx } from '../util'

export interface GlassWritingToolsProps {
  /** The panel shows. */
  open?: boolean
  defaultOpen?: boolean
  onOpenChange?: (open: boolean) => void
  /** The selected text. */
  text?: string
  /** Changes the text. It gets the action, the text and, for `describe`, the text of the field. */
  run?: (action: WritingToolsAction, text: string, prompt?: string) => Promise<string>
  /** An element or a box (viewport coordinates) to open the popover at. */
  anchor?: HTMLElement | DOMRectReadOnly | null
  /** Where the popover opens. */
  placement?: Placement
  /** Below this surface width (px), the panel is a sheet at the bottom. */
  compactWidth?: number
  labels?: Partial<WritingToolsLabels>
  /** Done: the version that shows. */
  onApply?: (result: string) => void
  /** Revert: keep the original text. */
  onRevert?: () => void
  className?: string
}

type Tool = Exclude<WritingToolsAction, 'describe'>
const ICON: Record<Tool, ComponentType<{ className?: string }>> = {
  proofread: IconProofread,
  rewrite: IconRewrite,
  friendly: IconFaceSmile,
  professional: IconBriefcase,
  concise: IconConcise,
  summary: IconParagraph,
  keyPoints: IconListDash,
  list: IconListNumber,
  table: IconTable,
}
const HIDDEN: CSSProperties = { left: '0px', top: '0px', visibility: 'hidden' }
const EMPTY: WritingVersions = { items: [], index: 0 }

/**
 * The Writing Tools panel for a text selection: a "Describe your change"
 * field, Proofread and Rewrite, three tones, and Summary, Key Points, List
 * and Table. A choice calls `run`. The panel shows a shimmer on the text
 * while `run` works, then the result with Undo, Redo, Revert and Done.
 *
 * With `anchor` (an element or a box, such as the box of a selection), the
 * panel is a popover at the anchor. Without `anchor`, or on a surface
 * narrower than `compactWidth`, it is a sheet at the bottom.
 */
export function GlassWritingTools({
  open,
  defaultOpen = false,
  onOpenChange,
  text = '',
  run,
  anchor = null,
  placement = 'auto',
  compactWidth = 500,
  labels,
  onApply,
  onRevert,
  className,
}: GlassWritingToolsProps) {
  const [isOpen, setOpen] = useControllable(open, defaultOpen, onOpenChange)
  const t: WritingToolsLabels = { ...WRITING_TOOLS_LABELS, ...labels }
  const { overlay } = useSurface()
  const [panel, setPanel] = useState<HTMLDivElement | null>(null)
  const p = usePresence<HTMLDivElement>(isOpen, 'lg-grow', { onAfterEnter: () => p.ref.current && focusOverlay(p.ref.current) })
  const glass = useGlass({ material: 'thick', blur: 10 })
  const refs = useMergeRefs<HTMLDivElement>(glass, p.ref, setPanel)

  const [view, setView] = useState<'menu' | 'working' | 'result'>('menu')
  const [versions, setVersions] = useState<WritingVersions>(EMPTY)
  const [prompt, setPrompt] = useState('')
  const [status, setStatus] = useState('')
  const [failed, setFailed] = useState(false)
  const [sheet, setSheet] = useState(false)
  const [style, setStyle] = useState<CSSProperties>(HIDDEN)
  const ready = !!run && text.trim() !== ''
  const current = versions.items[versions.index] ?? text

  const latest = useRef({ anchor, placement, compactWidth, overlay, text, run, versions, setOpen })
  latest.current = { anchor, placement, compactWidth, overlay, text, run, versions, setOpen }
  /** The last action, for Try Again. */
  const last = useRef<{ action: WritingToolsAction; prompt?: string } | null>(null)
  /** A new run or a close makes an older run's result stale. */
  const token = useRef(0)
  /** The element that had the focus before the panel opened. */
  const back = useRef<HTMLElement | null>(null)
  const sheetRef = useRef(sheet)
  sheetRef.current = sheet

  const container = () => latest.current.overlay ?? document.body
  const isSheet = () => {
    const c = container()
    return !latest.current.anchor || (c === document.body ? innerWidth : c.clientWidth) < latest.current.compactWidth
  }
  const place = () => {
    const el = p.ref.current
    if (!el) return
    const want = isSheet()
    if (sheetRef.current !== want) {
      sheetRef.current = want
      setSheet(want)
      return
    }
    const { anchor, placement } = latest.current
    if (want || !anchor) {
      setStyle({ transformOrigin: '50% 100%' })
      return
    }
    const r = anchorPanel(anchor, container(), { width: el.offsetWidth, height: el.offsetHeight }, placement, 10)
    setStyle({ left: `${r.left}px`, top: `${r.top}px`, transformOrigin: `${r.originX}px ${r.originY}px` })
  }
  const placeRef = useRef(place)
  placeRef.current = place

  // Start each opening on the menu.
  const [wasOpen, setWasOpen] = useState(isOpen)
  if (isOpen !== wasOpen) {
    setWasOpen(isOpen)
    if (isOpen) {
      setView('menu')
      setVersions(EMPTY)
      setPrompt('')
      setStatus('')
      setFailed(false)
      setStyle(HIDDEN)
      const want = isSheet()
      sheetRef.current = want
      setSheet(want)
    }
  }

  useIsoLayoutEffect(() => {
    if (isOpen && panel) place()
  }, [isOpen, panel, sheet, view])

  useEffect(() => {
    if (!isOpen) return
    back.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
    last.current = null
    return () => {
      token.current++
      // Give the focus back when it is in the panel, or nowhere.
      const a = document.activeElement
      if (!a || a === document.body || p.ref.current?.contains(a)) {
        const b = back.current
        const anchor = latest.current.anchor
        const to = b && b !== document.body && b.isConnected ? b : anchor instanceof HTMLElement ? anchor : null
        to?.focus({ preventScroll: true })
      }
    }
  }, [isOpen])

  useEffect(() => {
    if (!isOpen || !panel) return
    const close = () => latest.current.setOpen(false)
    const outside = (e: PointerEvent) => {
      const n = e.target as Node
      if (panel.contains(n)) return
      const a = latest.current.anchor
      if (a && 'contains' in a && a.contains(n)) return
      close()
    }
    const esc = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented) return
      e.preventDefault()
      close()
    }
    const replace = () => placeRef.current()
    const ro = new ResizeObserver(replace)
    ro.observe(panel)
    document.addEventListener('pointerdown', outside, true)
    document.addEventListener('keydown', esc)
    addEventListener('resize', replace)
    addEventListener('scroll', replace, true)
    return () => {
      ro.disconnect()
      document.removeEventListener('pointerdown', outside, true)
      document.removeEventListener('keydown', esc)
      removeEventListener('resize', replace)
      removeEventListener('scroll', replace, true)
    }
  }, [isOpen, panel])

  /** Keeps the focus in the panel when the button that had it goes away. */
  const focusTo = useRef<string | null | undefined>(undefined)
  useEffect(() => {
    const to = focusTo.current
    if (to === undefined) return
    focusTo.current = undefined
    const el = p.ref.current
    if (!el) return
    const a = document.activeElement
    if (a && a !== document.body && el.contains(a) && !a.matches(':disabled')) return
    ;((to && el.querySelector<HTMLElement>(to)) || el).focus({ preventScroll: true })
  })

  async function choose(action: WritingToolsAction, extra?: string) {
    const { run, text } = latest.current
    if (!run || !text.trim()) return
    last.current = { action, prompt: extra }
    const mine = ++token.current
    setView('working')
    setFailed(false)
    setStatus(t.working)
    focusTo.current = null
    try {
      const out = await run(action, text, extra)
      if (mine !== token.current) return
      const v = latest.current.versions
      setVersions(addVersion(v.items.length ? v : { items: [text], index: 0 }, out))
      setView('result')
      setStatus(t.ready)
      focusTo.current = '.lg-writing__action.is-done'
    } catch {
      if (mine !== token.current) return
      setView(latest.current.versions.items.length ? 'result' : 'menu')
      setFailed(true)
      setStatus(t.failed)
      focusTo.current = null
    }
  }
  const describe = (e: FormEvent) => {
    e.preventDefault()
    const v = prompt.trim()
    if (v) void choose('describe', v)
  }
  const step = (by: number) => {
    const next = stepVersion(versions, by)
    setVersions(next)
    setStatus(t.version(next.index + 1, next.items.length))
    // At the first or the last version, the arrow turns off: the focus goes to the other arrow.
    focusTo.current = `.lg-writing__step:nth-child(${by < 0 ? 2 : 1})`
  }
  const again = () => last.current && void choose(last.current.action, last.current.prompt)
  const done = () => {
    onApply?.(current)
    setOpen(false)
  }
  const revert = () => {
    onRevert?.()
    setOpen(false)
  }
  const working = view === 'working'

  const tool = (a: Tool, cls: string) => {
    const Icon = ICON[a]
    return (
      <button key={a} type="button" className={cls} disabled={!ready} onClick={() => void choose(a)}>
        <Icon className="lg-writing__icon" />
        <span className="lg-writing__label">{t[a]}</span>
      </button>
    )
  }

  return (
    <Layer className="lg-layer--passive">
      {p.mounted && (
        <div ref={refs} className={cx('lg-glass lg-writing', sheet && 'is-sheet', p.className, className)} style={style} role="dialog" aria-label={t.title} tabIndex={-1}>
          {view === 'menu' ? (
            <>
              <form className="lg-writing__describe" onSubmit={describe}>
                <input
                  className="lg-writing__input"
                  type="text"
                  enterKeyHint="send"
                  placeholder={t.describe}
                  aria-label={t.describe}
                  disabled={!ready}
                  value={prompt}
                  onChange={(e) => setPrompt(e.target.value)}
                />
                <button type="submit" className="lg-writing__send" aria-label={t.send} disabled={!ready || !prompt.trim()}>
                  <IconArrowUp />
                </button>
              </form>
              <div className="lg-writing__main">{WRITING_TOOLS_MAIN.map((a) => tool(a, 'lg-writing__tool'))}</div>
              <div className="lg-writing__tones">{WRITING_TOOLS_TONES.map((a) => tool(a, 'lg-writing__tool is-tone'))}</div>
              <div className="lg-writing__formats">{WRITING_TOOLS_FORMATS.map((a) => tool(a, 'lg-writing__row'))}</div>
              {failed && <p className="lg-writing__error">{t.failed}</p>}
            </>
          ) : (
            <>
              <div className={cx('lg-writing__text', working && 'is-working')} aria-busy={working}>
                <span className="lg-writing__body">{working ? text : current}</span>
              </div>
              {failed && <p className="lg-writing__error">{t.failed}</p>}
              <div className="lg-writing__bar">
                <button type="button" className="lg-writing__step" aria-label={t.undo} title={t.undo} disabled={working || versions.index === 0} onClick={() => step(-1)}>
                  <IconUndo />
                </button>
                <button type="button" className="lg-writing__step" aria-label={t.redo} title={t.redo} disabled={working || versions.index >= versions.items.length - 1} onClick={() => step(1)}>
                  <IconRedo />
                </button>
                <button type="button" className="lg-writing__step" aria-label={t.again} title={t.again} disabled={working} onClick={again}>
                  <IconRewrite />
                </button>
                <span className="lg-writing__spacer" />
                <button type="button" className="lg-writing__action" disabled={working} onClick={revert}>
                  {t.revert}
                </button>
                <button type="button" className="lg-writing__action is-done" disabled={working} onClick={done}>
                  {t.done}
                </button>
              </div>
            </>
          )}
          <span className="lg-writing__status" role="status">
            {status}
          </span>
        </div>
      )}
    </Layer>
  )
}
