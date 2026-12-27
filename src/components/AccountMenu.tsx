import { SignOut } from '@asafarim/app-auth/react'
import { NavLink, useLocation } from 'react-router'
import { AUTH_BASE_URL } from '../config'
import { isAdmin } from '../data/api'
import { useSession } from '../data/session'

/** "Sign in", or the account of the signed-in person. Empty while the API does not answer. */
export function AccountMenu() {
  const { status, user } = useSession()
  const { pathname } = useLocation()
  if (status !== 'ready') return null
  return (
    <nav aria-label="Account" className="account-menu">
      <ul>
        {user ? (
          <>
            {isAdmin(user) && (
              <li>
                <NavLink to="/people">People</NavLink>
              </li>
            )}
            <li>
              <NavLink to="/account" title={user.email}>
                Account
              </NavLink>
            </li>
            <li>
              {/* A new page starts without the message that signing out failed. */}
              <SignOut key={pathname} basePath={AUTH_BASE_URL} />
            </li>
          </>
        ) : (
          <li>
            <NavLink to="/sign-in">Sign in</NavLink>
          </li>
        )}
      </ul>
    </nav>
  )
}
