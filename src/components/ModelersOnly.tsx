import type { ReactNode } from 'react'
import { useLocation } from 'react-router'
import { isModeler, type User } from '../data/api'
import { aboutPage } from '../data/pages'
import { AskForAccess } from './AskForAccess'
import { SignedIn } from './SignedIn'

/** A page for people who may run models. Others can ask for access here. */
export function ModelersOnly(props: { title: string; children: (user: User) => ReactNode }) {
  const about = aboutPage(useLocation().pathname)
  return (
    <SignedIn title={props.title} about={about}>
      {(user) =>
        isModeler(user) ? (
          props.children(user)
        ) : (
          <>
            {about && <p className="lead">{about}</p>}
            <AskForAccess status={user.status ?? 'none'} />
          </>
        )
      }
    </SignedIn>
  )
}
