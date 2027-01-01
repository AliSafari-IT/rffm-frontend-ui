import { useCallback, useEffect, useState, type ReactNode } from 'react'
import { api, type Program } from '../data/api'
import { useAction } from '../data/useAction'

/**
 * Shows its content only after the person accepted the licence of the WetSpa program for Linux. The
 * program for Windows comes along when it is there under the same licence.
 */
export function Licensed({
  children,
}: {
  children: (program: Program, windows?: Program) => ReactNode
}) {
  const [programs, setPrograms] = useState<Program[]>()
  const { busy, error, run } = useAction()
  const load = useCallback(async () => setPrograms(await api.programs()), [])
  useEffect(() => void run(load), [run, load])

  const program = programs?.find((each) => each.platform === 'linux-x86_64')
  const windows = programs?.find(
    (each) => each.platform === 'windows-x86_64' && each.accepted_at !== null,
  )
  const accept = (sha256: string) =>
    run(async () => {
      try {
        await api.acceptLicence(sha256)
      } finally {
        // Also after a refusal: the licence may have changed, and the new text must be read.
        await load()
      }
    })

  return (
    <>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      {!programs && busy && <p role="status">Loading…</p>}
      {programs && !program && (
        <p className="note">
          The model is not on this website yet. Please ask the admin to put it here, and come back
          later.
        </p>
      )}
      {program && !program.accepted_at && (
        // A changed text is another licence, with a new box to tick.
        <Licence key={program.licence_sha256} program={program} busy={busy} onAccept={accept} />
      )}
      {program?.accepted_at && children(program, windows)}
    </>
  )
}

function Licence(props: {
  program: Program
  busy: boolean
  onAccept: (sha256: string) => Promise<void>
}) {
  const { program, busy, onAccept } = props
  const [agreed, setAgreed] = useState(false)
  return (
    <form
      className="licence"
      onSubmit={(event) => {
        event.preventDefault()
        void onAccept(program.licence_sha256)
      }}
    >
      <p>
        WetSpa is the model. Its program is ready for you here, but it has a licence. Read and
        accept that first. The commands to install the model appear after that.
      </p>
      <pre className="code" tabIndex={0} role="region" aria-label="Licence of WetSpa">
        {program.licence}
      </pre>
      <label className="switch">
        <input
          type="checkbox"
          checked={agreed}
          onChange={(event) => setAgreed(event.target.checked)}
          required
        />
        <span>I read this licence and accept it</span>
      </label>
      <button className="button primary" disabled={busy || !agreed}>
        Continue
      </button>
    </form>
  )
}
