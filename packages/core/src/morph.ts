import { wake } from './engine/engine'

// The GlassGroup morph: a member that appears grows out of its nearest steady
// sibling; a member that leaves flows back into it.

const DURATION = 520
const moving = new Set<Element>()

function centre(r: DOMRect) {
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 }
}

function nearest(el: Element): Element | null {
  const c = centre(el.getBoundingClientRect())
  let best: Element | null = null
  let dist = Infinity
  for (const other of el.parentElement?.children ?? []) {
    if (other === el || moving.has(other) || !(other instanceof HTMLElement) || !other.offsetWidth || other.hasAttribute('data-glass-canvas')) continue
    const o = centre(other.getBoundingClientRect())
    const d = Math.hypot(o.x - c.x, o.y - c.y)
    if (d < dist) {
      dist = d
      best = other
    }
  }
  return best
}

function towards(el: HTMLElement, to: Element | null) {
  if (!to) return 'scale(0.4)'
  const a = centre(el.getBoundingClientRect())
  const b = centre(to.getBoundingClientRect())
  return `translate(${b.x - a.x}px, ${b.y - a.y}px) scale(0.4)`
}

/** Grows a new group member out of its nearest sibling. Calls `done` at the end. */
export function morphEnter(node: Element, done: () => void = () => {}) {
  const el = node as HTMLElement
  const from = nearest(el)
  moving.add(el)
  el.style.transition = 'none'
  el.style.transform = towards(el, from)
  el.style.opacity = '0'
  void el.offsetWidth
  requestAnimationFrame(() => {
    el.style.transition = `transform ${DURATION}ms var(--lg-spring), opacity ${DURATION / 2}ms ease ${DURATION / 4}ms`
    el.style.transform = ''
    el.style.opacity = ''
  })
  wake(DURATION + 300)
  setTimeout(() => {
    el.style.transition = ''
    moving.delete(el)
    done()
  }, DURATION)
}

let leaving: { el: HTMLElement; done: () => void }[] = []

/**
 * Takes a leaving group member out of the flow and moves it into its nearest
 * sibling. Calls `done` when the element can be removed. Members that leave in
 * the same tick are measured together, before any of them leaves the flow.
 */
export function morphLeave(node: Element, done: () => void) {
  leaving.push({ el: node as HTMLElement, done })
  if (leaving.length === 1) queueMicrotask(flushLeave)
}

function flushLeave() {
  const batch = leaving
  leaving = []
  for (const { el } of batch) moving.add(el)
  const start = batch.map(({ el }) => ({
    rect: el.getBoundingClientRect(),
    host: el.parentElement!.getBoundingClientRect(),
    to: nearest(el),
  }))
  // Out of the flow, so the other members move into place at once.
  batch.forEach(({ el }, i) => {
    const { rect: r, host } = start[i]
    Object.assign(el.style, {
      position: 'absolute',
      left: `${r.left - host.left}px`,
      top: `${r.top - host.top}px`,
      width: `${r.width}px`,
      height: `${r.height}px`,
      margin: '0',
    })
  })
  batch.forEach(({ el, done }, i) => {
    const target = towards(el, start[i].to)
    void el.offsetWidth
    requestAnimationFrame(() => {
      el.style.transition = `transform ${DURATION * 0.8}ms var(--lg-spring-soft, ease), opacity ${DURATION / 3}ms ease`
      el.style.transform = target
      el.style.opacity = '0'
    })
    setTimeout(() => {
      moving.delete(el)
      done()
    }, DURATION * 0.8)
  })
  wake(DURATION + 300)
}
