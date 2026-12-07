import { useEffect, useRef, type ReactNode } from 'react'
import { useControllable, useGlass, useMergeRefs } from '../hooks'
import { Layer } from '../layer'
import { usePresence } from '../transition'
import { cx } from '../util'

export interface GlassToastProps {
  message?: ReactNode
  /** Time on screen, in ms. 0 keeps it until it is closed. */
  duration?: number
  position?: 'top' | 'bottom' | 'center'
  icon?: ReactNode
  /** A small button at the end. */
  action?: ReactNode
  open?: boolean
  defaultOpen?: boolean
  onOpenChange?: (open: boolean) => void
  className?: string
  /** The message, in place of `message`. */
  children?: ReactNode
}

const shows = (n: ReactNode) => n != null && n !== false

/**
 * A short message in a small glass capsule that goes away by itself.
 * UIKit has no public toast; this follows the system HUDs, such as the
 * AirPods and Silent mode banners.
 */
export function GlassToast({ message, duration = 2400, position = 'top', icon, action, open, defaultOpen = false, onOpenChange, className, children }: GlassToastProps) {
  const [isOpen, setOpen] = useControllable(open, defaultOpen, onOpenChange)
  const p = usePresence<HTMLDivElement>(isOpen, 'lg-toast')
  const glass = useGlass({ material: 'regular' })
  const refs = useMergeRefs<HTMLDivElement>(glass, p.ref)

  const timer = useRef(0)
  const latest = useRef({ isOpen, duration, setOpen })
  latest.current = { isOpen, duration, setOpen }
  const pause = () => clearTimeout(timer.current)
  const arm = () => {
    clearTimeout(timer.current)
    const { isOpen, duration } = latest.current
    if (isOpen && duration > 0) timer.current = window.setTimeout(() => latest.current.setOpen(false), duration)
  }
  // Showing it again while it is open starts the time again.
  useEffect(() => {
    arm()
    return pause
  }, [isOpen, message, duration])

  return (
    <Layer className={cx('lg-layer--passive lg-toast-layer', `is-${position}`)}>
      <div role="status" aria-live="polite" className="lg-toast-live">
        {p.mounted && (
          <div ref={refs} className={cx('lg-glass lg-toast', p.className, className)} onPointerEnter={pause} onPointerLeave={arm} onFocus={pause} onBlur={arm}>
            {shows(icon) && (
              <span className="lg-toast__icon" aria-hidden="true">
                {icon}
              </span>
            )}
            <span className="lg-toast__message">{children ?? message}</span>
            {shows(action) && <span className="lg-toast__action">{action}</span>}
          </div>
        )}
      </div>
    </Layer>
  )
}
