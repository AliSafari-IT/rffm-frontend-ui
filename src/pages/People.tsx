import { useEffect, useState } from 'react'
import { SignedIn } from '../components/SignedIn'
import { api, isAdmin, type User } from '../data/api'
import { useAction } from '../data/useAction'

export function People() {
  return (
    <SignedIn title="People">
      {(user) =>
        isAdmin(user) ? (
          <PeopleList me={user} />
        ) : (
          <p className="lead">Only an admin can see this page.</p>
        )
      }
    </SignedIn>
  )
}

function PeopleList({ me }: { me: User }) {
  const [people, setPeople] = useState<User[]>()
  const { busy, error, run } = useAction()

  useEffect(() => void run(async () => setPeople(await api.users())), [run])

  const setModeler = (id: string, modeler: boolean) =>
    run(async () => {
      const changed = await api.setModeler(id, modeler)
      setPeople((before) => before?.map((person) => (person.id === id ? changed : person)))
    })

  return (
    <>
      <p className="lead">Everyone who registered. A modeler can run models.</p>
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
              {person.id === me.id && <small>This is you</small>}
            </span>
            {isAdmin(person) ? (
              <span className="muted">Admin, can run models</span>
            ) : (
              <label className="switch">
                <input
                  type="checkbox"
                  role="switch"
                  aria-label={`Modeler: ${person.email}`}
                  checked={person.roles.includes('modeler')}
                  disabled={busy}
                  onChange={(event) => void setModeler(person.id, event.target.checked)}
                />
                Modeler
              </label>
            )}
          </li>
        ))}
      </ul>
    </>
  )
}
