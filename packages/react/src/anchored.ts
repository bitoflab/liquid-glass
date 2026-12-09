import { useEffect, useRef, useState, type CSSProperties, type RefObject } from 'react'
import { FIT_HEIGHT, anchor, focusBack, panelSize, type Placement } from '@bitoflab/liquid-glass-core'
import { useIsoLayoutEffect } from './hooks'

const HIDDEN: CSSProperties = { left: '0px', top: '0px', visibility: 'hidden' }

/**
 * Keeps a floating panel next to its trigger while `open` is true, and closes
 * it on Escape or a press outside both. A press in an element of `keep` also
 * keeps it open.
 */
export function useAnchored(
  open: boolean,
  close: () => void,
  trigger: RefObject<HTMLElement | null>,
  panel: HTMLElement | null,
  container: HTMLElement | null,
  placement: Placement,
  gap = 8,
  keep: () => (Element | null | undefined)[] = () => [],
) {
  const [style, setStyle] = useState<CSSProperties>(HIDDEN)
  const [side, setSide] = useState<'top' | 'bottom'>('bottom')
  /** Where the trigger's centre is, from the panel's left edge (for an arrow). */
  const [pointX, setPointX] = useState(0)
  const latest = useRef({ close, placement, gap, container, keep })
  latest.current = { close, placement, gap, container, keep }

  const place = () => {
    const t = trigger.current
    if (!t || !panel) return
    const { placement, gap, container } = latest.current
    const { width, height, fit } = panelSize(panel)
    const r = anchor(t, container ?? document.body, { width, height }, placement, gap, undefined, fit)
    setSide(r.side)
    setPointX(r.originX)
    setStyle({ left: `${r.left}px`, top: `${r.top}px`, transformOrigin: `${r.originX}px ${r.originY}px`, ...(fit ? { [FIT_HEIGHT]: `${r.maxHeight}px` } : {}) } as CSSProperties)
  }
  /** A scroll in the panel (a menu that scrolls) does not move the panel. */
  const scrolled = (e: Event) => {
    if (!panel?.contains(e.target as Node)) place()
  }

  // Place it before the first paint, so it never shows in the corner.
  useIsoLayoutEffect(() => {
    if (open && panel) place()
  }, [open, panel])

  useEffect(() => {
    if (!open || !panel) return
    const outside = (e: PointerEvent) => {
      const n = e.target as Node
      if (panel.contains(n) || trigger.current?.contains(n) || latest.current.keep().some((k) => k?.contains(n))) return
      latest.current.close()
    }
    const esc = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      latest.current.close()
      focusBack(trigger.current)
    }
    document.addEventListener('pointerdown', outside, true)
    document.addEventListener('keydown', esc)
    addEventListener('resize', place)
    addEventListener('scroll', scrolled, true)
    return () => {
      document.removeEventListener('pointerdown', outside, true)
      document.removeEventListener('keydown', esc)
      removeEventListener('resize', place)
      removeEventListener('scroll', scrolled, true)
    }
  }, [open, panel])

  return { style, side, pointX }
}
