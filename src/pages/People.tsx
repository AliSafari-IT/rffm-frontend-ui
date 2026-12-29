import { useCallback, useEffect, useState } from 'react'
import { ConfirmButton } from '../components/ConfirmButton'
import { ProgramFiles } from '../components/ProgramFiles'
import { SignedIn } from '../components/SignedIn'
import { api, isAdmin, type AccessStatus, type Person, type User } from '../data/api'
import { useAction } from '../data/useAction'

export function People() {
  return (
    <SignedIn title="People">
      {(user) =>
        isAdmin(user) ? (
          <>
            <PeopleList me={user} />
            <ProgramFiles />
          </>
        ) : (
          <p className="lead">Only an admin can see this page.</p>
        )
      }
    </SignedIn>
  )
}

const STATUS: Record<AccessStatus, string> = {
  none: 'Did not ask for access',
  pending: 'Asks for access',
  approved: 'Modeler, can run models',
  rejected: 'Request not approved',
  suspended: 'Suspended',
  revoked: 'Access taken away',
}

const statusOf = (person: Person): AccessStatus => person.status ?? 'none'

/** Who waits for an answer comes first. The API already sorts by e-mail address. */
const waitingFirst = (people: Person[]) =>
  [...people].sort((a, b) => Number(statusOf(b) === 'pending') - Number(statusOf(a) === 'pending'))

function PeopleList({ me }: { me: User }) {
  const [people, setPeople] = useState<Person[]>()
  const { busy, error, run } = useAction()

  const load = useCallback(async () => setPeople(waitingFirst(await api.users())), [])
  useEffect(() => void run(load), [run, load])

  const decide = (person: Person, to: AccessStatus) =>
    run(async () => {
      try {
        await api.setAccess(person.id, statusOf(person), to)
      } catch (refusal) {
        // Another admin may have been faster. The refusal is what counts, also when this fails.
        await load().catch(() => {})
        throw refusal
      }
      await load()
    })

  return (
    <>
      <p className="lead">Everyone who registered. You decide who can run models.</p>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      {!people && busy && <p role="status">Loading…</p>}
      <ul className="rows">
        {people?.map((person) => (
          <li key={person.id}>
            <span>
              <strong>{person.email}</strong>
              <small>
                {isAdmin(person) && 'Admin. '}
                {STATUS[statusOf(person)]}
                {person.id === me.id && '. This is you'}
              </small>
              {person.message && <small className="request">“{person.message}”</small>}
            </span>
            {person.id !== me.id && <Steps person={person} busy={busy} onDecide={decide} />}
          </li>
        ))}
      </ul>
    </>
  )
}

function Steps(props: {
  person: Person
  busy: boolean
  onDecide: (person: Person, to: AccessStatus) => Promise<void>
}) {
  const { person, busy, onDecide } = props
  const status = statusOf(person)
  const button = (label: string, to: AccessStatus, look = '') => (
    <button
      type="button"
      className={`button small ${look}`}
      aria-label={`${label} ${person.email}`}
      disabled={busy}
      onClick={() => void onDecide(person, to)}
    >
      {label}
    </button>
  )
  return (
    <span className="row-actions">
      {status !== 'approved' && button('Approve', 'approved', 'primary')}
      {status === 'pending' && button('Reject', 'rejected')}
      {status === 'approved' && (
        <ConfirmButton
          label="Take access away"
          name={`Take access away from ${person.email}`}
          question="Their computers get no more runs."
          yes="Yes, take it away"
          no="Keep"
          busy={busy}
          onConfirm={() => void onDecide(person, 'revoked')}
        />
      )}
      {status !== 'suspended' && (
        <ConfirmButton
          label="Suspend"
          name={`Suspend ${person.email}`}
          question="They can then do nothing here."
          yes="Yes, suspend"
          no="Keep"
          busy={busy}
          onConfirm={() => void onDecide(person, 'suspended')}
        />
      )}
    </span>
  )
}
