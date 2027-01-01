import { Register, SignIn } from '@asafarim/app-auth/react'
import type { ReactNode } from 'react'
import { Navigate, useSearchParams } from 'react-router'
import { AUTH_BASE_URL } from '../config'
import { OFFLINE } from '../data/api'
import { useSession } from '../data/session'

const PAGES_AFTER_SIGN_IN =
  /^\/(account(\/computer)?(#[\w-]+)?|people|prepare|scenarios|runs(\/[\w-]+)?)$/

export function SignInPage() {
  const { refresh } = useSession()
  return (
    <Form title="Sign in" intro="We send a code to your e-mail address. There is no password.">
      <SignIn
        basePath={AUTH_BASE_URL}
        registerHref="/register"
        signInHref="/sign-in"
        onSignedIn={() => void refresh()}
      />
    </Form>
  )
}

export function RegisterPage() {
  const { refresh } = useSession()
  return (
    <Form
      title="Create an account"
      intro="To run models, you also need access. You ask for it after you register, and an admin approves it."
    >
      <Register
        basePath={AUTH_BASE_URL}
        registerHref="/register"
        signInHref="/sign-in"
        onSignedIn={() => void refresh()}
      />
    </Form>
  )
}

function Form({ title, intro, children }: { title: string; intro: string; children: ReactNode }) {
  const { status, user } = useSession()
  const [search] = useSearchParams()
  const next = search.get('next') ?? ''
  if (user) return <Navigate to={PAGES_AFTER_SIGN_IN.test(next) ? next : '/account'} replace />
  return (
    <section className="page">
      <h1>{title}</h1>
      {status === 'offline' ? (
        <p role="alert">{OFFLINE}</p>
      ) : (
        <div className="form-body">
          <p className="muted">{intro}</p>
          {children}
        </div>
      )}
    </section>
  )
}
