import { useState, type RefObject } from 'react'
import { trackScrollEdges } from '@bitoflab/liquid-glass-core'
import { useSurface } from './context'
import { useIsoLayoutEffect } from './hooks'

const REST = { tracking: false, top: false, bottom: false }

/**
 * Tells whether content is under the top or bottom edge of the bar in `el`.
 * The scroller is the surface's, or the page. `tracking` is false when the bar
 * scrolls with the content.
 */
export function useScrollEdges(el: RefObject<HTMLElement | null>, enabled = true) {
  const { scroller } = useSurface()
  const [state, setState] = useState(REST)
  useIsoLayoutEffect(() => {
    if (!enabled || !el.current) return
    const stop = trackScrollEdges(el.current, scroller ?? window, (e) => setState({ tracking: true, ...e }))
    if (!stop) return
    return () => {
      stop()
      setState(REST)
    }
  }, [enabled, scroller])
  return state
}
