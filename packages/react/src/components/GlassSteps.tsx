import type { ComponentType, CSSProperties, HTMLAttributes, ReactNode } from 'react'
import { STEPS_LABELS, stepState, type StepItem as CoreStepItem, type StepsLabels, type StepState } from '@bitoflab/liquid-glass-core'
import { IconCheck, IconXmark } from '../icons'
import { cx } from '../util'

/** One step. `icon` is an icon component. */
export type StepItem = CoreStepItem<ComponentType<{ className?: string }>>

export interface GlassStepsProps extends Omit<HTMLAttributes<HTMLOListElement>, 'children'> {
  steps: StepItem[]
  /** The index of the current step. A value past the last step finishes all steps. */
  active?: number
  direction?: 'horizontal' | 'vertical'
  /** The colour of the finished and the active steps. Any CSS colour. */
  tint?: string
  /** Each step is a button, and a press fires `onClickStep`. */
  clickable?: boolean
  onClickStep?: (index: number) => void
  /** The accessible name of the list. */
  label?: string
  labels?: Partial<StepsLabels>
  /** Content in place of the number or the dot. */
  renderIcon?: (p: { step: StepItem; index: number; state: StepState }) => ReactNode
}

/**
 * The progress of a task in steps. `horizontal`: circles on a line, as a
 * checkout. `vertical`: a timeline with a time and a text per step, as the
 * tracking of an order. Steps before `active` are finished, and the step at
 * `active` is tinted and glows.
 */
export function GlassSteps({ steps, active = 0, direction = 'horizontal', tint, clickable = false, onClickStep, label, labels, renderIcon, className, style, ...rest }: GlassStepsProps) {
  const text: StepsLabels = { ...STEPS_LABELS, ...labels }
  return (
    <ol {...rest} className={cx('lg-steps', `lg-steps--${direction}`, className)} style={tint ? ({ '--lg-tint': tint, ...style } as CSSProperties) : style} aria-label={label}>
      {steps.map((step, i) => {
        const state = stepState(i, active, step.state)
        const Icon = step.icon
        const body = (
          <>
            <span className="lg-steps__marker" aria-hidden="true">
              {renderIcon ? renderIcon({ step, index: i, state }) : Icon ? <Icon /> : state === 'finished' ? <IconCheck /> : state === 'error' ? <IconXmark /> : <span className="lg-steps__number">{i + 1}</span>}
            </span>
            <span className="lg-steps__text">
              <span className="lg-steps__title">
                {step.title}
                <span className="lg-steps__state">, {text[state]}</span>
              </span>
              {step.description && <span className="lg-steps__description">{step.description}</span>}
              {step.time && <span className="lg-steps__time">{step.time}</span>}
            </span>
          </>
        )
        return (
          <li key={i} className={cx('lg-steps__step', `is-${state}`, (!!Icon || !!renderIcon) && 'has-icon')} aria-current={i === active ? 'step' : undefined}>
            {clickable ? (
              <button type="button" className="lg-steps__head" onClick={() => onClickStep?.(i)}>
                {body}
              </button>
            ) : (
              <div className="lg-steps__head">{body}</div>
            )}
            {i < steps.length - 1 && <span className="lg-steps__line" aria-hidden="true" />}
          </li>
        )
      })}
    </ol>
  )
}
