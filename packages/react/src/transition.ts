import { useEffect, useRef, useState } from 'react'
import { useIsoLayoutEffect } from './hooks'

type Stage = 'enter-from' | 'enter-to' | 'idle' | 'leave-from' | 'leave-to'

/** The longest transition or animation on `el`, in ms. */
function duration(el: Element) {
  const cs = getComputedStyle(el)
  const longest = (durations: string, delays: string) => {
    const d = durations.split(',').map((s) => parseFloat(s) || 0)
    const l = delays.split(',').map((s) => parseFloat(s) || 0)
    return Math.max(0, ...d.map((v, i) => (v + (l[i % l.length] ?? 0)) * 1000))
  }
  return Math.max(longest(cs.transitionDuration, cs.transitionDelay), longest(cs.animationDuration, cs.animationDelay))
}

export interface PresenceOptions {
  onAfterEnter?: () => void
  onAfterLeave?: () => void
}

/**
 * Vue-style enter and leave classes for an element that shows while `show` is
 * true: `{name}-enter-from`, `-enter-active`, `-enter-to`, and the same for
 * leave. The shared stylesheet defines them. Render the element while
 * `mounted` is true, add `className` to it and give it `ref`.
 */
export function usePresence<T extends HTMLElement = HTMLElement>(show: boolean, name: string, options: PresenceOptions = {}) {
  const [mounted, setMounted] = useState(show)
  const [stage, setStage] = useState<Stage>('idle')
  const ref = useRef<T | null>(null)
  const latest = useRef(options)
  latest.current = options
  const token = useRef(0)

  // Start the stage in the same render that shows or hides the element, so it
  // is inserted with its enter-from classes already on.
  const [prevShow, setPrevShow] = useState(show)
  if (show !== prevShow) {
    setPrevShow(show)
    token.current++
    if (show) {
      setMounted(true)
      setStage('enter-from')
    } else if (mounted) setStage('leave-from')
  }

  useIsoLayoutEffect(() => {
    const el = ref.current
    const t = token.current
    if (stage === 'enter-from' || stage === 'leave-from') {
      if (!el) {
        // Nothing to animate.
        if (stage === 'leave-from') setMounted(false)
        setStage('idle')
        return
      }
      void el.offsetWidth
      const raf = requestAnimationFrame(() => {
        if (t === token.current) setStage(stage === 'enter-from' ? 'enter-to' : 'leave-to')
      })
      return () => cancelAnimationFrame(raf)
    }
    if (stage === 'enter-to' || stage === 'leave-to') {
      const ms = el ? duration(el) : 0
      const start = performance.now()
      let done = false
      const finish = () => {
        if (done || t !== token.current) return
        done = true
        setStage('idle')
        if (stage === 'enter-to') latest.current.onAfterEnter?.()
        else {
          setMounted(false)
          latest.current.onAfterLeave?.()
        }
      }
      // End with the longest transition; the timer is a fallback (as in Vue).
      const onEnd = (e: Event) => {
        if (e.target === el && performance.now() - start >= ms - 50) finish()
      }
      el?.addEventListener('transitionend', onEnd)
      el?.addEventListener('animationend', onEnd)
      const timer = setTimeout(finish, ms + 50)
      return () => {
        clearTimeout(timer)
        el?.removeEventListener('transitionend', onEnd)
        el?.removeEventListener('animationend', onEnd)
      }
    }
  }, [stage])

  useEffect(() => () => void token.current++, [])

  const cls =
    stage === 'enter-from'
      ? `${name}-enter-from ${name}-enter-active`
      : stage === 'enter-to'
        ? `${name}-enter-active ${name}-enter-to`
        : stage === 'leave-from'
          ? `${name}-leave-from ${name}-leave-active`
          : stage === 'leave-to'
            ? `${name}-leave-active ${name}-leave-to`
            : ''
  return { mounted: mounted || show, className: cls, ref }
}
