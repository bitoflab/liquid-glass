import { Children, isValidElement, useEffect, useRef, useState, type ElementType, type HTMLAttributes, type Key, type ReactElement, type Ref } from 'react'
import { attachGlass, morphEnter, morphLeave, type GlassMaterial } from '@bitoflab/liquid-glass-core'
import { MergeContext } from '../context'
import { useIsoLayoutEffect, useMergeRefs } from '../hooks'
import { cx } from '../util'

export interface GlassGroupProps extends HTMLAttributes<HTMLElement> {
  /** Members closer than this, in CSS px, melt together. */
  spacing?: number
  material?: GlassMaterial
  tint?: string
  as?: ElementType
  ref?: Ref<HTMLElement>
}

interface Entry {
  key: Key
  node: ReactElement
  leaving: boolean
}

/** New children in their order, with leaving children kept at their old place. */
function reconcile(prev: Entry[], next: ReactElement[]): Entry[] {
  const keys = new Set<Key | null>(next.map((n) => n.key))
  const out: Entry[] = next.map((node) => ({ key: node.key!, node, leaving: false }))
  prev.forEach((e, i) => {
    if (keys.has(e.key)) return
    out.splice(Math.min(i, out.length), 0, { ...e, leaving: true })
  })
  return out
}

/**
 * A container whose glass merges, like iOS GlassEffectContainer.
 * Glass components inside it (buttons, panels, button groups) draw no glass
 * of their own: the group draws one shape for all of them. Members closer
 * than `spacing` melt together. A member that appears grows out of its
 * nearest neighbour; a member that leaves flows back into it.
 * Give each direct child a `key`. Each child must render one element.
 * At most 8 members are drawn.
 */
export function GlassGroup({ spacing = 24, material = 'regular', tint, as: Tag = 'div', ref, className, children, ...rest }: GlassGroupProps) {
  const el = useRef<HTMLElement | null>(null)
  const refs = useMergeRefs(el, ref)
  const latest = useRef({ material, tint, spacing })
  latest.current = { material, tint, spacing }
  useEffect(() => {
    if (!el.current) return
    const handle = attachGlass(el.current, () => ({ material: latest.current.material, tint: latest.current.tint }), { merge: () => latest.current.spacing })
    return () => handle.destroy()
  }, [])

  // ————— Enter and leave —————
  const next = Children.toArray(children).filter(isValidElement)
  const [entries, setEntries] = useState<Entry[]>(() => reconcile([], next))
  const [seen, setSeen] = useState(children)
  if (seen !== children) {
    setSeen(children)
    setEntries(reconcile(entries, next))
  }
  const known = useRef<Set<Key> | null>(null)
  const leaving = useRef(new Set<Key>())
  useIsoLayoutEffect(() => {
    const host = el.current
    if (!host) return
    // The engine puts its canvas in the group too; skip it.
    const nodes = Array.from(host.children).filter((n) => !n.hasAttribute('data-glass-canvas'))
    const first = known.current === null
    known.current ??= new Set()
    entries.forEach((e, i) => {
      const node = nodes[i]
      if (!node) return
      if (e.leaving) {
        if (leaving.current.has(e.key)) return
        leaving.current.add(e.key)
        morphLeave(node, () => {
          leaving.current.delete(e.key)
          known.current?.delete(e.key)
          setEntries((list) => {
            // The child came back while it was leaving: put it back in the flow.
            if (list.some((x) => x.key === e.key && !x.leaving)) {
              const s = (node as HTMLElement).style
              for (const p of ['position', 'left', 'top', 'width', 'height', 'margin', 'transform', 'opacity', 'transition']) s.removeProperty(p)
            }
            return list.filter((x) => x.key !== e.key || !x.leaving)
          })
        })
      } else if (!known.current!.has(e.key)) {
        known.current!.add(e.key)
        if (!first) morphEnter(node)
      }
    })
  }, [entries])

  return (
    <Tag {...rest} ref={refs} className={cx('lg-merge-group', className)}>
      <MergeContext value={true}>{entries.map((e) => e.node)}</MergeContext>
    </Tag>
  )
}
