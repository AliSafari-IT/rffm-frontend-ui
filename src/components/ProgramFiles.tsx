import { useCallback, useEffect, useRef, useState } from 'react'
import { api, type Program } from '../data/api'
import { SYSTEMS, megabytes } from '../data/programs'
import { useAction } from '../data/useAction'
import { ConfirmButton } from './ConfirmButton'

/** Where an admin puts the WetSpa program that approved people can download. */
export function ProgramFiles() {
  const [programs, setPrograms] = useState<Program[]>()
  const { busy, error, run } = useAction()
  const input = useRef<HTMLInputElement>(null)
  const load = useCallback(async () => setPrograms(await api.programs()), [])
  useEffect(() => void run(load), [run, load])

  const upload = (file: File | undefined) => {
    if (!file) return
    void run(async () => setPrograms(await api.putProgram(file))).finally(() => {
      // The same file can then be chosen again after a problem.
      if (input.current) input.current.value = ''
    })
  }

  return (
    <section>
      <h2>WetSpa program</h2>
      <p>
        Only people whose access you approved can download it, after they accept the licence that is
        in the file. When that licence changes, they must accept it again.
      </p>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      {programs?.length === 0 && <p>There is no program yet, so nobody can install WetSpa.</p>}
      <ul className="rows">
        {programs?.map((program) => (
          <li key={program.platform}>
            <span>
              <strong>
                WetSpa {program.version} for {SYSTEMS[program.platform]}
              </strong>
              <small>
                {megabytes(program.size)}, put here on{' '}
                {new Date(program.uploaded_at).toLocaleDateString()}
              </small>
            </span>
            <ConfirmButton
              label="Remove"
              name={`Remove WetSpa for ${SYSTEMS[program.platform]}`}
              question="Nobody can download it then."
              yes="Yes, remove"
              no="Keep"
              busy={busy}
              onConfirm={() =>
                void run(async () => {
                  await api.removeProgram(program.platform)
                  await load()
                })
              }
            />
          </li>
        ))}
      </ul>
      <label>
        Put a new file here (wetspa-….tar.gz). It takes the place of the one for the same system.{' '}
        <input
          ref={input}
          type="file"
          accept=".gz,application/gzip"
          disabled={busy}
          onChange={(event) => upload(event.target.files?.[0])}
        />
      </label>
      <p role="status">{busy && programs && 'One moment…'}</p>
    </section>
  )
}
