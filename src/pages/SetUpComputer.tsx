import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { Link, useLocation, useNavigate, useSearchParams } from 'react-router'
import { UpdateNotices } from '../components/UpdateNotice'
import { ModelersOnly } from '../components/ModelersOnly'
import { Licensed } from '../components/Licensed'
import { api, programUrl, type Computer, type Program } from '../data/api'
import {
  CONFIGURE,
  INSTALL,
  LOG,
  EXAMPLE,
  SAVE_TOKEN,
  START,
  STAY_ON,
  TOOLS,
  UPDATE,
  BUILD_MAP_TOOL,
} from '../data/computerSetup'
import { agoText, dayText } from '../data/dates'
import { megabytes } from '../data/programs'
import { useAction } from '../data/useAction'
import { isConnected, useLinked } from '../data/useBasins'
import { useNow } from '../data/useNow'
import { Code, Page } from './guide/parts'

/** From a computer with nothing on it to a first run, in the order in which it must be done. */
export function SetUpComputer() {
  return <ModelersOnly title="Set up a computer">{() => <Steps />}</ModelersOnly>
}

function Steps() {
  // The address keeps the computer, so that a reload does not lose the place.
  const [search, setSearch] = useSearchParams()
  const id = search.get('computer')
  /** The computer that was linked just now, with its token, which exists nowhere else. */
  const [fresh, setFresh] = useState<Computer & { token: string }>()
  const { computers, error } = useLinked()
  const now = useNow(true, 1000)
  const computer =
    computers?.find((each) => each.id === id) ?? (fresh?.id === id ? fresh : undefined)
  const connected = computer !== undefined && isConnected(computer, now)

  const token = fresh?.id === id ? fresh?.token : undefined

  // The page appears after the session is known, which is too late for the browser to go there.
  const { hash } = useLocation()
  useEffect(() => {
    if (hash) document.getElementById(hash.slice(1))?.scrollIntoView?.()
  }, [hash])

  const linked = (added: Computer & { token: string }) => {
    setFresh(added)
    setSearch({ computer: added.id }, { replace: true })
  }

  return (
    <>
      <p className="lead">
        Models run on your own computer, by a small program called the runner. Link the computer
        with a token first, then install the model and the runner, start the runner, and run a
        model.
      </p>
      <p>
        Do this on the computer that will run the models. It needs Linux, or{' '}
        <a href="https://learn.microsoft.com/windows/wsl/install">WSL</a> on Windows. Open a
        terminal there, and paste each block of commands as a whole.
      </p>
      <p>
        Is the computer set up already? Then you only have to <a href="#update">update it</a> now
        and then.
      </p>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
      <ol className="setup-steps">
        <Step title="Link this computer with a token" done={connected}>
          {computer ? (
            <Token key={computer.id} computer={computer} token={token} onLinked={linked} />
          ) : (
            <LinkForm onLinked={linked} />
          )}
        </Step>
        <Step id="wetspa" title="Get WetSpa and the runner" done={connected}>
          <Install linked={computer !== undefined} />
        </Step>
        <Step title="Start the runner" done={connected}>
          <Start computer={computer} connected={connected} now={now} />
        </Step>
        <Step id="first-run" title="Run a model" done={false}>
          <FirstRun computer={computer} connected={connected} />
        </Step>
      </ol>
      <Update computers={computers} />
    </>
  )
}

function Step(props: { id?: string; title: string; done: boolean; children: ReactNode }) {
  return (
    <li id={props.id} className={props.done ? 'done' : undefined}>
      <h2>
        {props.title}
        {props.done && <small>Done</small>}
      </h2>
      {props.children}
    </li>
  )
}

function Install({ linked }: { linked: boolean }) {
  return (
    <Licensed>
      {(program, windows) => (
        <>
          {!linked && (
            <p className="note">
              <strong>First link this computer in step 1.</strong> The commands below need its
              token.
            </p>
          )}
          <p>
            You do this once on each computer. Install these tools first. This is for Ubuntu, Debian
            and WSL:
          </p>
          <Code name="Tools">{TOOLS}</Code>
          <p>
            Get the model and the runner. The command uses the token that you saved in step 1, and
            takes a few minutes:
          </p>
          <Code name="Model and runner">{INSTALL}</Code>
          <p>
            Make the settings of the runner, and get a real example basin. Your basins go in the
            folder <code>rffm-workspace</code> in your home folder:
          </p>
          <Code name="Settings and example basin">{CONFIGURE}</Code>
          <p>
            The last two blocks each end with a line that starts with “Ready”. If you do not see it,
            read the message above it, solve that, and paste the block again.
          </p>
          <p className="muted">
            To use the model without this website, you can also{' '}
            <a href={programUrl(program.platform)}>download the file</a> of WetSpa {program.version}{' '}
            ({megabytes(program.size)}), and follow <Page to="install">Install the model</Page> in
            the guide.
          </p>
          {windows && (
            <p className="muted">
              There is also <a href={programUrl(windows.platform)}>a file for Windows</a> (
              {megabytes(windows.size)}), to use the model in PowerShell without WSL. It cannot take
              runs from this website: only the runner can, and that needs WSL.
            </p>
          )}
        </>
      )}
    </Licensed>
  )
}

function Update({ computers }: { computers: Computer[] | undefined }) {
  const [programs, setPrograms] = useState<Program[]>()
  // Only for the date. The section is complete without it.
  useEffect(() => {
    api.programs().then(setPrograms, () => {})
  }, [])
  const model = programs?.find((each) => each.platform === 'linux-x86_64')
  return (
    <section id="update" className="setup-update" aria-labelledby="update-title">
      <h2 id="update-title">Update later</h2>
      <p>
        WetSpa and the other programs on your computer do not update by themselves. A new version on
        this website changes nothing for you until you update. You do not have to set up the
        computer again: the link, your settings and your basins stay, and so do the results that you
        have.
      </p>
      <UpdateNotices computers={computers} />
      {model && (
        <p>
          <strong>
            The WetSpa on this website is from {dayText(model.uploaded_at.slice(0, 10))}
          </strong>{' '}
          (version {model.version}). Update if you installed it on or before that day, or when a
          page asks for a newer runner.
        </p>
      )}
      <p>
        First wait until no run is active, because a run that is stopped begins again. Then paste
        this on the computer. It updates WetSpa, the runner, and the map tool if you have it:
      </p>
      <Code name="Update everything">{UPDATE}</Code>
      <ul>
        <li>
          It ends with a line that starts with “Ready”. If you do not see it, read the message above
          it, solve that, and paste the block again.
        </li>
        <li>
          “The requested URL returned error: 403” can mean that the licence changed. Read and accept
          the new one in <a href="#wetspa">step 2</a>.
        </li>
        <li>
          Do you start the runner by hand? Stop it with Ctrl+C first. Leave out the line with{' '}
          <code>systemctl</code>, and start the runner again at the end.
        </li>
        <li>
          Do you make maps with Docker? Then also build the map tool again:
          <Code name="Map tool in Docker">{BUILD_MAP_TOOL}</Code>
        </li>
        <li>
          For flood maps, the runner decides which SFINCS it uses. With Docker, a new version comes
          by itself with the next flood run.
        </li>
        <li>
          A new model can give slightly different results. Run a basin again before you compare it
          with an older run.
        </li>
      </ul>
    </section>
  )
}

type OnLinked = (computer: Computer & { token: string }) => void

function LinkForm({ onLinked }: { onLinked: OnLinked }) {
  const [name, setName] = useState('')
  const { busy, error, run } = useAction()
  const link = (event: FormEvent) => {
    event.preventDefault()
    void run(async () => onLinked(await api.linkComputer(name)))
  }
  return (
    <>
      <p>
        Give the computer a name that you recognise. You then get a token, which is the key of this
        computer.
      </p>
      <form className="link-form" onSubmit={link}>
        <label>
          Name of the computer
          <input
            className="app-auth-input"
            value={name}
            onChange={(event) => setName(event.target.value)}
            maxLength={100}
            pattern=".*\S.*"
            placeholder="Office PC"
            required
          />
        </label>
        <button className="button primary" disabled={busy}>
          Link this computer
        </button>
      </form>
      <Problem text={error} />
    </>
  )
}

function Token(props: { computer: Computer; token: string | undefined; onLinked: OnLinked }) {
  const { computer, token, onLinked } = props
  const [message, setMessage] = useState('')
  const { busy, error, run } = useAction()
  const copy = (text: string) =>
    navigator.clipboard.writeText(text).then(
      () => setMessage('Copied.'),
      () => setMessage('Your browser did not allow copying. Select the token and copy it.'),
    )
  // The website keeps no token, so a lost one is replaced by linking the computer again.
  const renew = () =>
    run(async () => {
      await api.unlinkComputer(computer.id)
      onLinked(await api.linkComputer(computer.name))
    })

  if (!token) {
    return (
      <>
        <p>
          <strong>{computer.name} is linked.</strong> Its token was shown once.
        </p>
        {!computer.last_seen_at && (
          <p>
            Did you not save it?{' '}
            <button
              type="button"
              className="button small"
              disabled={busy}
              onClick={() => void renew()}
            >
              Get a new token
            </button>
          </p>
        )}
        <Problem text={error} />
      </>
    )
  }
  return (
    <>
      <div className="note" role="group" aria-label={`Token for ${computer.name}`}>
        <p>
          <strong>{computer.name} is linked.</strong> This is its token. You see it only once. Keep
          it to yourself, because anyone who has it can receive your runs.
        </p>
        <code className="token">{token}</code>
        <div className="row-actions">
          <button type="button" className="button small primary" onClick={() => void copy(token)}>
            Copy the token
          </button>
          <span role="status">{message}</span>
        </div>
      </div>
      <p>
        Now save it on the computer. Paste this command in the terminal and press Enter. It asks for
        the token: copy the token above, paste it there and press Enter again. The token stays
        invisible while you paste it.
      </p>
      <Code name="Save the token">{SAVE_TOKEN}</Code>
    </>
  )
}

function Start(props: { computer: Computer | undefined; connected: boolean; now: number }) {
  const { computer, connected, now } = props
  return (
    <>
      <p>From now on the runner starts by itself when you sign in to the computer.</p>
      <Code name="Start the runner">{START}</Code>
      {!computer ? (
        <p className="muted">First link the computer in step 1.</p>
      ) : connected ? (
        <p role="status" className="connection">
          <span className="done">{computer.name} is connected.</span>
        </p>
      ) : (
        <div className="note">
          <p role="status">
            <strong>Waiting for {computer.name}.</strong>{' '}
            {computer.last_seen_at
              ? `Last contact ${agoText(computer.last_seen_at, now)}.`
              : 'This changes by itself, within a minute after the runner starts.'}
          </p>
        </div>
      )}
      {!connected && (
        <details>
          <summary>It does not connect</summary>
          <ul>
            <li>
              “Unit rffm-runner.service not found” means that step 2 is not finished. Paste its last
              block again.
            </li>
            <li>
              “Failed to connect to bus” in WSL means that systemd is off. Start the runner by hand
              with <code>PATH=~/rffm/bin:$PATH rffm-runner</code>, and leave that terminal open.
            </li>
            <li>For anything else, see what the runner says:</li>
          </ul>
          <Code name="Log of the runner">{LOG}</Code>
          <p>
            The guide explains the messages in <Page to="problems">When something goes wrong</Page>.
          </p>
        </details>
      )}
      <p>
        The runner stops when you sign out of the computer. To keep it on after that, give this
        command once:
      </p>
      <Code name="Keep it on">{STAY_ON}</Code>
    </>
  )
}

function FirstRun({ computer, connected }: { computer?: Computer; connected: boolean }) {
  const navigate = useNavigate()
  const { busy, error, run } = useAction()
  const files = computer?.basins?.settings
  const example = files?.some((file) => file.path === EXAMPLE && !file.problem)
  // A runner that shares no list may still have the basin.
  const missing = connected && files !== undefined && !example
  const start = () =>
    run(async () => {
      const started = await api.startRun(EXAMPLE)
      await navigate(`/runs/${started.id}`)
    })
  return (
    <>
      <p>
        Test everything with the example basin, the Illinois River at Tahlequah in Oklahoma. The
        page of the run shows how far it is. When it is finished, press “Open the results” there.
        The basin has measured flow and is already calibrated, so the aggregated measure (AM) should
        be about 0.85.
      </p>
      <button
        type="button"
        className="button primary"
        disabled={busy || !connected || missing}
        onClick={() => void start()}
      >
        Run the example basin
      </button>
      {!connected && <p className="muted">You can press this when the computer is connected.</p>}
      {missing && (
        <p className="note" role="status">
          The example basin is not in the list of {computer?.name} yet. The runner looks once a
          minute. If it stays away, paste the last block of step 2 again.
        </p>
      )}
      <Problem text={error} />
      <h3>Then use your own basin</h3>
      <ol>
        <li>
          <Page to="your-data">Collect your data</Page>: the maps, rainfall, evaporation and
          measured flow.
        </li>
        <li>
          <Page to="prepare">Prepare your basin</Page> in a folder inside{' '}
          <code>rffm-workspace</code>. It appears on this website by itself.
        </li>
        <li>
          <Link to="/runs">Run the model once</Link>, and look at the results.
        </li>
        <li>
          <Link to="/runs/new-calibration">Set up a calibration</Link>, to fit the model to your
          measured flow.
        </li>
      </ol>
    </>
  )
}

const Problem = ({ text }: { text: string }) =>
  text ? (
    <p role="alert" className="error">
      {text}
    </p>
  ) : null
