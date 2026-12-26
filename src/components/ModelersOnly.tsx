import type { ReactNode } from 'react'
import { isModeler, type User } from '../data/api'
import { AskForAccess } from './AskForAccess'
import { SignedIn } from './SignedIn'

/** A page for people who may run models. Others can ask for access here. */
export function ModelersOnly(props: { title: string; children: (user: User) => ReactNode }) {
  return (
    <SignedIn title={props.title}>
      {(user) =>
        isModeler(user) ? props.children(user) : <AskForAccess status={user.status ?? 'none'} />
      }
    </SignedIn>
  )
}
