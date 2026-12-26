import type { FormEvent } from 'react'
import { api, type AccessStatus } from '../data/api'
import { useSession } from '../data/session'
import { useAction } from '../data/useAction'

const TEXT: Record<Exclude<AccessStatus, 'none' | 'approved'>, string> = {
  pending: 'You asked for access. An admin must approve it before you can run models.',
  rejected: 'An admin did not approve your request for access.',
  suspended: 'Your account is suspended. You cannot run models.',
  revoked: 'Your access was taken away. You cannot run models.',
}

/** For an account that may not run models: why not, and a way to ask. The API checks it again. */
export function AskForAccess({ status }: { status: AccessStatus }) {
  const { refresh } = useSession()
  const { busy, error, run } = useAction()

  const ask = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const message = String(new FormData(event.currentTarget).get('message') ?? '')
    void run(async () => {
      await api.askForAccess(message)
      await refresh()
    })
  }

  return (
    <div className="note">
      {status === 'none' || status === 'approved' ? (
        <form className="access-form" onSubmit={ask}>
          <p>To run models, an admin must first approve your account.</p>
          <label>
            What do you want to use RFFM for? (optional)
            <textarea className="app-auth-input" name="message" rows={3} maxLength={1000} />
          </label>
          <button className="button primary" disabled={busy}>
            Ask for access
          </button>
        </form>
      ) : (
        <>
          <p>{TEXT[status]}</p>
          <button
            type="button"
            className="button small"
            disabled={busy}
            onClick={() => void run(refresh)}
          >
            Check again
          </button>
        </>
      )}
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
    </div>
  )
}
