import type { ReactNode } from 'react'
import { Link, useLocation } from 'react-router'
import { OFFLINE, type User } from '../data/api'
import { useSession } from '../data/session'

/** Shows a page to signed-in people only, and says why when it cannot. */
export function SignedIn({
  title,
  about,
  children,
}: {
  title: string
  /** What the page is for, for people who cannot see it yet. */
  about?: string
  children: (user: User) => ReactNode
}) {
  const { status, user } = useSession()
  const { pathname, hash } = useLocation()
  return (
    <section className="page">
      <h1>{title}</h1>
      {user ? (
        children(user)
      ) : status === 'loading' ? (
        <p role="status">Loading…</p>
      ) : status === 'offline' ? (
        <p role="alert">{OFFLINE}</p>
      ) : (
        <>
          {about && <p className="lead">{about}</p>}
          <p className={about ? undefined : 'lead'}>Please sign in to see this page.</p>
          <Link
            className="button primary"
            to={`/sign-in?next=${encodeURIComponent(pathname + hash)}`}
          >
            Sign in
          </Link>{' '}
          <Link className="button" to="/register">
            Create an account
          </Link>
        </>
      )}
    </section>
  )
}
