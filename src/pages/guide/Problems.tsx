import { Link } from 'react-router'
import { Code, Page, Table } from './parts'

export function Problems() {
  return (
    <>
      <h1>When something goes wrong</h1>
      <p className="lead">
        Look up the message or what you see. The log on the page of a run, and the log of the
        runner, usually tell the cause.
      </p>
      <Code>{`journalctl --user -u rffm-runner -n 50`}</Code>

      <h2>The website and the runner</h2>
      <Table
        caption="Problems with the connection"
        head={['What you see', 'Cause', 'What to do']}
        rows={[
          [
            'You cannot open Runs or start one',
            'You are not signed in, or you do not have the role modeler',
            <>
              Look at your role on the <Link to="/account">Account</Link> page, and ask an admin for
              the role modeler.
            </>,
          ],
          [
            'Your computer is not connected',
            'The computer is off, asleep or offline, or the runner is not on',
            <>
              Start it with <code>systemctl --user restart rffm-runner</code> and read its log
            </>,
          ],
          [
            'The run stays on “Waiting”',
            'Another run is active on your computer. It does one at a time.',
            'Wait, or cancel the other run',
          ],
          [
            'It waits for a newer runner',
            'The runner is older than the website',
            <>
              See “Update later” on the page <Page to="install">Install the model</Page>
            </>,
          ],
          [
            'Other users of this computer can open … token',
            'The token file is not private',
            <code>chmod 600 ~/.config/rffm/token</code>,
          ],
          [
            'A runner with these settings is already running',
            'The service is on, and you also started the runner by hand',
            'Use one of the two',
          ],
          [
            'Cannot find the model program',
            'The runner does not see rffm-wetspa',
            <>
              Set <code>model_command</code> in runner.toml to its full path
            </>,
          ],
          [
            'The workspace folder … does not exist',
            'A typing error in runner.toml',
            'Write the full path, starting with /',
          ],
        ]}
      />

      <h2>Starting a run</h2>
      <Table
        caption="Messages of a failed run"
        head={['Message', 'What to do']}
        rows={[
          [
            'The configuration was not found in the workspace folder',
            <>
              Choose the basin from the list. When you type the path, write it as seen from the
              workspace, for example <code>mybasin/wetspa.json</code>, with the same capitals. Do
              not start with a slash.
            </>,
          ],
          [
            'The configuration is outside the workspace folder',
            'Put the real folder in the workspace. A link to another place is not followed.',
          ],
          [
            'The input data or the settings file changed after the input check',
            'Open the setup page, press “Check again”, look at the result and start again.',
          ],
          [
            'rffm-wetspa … stopped with exit code 2',
            'The model found a mistake in the input. Read the last lines of the log on the page of the run.',
          ],
          [
            'The results file is over 50 MB',
            'Shorten the record. Long hourly records make the largest files.',
          ],
        ]}
      />

      <h2>Preparing the data</h2>
      <Table
        caption="Problems with maps and series"
        head={['What you see', 'Probable cause', 'What to do']}
        rows={[
          [
            'None of its points lies on or near the elevation grid',
            'The station layer has another coordinate system',
            'Save it again in the coordinate system of the elevation map',
          ],
          [
            'Slopes are far too steep or too flat, or rivers run in strange places',
            'The elevation map is a picture with grey values, or its elevations are in feet',
            <>
              Look at its values. See “The elevation map” on the page{' '}
              <Page to="your-data">Collect your data</Page>.
            </>,
          ],
          [
            'The basin is tiny or has a strange shape',
            'The outlet is beside the river',
            'Move it onto the river, in maps/flowacc.asc on a cell with a high value',
          ],
          [
            'Rivers are missing, or there are far too many',
            'stream_threshold does not fit your cell size',
            'A higher number gives fewer rivers',
          ],
          [
            'The model says “no active cells”',
            'The land-use or soil map has other class numbers',
            <>
              Translate them, see <Page to="your-data">Collect your data</Page>
            </>,
          ],
          [
            'Fewer cells than expected',
            'Some class numbers are not known, or a map has holes',
            'Look at maps/runoff_co.asc for holes inside the basin',
          ],
          [
            'Q/P is above 0.9 or below 0.05',
            'Wrong area, wrong unit, or water that comes from or goes elsewhere',
            'Check the area first, then the unit of flow and rainfall',
          ],
          [
            'The river rises before the rain falls',
            'The series are in different time zones, or a day is named by its start in one and its end in the other',
            <>
              Use <code>time_shift_hours</code> or <code>timestamp</code> for one of them
            </>,
          ],
          [
            'The folder is not empty',
            'You packed this basin before',
            <>
              Choose a new folder name. <code>--force</code> also deletes the calibrations in the
              old one.
            </>,
          ],
        ]}
      />

      <h2>Poor results</h2>
      <Table
        caption="When the simulated flow does not look right"
        head={['What you see', 'Where to look first']}
        rows={[
          [
            'Too much or too little water over all years',
            <>
              Area and units. Then <code>k_ep</code>, which changes evapotranspiration.
            </>,
          ],
          [
            'Peaks too high',
            <>
              A higher <code>k_run</code> or <code>p_max</code> gives less surface runoff in small
              storms
            </>,
          ],
          [
            'Peaks too low, or missing',
            'Rainfall: no station may have caught that storm. For small basins, daily steps are too coarse for floods.',
          ],
          [
            'Dry periods wrong',
            <>
              <code>kg</code>, the speed at which groundwater empties. Calibrate with “Low flows”.
            </>,
          ],
          ['Spring floods missing', 'Snow is switched off, or there is no temperature'],
          [
            'Good in some years only',
            'Changes in the basin or the gauge: a dam, water that is taken out, a new rating curve',
          ],
        ]}
      />
    </>
  )
}
