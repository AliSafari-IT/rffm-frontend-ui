import { Passkeys, SignOut } from '@asafarim/app-auth/react'
import { useEffect, useState, type FormEvent } from 'react'
import { SignedIn } from '../components/SignedIn'
import { AUTH_BASE_URL } from '../config'
import { api, isAdmin, isModeler, type Computer } from '../data/api'
import { useSession } from '../data/session'
import { useAction } from '../data/useAction'

export function Account() {
  const { refresh } = useSession()
  return (
    <SignedIn title="Your account">
      {(user) => (
        <>
          <p className="lead">{user.email}</p>
          <h2>Role</h2>
          {isModeler(user) ? (
            <p>
              You are <strong>{isAdmin(user) ? 'admin' : 'modeler'}</strong>.{' '}
              {isAdmin(user)
                ? 'You can run models, and give other people the role modeler.'
                : 'You can run models on your linked computers.'}
            </p>
          ) : (
            <div className="note">
              <p>
                You have no role yet. To run models, an admin must first give you the role{' '}
                <strong>modeler</strong>.
              </p>
              <button type="button" className="button small" onClick={() => void refresh()}>
                Check again
              </button>
            </div>
          )}
          {isModeler(user) && <Computers />}
          <Passkeys basePath={AUTH_BASE_URL} />
          <p className="muted">
            With a passkey you sign in with your fingerprint, face or screen lock instead of a code.
          </p>
          <h2>Other devices</h2>
          <SignOut basePath={AUTH_BASE_URL} everywhere />
        </>
      )}
    </SignedIn>
  )
}

function Computers() {
  const [computers, setComputers] = useState<Computer[]>()
  const [name, setName] = useState('')
  const [linked, setLinked] = useState<{ name: string; token: string }>()
  const { busy, error, run } = useAction()

  useEffect(() => void run(async () => setComputers(await api.computers())), [run])

  const link = (event: FormEvent) => {
    event.preventDefault()
    void run(async () => {
      const { token, ...computer } = await api.linkComputer(name)
      setComputers((before = []) => [...before, computer])
      setLinked({ name: computer.name, token })
      setName('')
    })
  }
  const unlink = (id: string) =>
    run(async () => {
      await api.unlinkComputer(id)
      setComputers((before) => before?.filter((computer) => computer.id !== id))
    })

  return (
    <section aria-labelledby="computers">
      <h2 id="computers">Linked computers</h2>
      <p>
        Models run on your own computer, by a small program called the runner. Link each computer
        that runs models for you. It receives only your runs.
      </p>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      {linked && <Token {...linked} onClose={() => setLinked(undefined)} />}
      {computers?.length === 0 && <p className="muted">No computers yet.</p>}
      <ul className="rows">
        {computers?.map((computer) => (
          <ComputerRow key={computer.id} computer={computer} busy={busy} onUnlink={unlink} />
        ))}
      </ul>
      <form className="link-form" onSubmit={link}>
        <label>
          Name of the computer
          <input
            className="app-auth-input"
            value={name}
            onChange={(event) => setName(event.target.value)}
            maxLength={100}
            pattern=".*\S.*"
            placeholder="Office PC"
            required
          />
        </label>
        <button className="button primary" disabled={busy}>
          Link a computer
        </button>
      </form>
    </section>
  )
}

function ComputerRow(props: {
  computer: Computer
  busy: boolean
  onUnlink: (id: string) => Promise<void>
}) {
  const { computer, busy, onUnlink } = props
  const [asking, setAsking] = useState(false)
  const seen = computer.last_seen_at
  return (
    <li>
      <span>
        <strong>{computer.name}</strong>
        <small>
          {seen ? `Last contact: ${new Date(seen).toLocaleString()}` : 'Not connected yet'}
        </small>
      </span>
      {asking ? (
        <span className="row-actions" role="group" aria-label={`Unlink ${computer.name}?`}>
          <span>Its token stops working.</span>
          <button
            type="button"
            className="button small danger"
            disabled={busy}
            onClick={() => void onUnlink(computer.id)}
          >
            Yes, unlink
          </button>
          <button type="button" className="button small" onClick={() => setAsking(false)}>
            Keep
          </button>
        </span>
      ) : (
        <button
          type="button"
          className="button small"
          aria-label={`Unlink ${computer.name}`}
          onClick={() => setAsking(true)}
        >
          Unlink
        </button>
      )}
    </li>
  )
}

function Token({ name, token, onClose }: { name: string; token: string; onClose: () => void }) {
  const [message, setMessage] = useState('')
  const copy = () =>
    navigator.clipboard.writeText(token).then(
      () => setMessage('Copied.'),
      () => setMessage('Your browser did not allow copying. Select the token and copy it.'),
    )
  return (
    <div className="note" role="group" aria-label={`Token for ${name}`}>
      <p>
        <strong>{name} is linked.</strong> This is its token. You see it only once, so save it now.
        Anyone who has it can receive your runs.
      </p>
      <code className="token">{token}</code>
      <p>
        On that computer, make a file that only you can read, and paste the token in it. Then start
        the runner.
      </p>
      <pre className="code">
        {'install -m 600 /dev/null ~/.config/rffm/token\nnano ~/.config/rffm/token'}
      </pre>
      <div className="row-actions">
        <button type="button" className="button small primary" onClick={() => void copy()}>
          Copy the token
        </button>
        <button type="button" className="button small" onClick={onClose}>
          I saved it
        </button>
        <span role="status">{message}</span>
      </div>
    </div>
  )
}
