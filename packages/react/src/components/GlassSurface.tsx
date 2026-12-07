import { useEffect, useImperativeHandle, useMemo, useRef, useState, type ElementType, type HTMLAttributes, type ReactNode, type Ref } from 'react'
import { Surface, wake, type GlassTheme } from '@bitoflab/liquid-glass-core'
import { SurfaceContext } from '../context'

export interface GlassSurfaceHandle {
  /** Re-reads the content now. Use after changes the observers cannot see (canvas drawing). */
  refresh: () => void
  element: HTMLElement | null
}

export interface GlassSurfaceProps extends HTMLAttributes<HTMLElement> {
  /** `auto` follows the system setting. */
  theme?: GlassTheme | 'auto'
  /** 0 = clearest, 1 = most frosted. Defaults to the global setting. */
  frost?: number
  /** Lets the content scroll inside a fixed-size surface. */
  scroll?: boolean
  as?: ElementType
  /** Bars and buttons that float above the content. */
  chrome?: ReactNode
  ref?: Ref<GlassSurfaceHandle>
}

function useSystemDark() {
  const [dark, setDark] = useState(false)
  useEffect(() => {
    const mq = matchMedia('(prefers-color-scheme: dark)')
    const on = () => setDark(mq.matches)
    on()
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [])
  return dark
}

/**
 * The region that glass bends. Put the page content in it, and bars and
 * buttons in `chrome`. Overlays (sheets, alerts, menus) open inside it.
 */
export function GlassSurface({ theme: themeProp = 'auto', frost, scroll = false, as: Tag = 'div', chrome, ref, className, children, ...rest }: GlassSurfaceProps) {
  const frame = useRef<HTMLElement | null>(null)
  const [content, setContent] = useState<HTMLDivElement | null>(null)
  const [overlay, setOverlay] = useState<HTMLDivElement | null>(null)
  const systemDark = useSystemDark()
  const theme: GlassTheme = themeProp === 'auto' ? (systemDark ? 'dark' : 'light') : themeProp

  const latest = useRef({ theme, frost })
  latest.current = { theme, frost }
  const surface = useRef<Surface | null>(null)
  useEffect(() => {
    if (!frame.current || !content) return
    const s = new Surface(frame.current, content, { theme: () => latest.current.theme, frost: () => latest.current.frost })
    surface.current = s
    return () => {
      s.destroy()
      surface.current = null
    }
  }, [content])
  useEffect(() => wake(300), [theme, frost])
  useEffect(() => surface.current?.invalidate(0), [theme])

  useImperativeHandle(ref, () => ({ refresh: () => surface.current?.invalidate(0), element: frame.current }), [])

  const ctx = useMemo(() => ({ overlay, theme, scroller: scroll ? content : null }), [overlay, theme, scroll, content])
  return (
    <SurfaceContext value={ctx}>
      <Tag ref={frame} className={['lg-surface', `lg-theme-${theme}`, className].filter(Boolean).join(' ')} {...rest}>
        <div ref={setContent} className={scroll ? 'lg-surface__content lg-surface__content--scroll' : 'lg-surface__content'}>
          {children}
        </div>
        <div className="lg-surface__chrome">{chrome}</div>
        <div ref={setOverlay} className="lg-surface__overlay" />
      </Tag>
    </SurfaceContext>
  )
}
