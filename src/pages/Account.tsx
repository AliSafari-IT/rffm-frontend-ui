import { Passkeys, SignOut } from '@asafarim/app-auth/react'
import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { AskForAccess } from '../components/AskForAccess'
import { ConfirmButton } from '../components/ConfirmButton'
import { FirstSteps } from '../components/FirstSteps'
import { SignedIn } from '../components/SignedIn'
import { UpdateNotices } from '../components/UpdateNotice'
import { AUTH_BASE_URL } from '../config'
import { api, isAdmin, isModeler, type Computer } from '../data/api'
import { useAction } from '../data/useAction'

export function Account() {
  return (
    <SignedIn title="Your account">
      {(user) => (
        <>
          <p className="lead">{user.email}</p>
          <FirstSteps />
          <h2>Access</h2>
          {isModeler(user) ? (
            <p>
              You are <strong>{isAdmin(user) ? 'admin' : 'modeler'}</strong>.{' '}
              {isAdmin(user)
                ? 'You can run models, and decide who else can.'
                : 'You can run models on your linked computers.'}
            </p>
          ) : (
            <AskForAccess status={user.status ?? 'none'} />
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
  const { busy, error, run } = useAction()

  useEffect(() => void run(async () => setComputers(await api.computers())), [run])

  const unlink = (id: string) =>
    run(async () => {
      await api.unlinkComputer(id)
      setComputers((before) => before?.filter((computer) => computer.id !== id))
    })

  return (
    <section aria-labelledby="computers">
      <h2 id="computers">Linked computers</h2>
      <p>
        Models run on your own computer, by a small program called the runner. The setup page takes
        you through it: link the computer with a token, get WetSpa and the runner, and run a model.
        A linked computer receives only your runs.
      </p>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      {computers?.length === 0 && <p className="muted">No computers yet.</p>}
      <UpdateNotices computers={computers} />
      <ul className="rows">
        {computers?.map((computer) => (
          <ComputerRow key={computer.id} computer={computer} busy={busy} onUnlink={unlink} />
        ))}
      </ul>
      <Link className="button primary" to="/account/computer">
        Set up a computer
      </Link>{' '}
      <Link className="button" to="/account/computer#wetspa">
        Get WetSpa
      </Link>
      <p className="muted">
        WetSpa does not update by itself. See{' '}
        <Link to="/account/computer#update">how to update a computer</Link>.
      </p>
    </section>
  )
}

function ComputerRow(props: {
  computer: Computer
  busy: boolean
  onUnlink: (id: string) => Promise<void>
}) {
  const { computer, busy, onUnlink } = props
  const seen = computer.last_seen_at
  return (
    <li>
      <span>
        <strong>{computer.name}</strong>
        <small>
          {seen ? (
            `Last contact: ${new Date(seen).toLocaleString()}`
          ) : (
            <>
              Not connected yet.{' '}
              <Link to={`/account/computer?computer=${computer.id}`}>Finish the setup</Link>
            </>
          )}
        </small>
      </span>
      <ConfirmButton
        label="Unlink"
        name={`Unlink ${computer.name}`}
        question="Its token stops working."
        yes="Yes, unlink"
        no="Keep"
        busy={busy}
        onConfirm={() => void onUnlink(computer.id)}
      />
    </li>
  )
}
