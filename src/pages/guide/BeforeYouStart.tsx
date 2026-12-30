import { Link } from 'react-router'
import { Note, Page, Table } from './parts'

export function BeforeYouStart() {
  return (
    <>
      <h1>Before you start</h1>
      <p className="lead">
        You need a computer, some data of your basin, and an account if you want to work from this
        website.
      </p>

      <h2>What you should know</h2>
      <p>
        You do not have to be a programmer. You will copy commands into a terminal and change a few
        lines in a text file. It helps if you have used a GIS program such as QGIS, and if you know
        the river: a wrong map or a wrong rain gauge is easier to see when you know the place.
      </p>

      <h2>Your computer</h2>
      <Table
        caption="What the computer needs"
        head={['Part', 'Needed', 'Remark']}
        rows={[
          [
            'System',
            'Linux',
            'On Windows, use WSL (Windows Subsystem for Linux). The runner can work on macOS too, but the steps in this guide are written for Linux.',
          ],
          ['Python', '3.11 or newer', 'For the model commands and the runner'],
          ['Git', 'Any recent version', 'To get the runner and the map tool'],
          ['Docker', 'Any recent version', 'For the map tool, which brings its own QGIS'],
          [
            'Processor',
            'Any',
            'A calibration can use several cores at the same time. More cores make it faster.',
          ],
        ]}
      />
      <p>How long one model run takes depends on the size of the basin and the number of steps:</p>
      <Table
        caption="Rough time of one run with every grid cell, on one processor core"
        head={['Basin', 'Record', 'Time']}
        rows={[
          ['50,000 cells', '10 years, daily', 'about 15 seconds'],
          ['50,000 cells', '10 years, hourly', 'about 6 minutes'],
          ['2 million cells', '11 years, daily', 'about 10 minutes (measured)'],
        ]}
      />
      <p>
        The semi-distributed model, which searches during a calibration, is much faster. In the
        largest basin above it needs about half a minute, nearly all of it to read the maps.
      </p>

      <h2>Your data</h2>
      <p>
        You need an elevation map (DEM), a land-use map, a soil map, rainfall, evaporation (or air
        temperature), and measured flow at the outlet. The page{' '}
        <Page to="your-data">Collect your data</Page> tells exactly what and in which form. Without
        measured flow you can run the model, but you cannot calibrate it.
      </p>

      <h2>Your account</h2>
      <ol>
        <li>
          <Link to="/register">Create an account</Link> with your e-mail address. You get a code by
          e-mail. There is no password.
        </li>
        <li>
          Open <Link to="/account">Account</Link> and press “Ask for access”. Also tell an admin,
          because they do not get a message by themselves.
        </li>
        <li>
          Press “Check again” on that page after the admin approved it. You can choose to get an
          e-mail about the answer when you ask.
        </li>
        <li>
          If you like, add a passkey on the same page. You then sign in with your fingerprint, face
          or screen lock.
        </li>
      </ol>
      <Note title="Access to the programs.">
        With an approved account you can download the model, after you accept its licence. The
        runner is public. The map tool is not public yet: ask the admin to give your GitHub account
        access to it.
      </Note>
    </>
  )
}
