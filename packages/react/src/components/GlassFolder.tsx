import { useContext, useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import { focusOverlay, folderMotion, keysFor, scrimDim, scrollFolderTo, trackFolder } from '@bitoflab/liquid-glass-core'
import { AppIconContext } from '../context'
import { useControllable, useGlass, useIsoLayoutEffect, useMergeRefs, usePress } from '../hooks'
import { Layer } from '../layer'
import { usePresence } from '../transition'
import { cx } from '../util'

export interface GlassFolderProps {
  /** The folder name: under the icon, and the title of the open folder. */
  label?: string
  /** A count, or a short text, in a red badge on the closed folder. */
  badge?: number | string
  open?: boolean
  defaultOpen?: boolean
  onOpenChange?: (open: boolean) => void
  /** For the folder icon. */
  className?: string
  style?: CSSProperties
  /** GlassAppIcon elements. */
  children?: ReactNode
}

/**
 * A Home Screen folder. Closed, it is a glass icon with small copies of the
 * first nine app icons. A press opens it: the Home Screen blurs, and a glass
 * panel with the folder name grows out of the icon. The panel shows nine
 * icons a page; more icons go on pages to the side, with page dots.
 * A press outside the panel, or Escape, closes it.
 */
export function GlassFolder({ label, badge, open, defaultOpen = false, onOpenChange, className, style, children }: GlassFolderProps) {
  const [isOpen, setOpen] = useControllable(open, defaultOpen, onOpenChange)
  const where = useContext(AppIconContext)
  // Mounted from the start of the open motion to the end of the close motion.
  const [mounted, setMounted] = useState(isOpen)
  if (isOpen && !mounted) setMounted(true)
  const latest = useRef({ setOpen })
  latest.current = { setOpen }

  const btn = useRef<HTMLButtonElement | null>(null)
  const tile = useRef<HTMLSpanElement | null>(null)
  const tileGlass = useGlass({ material: 'regular' })
  const tileRefs = useMergeRefs<HTMLSpanElement>(tile, tileGlass)
  const scrim = usePresence<HTMLDivElement>(isOpen, 'lg-fade')
  // The page behind is blurred by the scrim: the panel blurs as much, and shows the scrim colour.
  const panelGlass = useGlass(() => ({ material: 'regular', blur: 22, dim: scrimDim(scrim.ref.current) }))
  const wrap = useRef<HTMLDivElement | null>(null)
  const { pressed, handlers } = usePress()
  const showBadge = badge !== undefined && badge !== 0 && badge !== ''

  const [grid, setGrid] = useState<HTMLDivElement | null>(null)
  const [page, setPage] = useState(0)
  const [pages, setPages] = useState(1)
  useEffect(() => (grid ? trackFolder(grid, { onPage: setPage, onCount: setPages }) : undefined), [grid])

  // The open and close motion. The close motion ends before the folder unmounts.
  useIsoLayoutEffect(() => {
    const el = wrap.current
    if (!el || !mounted) return
    let live = true
    folderMotion(el, tile.current, isOpen).then(() => {
      if (live && !isOpen) setMounted(false)
    })
    if (isOpen) focusOverlay(el)
    return () => {
      live = false
    }
  }, [isOpen, mounted])

  // Escape closes it; the focus goes back to the folder icon.
  useEffect(() => {
    if (!isOpen) return
    const esc = (e: KeyboardEvent) => {
      // A dialog or a menu over the folder keeps its own Escape.
      if (e.key === 'Escape' && keysFor(wrap.current)) latest.current.setOpen(false)
    }
    document.addEventListener('keydown', esc)
    return () => {
      document.removeEventListener('keydown', esc)
      const a = document.activeElement
      if (!a || a === document.body || wrap.current?.contains(a)) requestAnimationFrame(() => btn.current?.focus({ preventScroll: true }))
    }
  }, [isOpen])

  return (
    <>
      <button
        ref={btn}
        type="button"
        className={cx('lg-appicon lg-folder is-clickable', mounted && 'is-open', pressed && 'is-pressed', className)}
        style={style}
        aria-label={showBadge && label ? `${label}, ${badge}` : where === 'dock' ? label : undefined}
        aria-haspopup="dialog"
        aria-expanded={isOpen}
        onClick={() => setOpen(true)}
        {...handlers}
      >
        <span ref={tileRefs} className="lg-appicon__tile lg-folder__tile lg-glass" aria-hidden="true">
          <span className="lg-folder__minis" inert>
            <AppIconContext value="mini">{children}</AppIconContext>
          </span>
        </span>
        {showBadge && (
          <span className="lg-appicon__badge" aria-hidden="true">
            {badge}
          </span>
        )}
        {label && where !== 'dock' && <span className="lg-appicon__label">{label}</span>}
      </button>
      <Layer>
        {scrim.mounted && <div ref={scrim.ref} className={cx('lg-scrim lg-scrim--folder', scrim.className)} aria-hidden="true" onClick={() => setOpen(false)} />}
        {mounted && (
          <div ref={wrap} className="lg-folder__open" role="dialog" aria-modal="true" aria-label={label} tabIndex={-1}>
            {label && (
              <h2 className="lg-folder__title" aria-hidden="true">
                {label}
              </h2>
            )}
            <div ref={panelGlass} className="lg-glass lg-folder__panel">
              <div ref={setGrid} className="lg-folder__grid">
                <AppIconContext value={null}>{children}</AppIconContext>
              </div>
              {pages > 1 && (
                <div className="lg-folder__dots" aria-hidden="true">
                  {Array.from({ length: pages }, (_, n) => (
                    <button key={n} type="button" tabIndex={-1} className={cx('lg-folder__dot', n === page && 'is-current')} onClick={() => grid && scrollFolderTo(grid, n)} />
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </Layer>
    </>
  )
}
