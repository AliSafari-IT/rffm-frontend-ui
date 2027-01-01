/** What a failed run tells the person who started it. */
import { modelRunProgress, searchProgress, calibrationOptions, type ModelRunDetail } from './api'
import { stages } from './search'

export interface Failure {
  what: string
  /** What the person can do about it. */
  todo: string
}

const SEND_LOG =
  'If the log does not help you, send it to the people who maintain RFFM. With the same settings the run will probably stop again.'

/** Runners and servers that give no advice themselves. */
const ADVICE: [RegExp, string][] = [
  [
    /^The runner stopped responding/,
    'Look if your computer stays on and awake, and if its memory is large enough. Then start again.',
  ],
  [
    /changed after the input check/,
    'Set up the calibration again: press “Check again”, look at the result and start.',
  ],
  [
    /^The configuration was not found/,
    'Choose the basin from the list, or look if its folder was moved or renamed.',
  ],
]

/** The first paragraph tells what went wrong, and the others what to do. */
export function failure(error: string, log: string[] = []): Failure {
  const [what = '', ...todo] = error.split(/\n\s*\n/)
  if (todo.length) return { what, todo: todo.join(' ') }
  // Runners from before December 2026 only told the exit code. Then the log is all there is.
  if (/^rffm-wetspa \S+ stopped with exit code -?\d+\.$/.test(error)) return fromLog(log)
  return { what, todo: ADVICE.find(([text]) => text.test(error))?.[1] ?? '' }
}

function fromLog(log: string[]): Failure {
  const told = log.findLast((line) => /^(rffm-)?wetspa: error: /.test(line))
  if (told) {
    return {
      what: `The model stopped: ${told.replace(/^(rffm-)?wetspa: error: /, '')}`,
      todo: 'Correct this on your computer, then start again. The technical log below may tell more.',
    }
  }
  const crash = log.some((line) => line.startsWith('Traceback'))
    ? log.findLast((line) => /^[\w.]+(Error|Exception|Interrupt)\b/.test(line))
    : undefined
  return {
    what: crash
      ? `The program stopped on a problem that it does not know (${crash}).`
      : 'The program stopped, and did not say why.',
    todo: crash
      ? `This is probably a mistake in the program, not something you did wrong. ${SEND_LOG}`
      : `Read the technical log below. ${SEND_LOG}`,
  }
}

const RUN_STEPS = {
  reading: 'while your computer read the maps and tables',
  simulation: 'while the model calculated the flow',
  writing: 'while your computer wrote the results',
  ensemble: 'while the model ran the parameter sets',
}

/** At which step the run stopped. Empty when nobody knows. */
export function failedStep(run: ModelRunDetail): string {
  const options = calibrationOptions(run)
  const search = searchProgress(run)
  if (options && search) {
    const steps = stages(options, run)
    const at = steps.findIndex(({ step }) => step === search.step)
    const step = steps[at]
    return step
      ? `It stopped at step ${at + 1} of ${steps.length}, “${step.name}”, after ${step.done} of ${step.total} model runs.`
      : ''
  }
  const single = modelRunProgress(run)
  if (single) return `It stopped ${RUN_STEPS[single.step]}.`
  return ''
}
