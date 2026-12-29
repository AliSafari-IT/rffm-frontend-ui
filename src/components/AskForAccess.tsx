import { useId, useState, type FormEvent } from 'react'
import { api, type AccessStatus } from '../data/api'
import { useSession } from '../data/session'
import { useAction } from '../data/useAction'

const TEXT: Record<Exclude<AccessStatus, 'none' | 'approved'>, string> = {
  pending: 'You asked for access. An admin must approve it before you can run models.',
  rejected: 'An admin did not approve your request for access.',
  suspended: 'Your account is suspended. You cannot run models.',
  revoked: 'Your access was taken away. You cannot run models.',
}

/** The sign-in service refuses a longer message. */
const MAX_MESSAGE = 1000

/** For an account that may not run models: why not, and a way to ask. The API checks it again. */
export function AskForAccess({ status }: { status: AccessStatus }) {
  const { refresh } = useSession()
  const { busy, error, run } = useAction()
  const [message, setMessage] = useState('')
  const [emailMe, setEmailMe] = useState(false)
  /** Whether the answer comes by e-mail. Only known right after asking. */
  const [emailSaved, setEmailSaved] = useState<boolean>()
  const countId = useId()
  const left = MAX_MESSAGE - message.length

  const ask = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    void run(async () => {
      const answer = await api.askForAccess(message, emailMe)
      if (emailMe) setEmailSaved(answer.emailMe === true)
      await refresh()
    })
  }

  return (
    <div className="note">
      {status === 'none' || status === 'approved' ? (
        <form className="access-form" onSubmit={ask}>
          <p>To run models, an admin must first approve your account.</p>
          <div className="access-message">
            <label>
              What do you want to use RFFM for? (optional)
              <textarea
                className="app-auth-input"
                name="message"
                rows={8}
                maxLength={MAX_MESSAGE}
                aria-describedby={countId}
                value={message}
                onChange={(event) => setMessage(event.target.value)}
              />
            </label>
            <small id={countId} className="muted">
              {left} of {MAX_MESSAGE} characters left
            </small>
            {/* Always there, so that screen readers notice the text when it comes. */}
            <small role="status">{left <= 0 && 'This is the longest message you can send.'}</small>
          </div>
          <label className="switch">
            <input
              type="checkbox"
              checked={emailMe}
              onChange={(event) => setEmailMe(event.target.checked)}
            />
            <span>E-mail me when an admin answers my request</span>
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
      {/* Outside the form, which goes away: screen readers only notice a change in what was there. */}
      <div role="status">
        {status === 'pending' && emailSaved !== undefined && (
          <p>
            {emailSaved
              ? 'You get an e-mail when an admin answers.'
              : 'Your request was sent, but you will not get an e-mail about the answer. Please check this page again later.'}
          </p>
        )}
      </div>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
    </div>
  )
}
