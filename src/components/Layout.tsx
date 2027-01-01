import { useEffect, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigationType, type Location } from 'react-router'
import { REPO_URL } from '../config'
import { SITE_PAGES } from '../data/pages'
import { AccountMenu } from './AccountMenu'
import { SessionProvider } from './SessionProvider'

const NAV = [
  { to: '/', label: 'Home', end: true },
  ...SITE_PAGES.map((page) => ({ ...page, end: false })),
]

export function Layout() {
  // Every step, also Back, gives a new location object, so the menu closes when a page opens.
  const location = useLocation()
  const [openAt, setOpenAt] = useState<Location>()
  const open = openAt === location
  const { pathname, hash } = location
  const byLink = useNavigationType() !== 'POP'
  // A link far down a page opens the next page at its top. Back returns to the old place.
  useEffect(() => {
    if (byLink && !hash) window.scrollTo(0, 0)
  }, [pathname, hash, byLink])
  return (
    <SessionProvider>
      <div className="shell">
        <a className="skip" href="#main">
          Skip to content
        </a>
        <header className={open ? 'topbar menu-open' : 'topbar'}>
          <div className="brand">
            <Logo />
            <div>
              <div className="brand-name">
                <NavLink to="/" className="brand-home" aria-label="RFFM home">
                  RFFM
                </NavLink>
                <Link to="/guide/limits" className="dev-badge" title="See what RFFM cannot do yet">
                  In development
                </Link>
              </div>
              <small>River Flow &amp; Flood Modelling</small>
            </div>
          </div>
          <button
            type="button"
            className="button small menu-button"
            aria-expanded={open}
            onClick={() => setOpenAt(open ? undefined : location)}
          >
            Menu
          </button>
          <nav aria-label="Main">
            <ul>
              {NAV.map((item) => (
                <li key={item.to}>
                  <NavLink to={item.to} end={item.end}>
                    {item.label}
                  </NavLink>
                </li>
              ))}
            </ul>
          </nav>
          <AccountMenu />
        </header>
        <main id="main">
          <Outlet />
        </main>
        <footer className="footer">
          <span>RFFM Platform, in development.</span>
          <a href={REPO_URL}>Code on GitHub</a>
        </footer>
      </div>
    </SessionProvider>
  )
}

function Logo() {
  return (
    <svg width="28" height="28" viewBox="0 0 32 32" aria-hidden="true">
      <rect width="32" height="32" rx="7" fill="var(--accent)" />
      <path
        d="M4 19c4 0 4-4 8-4s4 4 8 4 4-4 8-4M4 25c4 0 4-4 8-4s4 4 8 4 4-4 8-4"
        fill="none"
        stroke="#fff"
        strokeWidth="2.4"
        strokeLinecap="round"
      />
    </svg>
  )
}
