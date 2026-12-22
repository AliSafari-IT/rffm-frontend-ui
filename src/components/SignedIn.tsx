import type { ReactNode } from 'react'
import { Link, useLocation } from 'react-router'
import { OFFLINE, type User } from '../data/api'
import { useSession } from '../data/session'

/** Shows a page to signed-in people only, and says why when it cannot. */
export function SignedIn({
  title,
  wide = false,
  children,
}: {
  title: string
  /** For a page with charts and tables. */
  wide?: boolean
  children: (user: User) => ReactNode
}) {
  const { status, user } = useSession()
  const { pathname } = useLocation()
  return (
    <section className={wide ? 'page wide' : 'page narrow'}>
      <h1>{title}</h1>
      {user ? (
        children(user)
      ) : status === 'loading' ? (
        <p role="status">Loading…</p>
      ) : status === 'offline' ? (
        <p role="alert">{OFFLINE}</p>
      ) : (
        <>
          <p className="lead">Please sign in to see this page.</p>
          <Link className="button primary" to={`/sign-in?next=${encodeURIComponent(pathname)}`}>
            Sign in
          </Link>
        </>
      )}
    </section>
  )
}
