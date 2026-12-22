import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { isModeler, type User } from '../data/api'
import { SignedIn } from './SignedIn'

/** A page for people who may run models. Others read how to get the role. */
export function ModelersOnly(props: {
  title: string
  wide?: boolean
  children: (user: User) => ReactNode
}) {
  return (
    <SignedIn title={props.title} wide={props.wide}>
      {(user) =>
        isModeler(user) ? (
          props.children(user)
        ) : (
          <p className="note">
            To run models, an admin must first give you the role <strong>modeler</strong>. See{' '}
            <Link to="/account">your account</Link>.
          </p>
        )
      }
    </SignedIn>
  )
}
