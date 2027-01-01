import { useCallback, type ReactNode } from 'react'
import { Link, useLocation } from 'react-router'
import { api, isModelRun, isModeler, type User } from '../data/api'
import { useSession } from '../data/session'
import { once, usePolling } from '../data/usePolling'

interface FirstStep {
  title: string
  text: string
  done: boolean
  action: ReactNode
}

/** The way from a first visit to a first run, with the step that comes next. Gone when all is done. */
export function FirstSteps() {
  const { status, user } = useSession()
  if (status !== 'ready') return null
  return user && isModeler(user) ? <ModelerSteps user={user} /> : <Steps user={user} />
}

/** Only people who may run models have computers and runs to ask for. */
function ModelerSteps({ user }: { user: User }) {
  const load = useCallback(async () => {
    const [computers, runs] = await Promise.all([api.computers(), api.runs(0)])
    const seen = computers
      .filter((computer) => computer.last_seen_at !== null)
      .sort((a, b) => Date.parse(b.last_seen_at!) - Date.parse(a.last_seen_at!))
    return {
      // The one with the last contact. The setup page only looks at the computer in its address.
      connected: seen[0]?.id,
      // Linked, but its installation was never finished.
      waiting: computers.find((computer) => computer.last_seen_at === null)?.id,
      // An admin also gets the runs of other people. A check of the input data is not a run.
      ran: runs.some(
        (run) =>
          run.owner_id === user.id &&
          run.status === 'succeeded' &&
          (isModelRun(run) || run.type === 'calibrate_basin'),
      ),
    }
  }, [user.id])
  const { data } = usePolling(load, once)
  // Without an answer it is not known which step is next, and a wrong one would mislead.
  if (!data || data.ran) return null
  return <Steps user={user} {...data} />
}

function Steps(props: { user: User | null; connected?: string; waiting?: string }) {
  const { user, connected, waiting } = props
  const { pathname } = useLocation()
  const modeler = user !== null && isModeler(user)
  const asked = user?.status === 'pending'
  const steps: FirstStep[] = [
    {
      title: 'Create an account',
      text: 'You only need an e-mail address. There is no password.',
      done: user !== null,
      action: (
        <>
          <Link className="button primary" to="/register">
            Create an account
          </Link>{' '}
          <Link className="button" to="/sign-in">
            Sign in
          </Link>
        </>
      ),
    },
    {
      title: 'Get access',
      text: asked
        ? 'Your request is with an admin. You can go on when it is approved.'
        : 'Ask for access on your account page. An admin approves it.',
      done: modeler,
      // The account page has the form itself.
      action: pathname !== '/account' && (
        <Link className="button primary" to="/account">
          {asked ? 'See your request' : 'Ask for access'}
        </Link>
      ),
    },
    {
      title: 'Get WetSpa on your computer',
      text: 'WetSpa is the model. It comes ready to run, for Linux or for WSL on Windows. You accept its licence, and link the computer to this website.',
      done: connected !== undefined,
      action: (
        <Link
          className="button primary"
          to={`/account/computer${waiting ? `?computer=${waiting}` : ''}#wetspa`}
        >
          Get WetSpa
        </Link>
      ),
    },
    {
      title: 'Run the example basin',
      text: 'A real river with measured flow, to see that everything works. Then use your own basin.',
      done: false,
      action: (
        <Link className="button primary" to={`/account/computer?computer=${connected}#first-run`}>
          Run the example
        </Link>
      ),
    },
  ]
  const next = steps.find((step) => !step.done)
  return (
    <section className="first-steps" aria-labelledby="first-steps">
      <h2 id="first-steps">{user ? 'Your next steps' : 'How to start'}</h2>
      <ol>
        {steps.map((step) => (
          <li
            key={step.title}
            className={step.done ? 'done' : undefined}
            aria-current={step === next ? 'step' : undefined}
          >
            <h3>
              {step.title}
              {step.done && <small>Done</small>}
            </h3>
            {!step.done && <p>{step.text}</p>}
            {step === next && step.action}
          </li>
        ))}
      </ol>
    </section>
  )
}
