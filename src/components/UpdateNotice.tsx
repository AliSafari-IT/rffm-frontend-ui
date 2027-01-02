import { Link, useLocation } from 'react-router'
import { api, type Computer } from '../data/api'
import { useNow } from '../data/useNow'
import { once, usePolling } from '../data/usePolling'

const DAY_MS = 24 * 60 * 60 * 1000

/** In the time zone of the person, as the list of computers shows it. */
const localDay = (moment: string) =>
  new Date(moment).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })

const needsUpdate = (computer: Computer) => (computer.updates?.length ?? 0) > 0

/** Says that a linked computer has an older model or runner than there is. Else nothing. */
export function UpdateNotice({ computer }: { computer: Computer }) {
  const here = useLocation().pathname === '/account/computer'
  const now = useNow(true)
  if (!needsUpdate(computer)) return null
  const old = computer.updates!
  const what =
    old.length > 1
      ? 'a newer WetSpa and a newer runner'
      : old[0] === 'wetspa'
        ? 'a newer WetSpa'
        : 'a newer runner'
  // A person with more computers may have updated another one, or no longer use this one.
  const last = computer.last_seen_at
  const away = last !== null && now - Date.parse(last) > DAY_MS
  return (
    <p role="status" className="note">
      <strong>An update is ready for {computer.name}.</strong> There is {what}. Update it on that
      computer itself.{' '}
      {away &&
        `It last had contact on ${localDay(last)}. If you no longer use it, unlink it on your account page. `}
      {here ? (
        'This message goes away by itself after the update.'
      ) : (
        <Link to="/account/computer#update">See how to update</Link>
      )}
    </p>
  )
}

export function UpdateNotices({ computers }: { computers: Computer[] | undefined }) {
  return computers?.map((computer) => <UpdateNotice key={computer.id} computer={computer} />)
}

/** For a page that does not know the computers itself. Only for people who may have them. */
export function MyUpdates() {
  const { data } = usePolling(api.computers, once)
  return <UpdateNotices computers={data} />
}
