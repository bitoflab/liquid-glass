/** Steps helpers: the step type, the labels and the state of each step. */

/** The state of one step. */
export type StepState = 'finished' | 'active' | 'waiting' | 'error'

/** One step of GlassSteps. `Icon` is the type of a framework component. */
export interface StepItem<Icon = unknown> {
  title: string
  /** A second line, such as the place of a delivery. */
  description?: string
  /** The time of the step, such as "Today, 9:41". */
  time?: string
  /** Sets the state. Without it, the state comes from `active`. */
  state?: StepState
  /** An icon in place of the number. */
  icon?: Icon
}

/**
 * The texts of the steps: the accessible text of each state, after the step
 * title. Replace them to translate the steps.
 */
export type StepsLabels = Record<StepState, string>

export const STEPS_LABELS: StepsLabels = { finished: 'completed', active: 'current step', waiting: 'not started', error: 'error' }

/**
 * The state of the step at `index`: the step's own `state`, else finished
 * before `active`, active at `active` and waiting after it.
 */
export function stepState(index: number, active: number, own?: StepState): StepState {
  if (own) return own
  return index < active ? 'finished' : index === active ? 'active' : 'waiting'
}
