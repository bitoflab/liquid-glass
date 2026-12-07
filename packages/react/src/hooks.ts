import { useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore, type PointerEvent as ReactPointerEvent, type Ref, type RefCallback } from 'react'
import {
  attachGlass,
  glassSettings,
  joinGroup,
  onGlassSettings,
  setGlassSettings,
  wake,
  type GlassOptions,
  type GlassSettings,
} from '@bitoflab/liquid-glass-core'
import { MergeContext } from './context'

export const useIsoLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect

/**
 * Turns an element into glass. Returns a ref callback for the element.
 * Redraws when the options change. Pass a getter for options that change
 * between renders (it is read on every frame). Inside a GlassGroup the element joins the
 * group instead: the group draws one merged glass for all its members.
 * Wrap the component's children in `<MergeContext value={false}>`, so glass
 * inside it does not join.
 */
export function useGlass(options: GlassOptions | (() => GlassOptions) = {}, enabled = true): RefCallback<HTMLElement> {
  const merging = useContext(MergeContext)
  const latest = useRef(options)
  latest.current = options
  // A getter is read on every frame; plain options redraw when they change.
  const key = typeof options === 'function' ? '' : JSON.stringify(options)
  useEffect(() => wake(300), [key])
  const read = () => {
    const o = latest.current
    return typeof o === 'function' ? o() : o
  }
  return useCallback(
    (el: HTMLElement | null) => {
      if (!el || !enabled) return
      if (merging) return joinGroup(el, read)
      const handle = attachGlass(el, read)
      return () => handle.destroy()
    },
    [merging, enabled],
  )
}

/** One ref callback that sets several refs. Stable while the refs are. */
export function useMergeRefs<T>(...refs: (Ref<T> | undefined | null)[]): RefCallback<T> {
  // eslint-disable-next-line react-hooks/exhaustive-deps
  return useMemo(() => mergeRefs(...refs), refs)
}

function mergeRefs<T>(...refs: (Ref<T> | undefined | null)[]): RefCallback<T> {
  return (value: T | null) => {
    const cleanups: (() => void)[] = []
    for (const ref of refs) {
      if (typeof ref === 'function') {
        const c = ref(value)
        if (typeof c === 'function') cleanups.push(c)
        else cleanups.push(() => ref(null))
      } else if (ref) {
        ;(ref as { current: T | null }).current = value
        cleanups.push(() => ((ref as { current: T | null }).current = null))
      }
    }
    return () => cleanups.forEach((c) => c())
  }
}

/**
 * A value the parent can control (`value` + `onChange`) or leave to the
 * component (`defaultValue`).
 */
export function useControllable<T>(value: T | undefined, defaultValue: T, onChange?: (value: T) => void): [T, (next: T) => void] {
  const controlled = value !== undefined
  const [inner, setInner] = useState(defaultValue)
  const current = controlled ? value : inner
  const ref = useRef(current)
  ref.current = current
  const set = useCallback(
    (next: T) => {
      if (Object.is(next, ref.current)) return
      ref.current = next
      if (!controlled) setInner(next)
      onChange?.(next)
    },
    [controlled, onChange],
  )
  return [current, set]
}

/** `pressed` is true from pointer down until up, cancel or leave. */
export function usePress() {
  const [pressed, setPressed] = useState(false)
  const handlers = {
    onPointerDown: (e: ReactPointerEvent) => {
      if (e.button === 0) setPressed(true)
    },
    onPointerUp: () => setPressed(false),
    onPointerCancel: () => setPressed(false),
    onPointerLeave: () => setPressed(false),
  }
  return { pressed, handlers }
}

/** Calls each handler that is set, in order. */
export function chain<E>(...fns: (((e: E) => void) | undefined)[]) {
  return (e: E) => {
    for (const fn of fns) fn?.(e)
  }
}

/**
 * The global glass settings, and a function that changes them. The component
 * renders again when they change.
 */
export function useGlassSettings(): [GlassSettings, (patch: Partial<GlassSettings>) => void] {
  useSyncExternalStore(onGlassSettings, () => `${glassSettings.frost}|${glassSettings.lightAngle}`, () => '')
  return [glassSettings, setGlassSettings]
}

/**
 * True while the element is narrower than `width` px, as a compact size
 * class. Returns a ref callback for the element and the flag.
 */
export function useNarrow(width: number): [RefCallback<HTMLElement>, boolean] {
  const [narrow, setNarrow] = useState(false)
  const latest = useRef(width)
  latest.current = width
  const [el, setEl] = useState<HTMLElement | null>(null)
  useIsoLayoutEffect(() => {
    if (!el) return
    const measure = () => setNarrow(el.clientWidth < latest.current)
    measure()
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [el, width])
  return [setEl, narrow]
}
