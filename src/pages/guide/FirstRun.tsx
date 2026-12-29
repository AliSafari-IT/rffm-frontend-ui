import { Link } from 'react-router'
import { Code, Note, Page, Shot, Table } from './parts'

export function FirstRun() {
  return (
    <>
      <h1>Check and run the model</h1>
      <p className="lead">
        First let the model look at your input. Then run it once with the first parameter values, to
        see if the flow makes sense.
      </p>

      <h2>1. Check the input data</h2>
      <p>
        On this website, open <Link to="/runs/new-calibration">Set up a calibration</Link>. Under
        “Add another basin”, type <code>mybasin/wetspa.json</code> and press “Add and check the
        input data”. Nothing is calculated or changed. You see the result in the second step of that
        page.
      </p>
      <p>Or in the terminal:</p>
      <Code>{`rffm-wetspa inspect ~/rffm-workspace/mybasin/wetspa.json`}</Code>
      <Table
        caption="What the check can find"
        head={['Message', 'Must it be repaired?', 'What it means']}
        rows={[
          ['A file is missing, or cannot be read', 'Yes', 'A table or a grid is not in the folder'],
          [
            'Dates are missing, repeated or out of order',
            'Yes',
            'Each row must be one time step after the row before',
          ],
          [
            'The tables cover different dates',
            'Yes',
            'All tables must have the dates of the rainfall table',
          ],
          [
            'Values are missing or below zero',
            'Yes',
            'Rainfall and evaporation need a value at every step. In measured flow, -1, -9, -99, -999 and -9999 mean “not measured”.',
          ],
          [
            'Two series are the same',
            'Yes. For evaporation and temperature stations it is a warning.',
            'Often a file that was copied by mistake',
          ],
          [
            'There is no measured flow',
            'For a calibration',
            'You can still run the model without it',
          ],
          ['Measured flow has gaps', 'Look at it', 'Steps without a measurement are not scored'],
          [
            'The same value for many days',
            'Look at it',
            'Maybe an instrument that was stuck or a gap that was filled',
          ],
          [
            'Measured flow changes and stays changed',
            'Look at it',
            'Maybe a new gauge, a dam, or an error. Do not mix the years before and after it without a reason.',
          ],
        ]}
      />

      <h2>2. Run the model once</h2>
      <p>
        On this website, open <Link to="/runs">Runs</Link>, go to “Run a model once”, choose the
        model WetSpa and then mybasin, and press “Start the run”. The page of the run shows if your
        computer is connected, which of the three stages it is in, and the time that is left.
      </p>
      <p>Or in the terminal:</p>
      <Code>{`rffm-wetspa run ~/rffm-workspace/mybasin/wetspa.json`}</Code>
      <p>
        It ends with the scores against your measured flow. Your scores can be bad now, because the
        parameters still have general first values. For mybasin, AM was 0.82.
      </p>

      <h2>3. Look at the hydrograph</h2>
      <p>
        After a run from the website, press “Open the results”. After a run in the terminal, pack
        the results in one file and open it in the <Link to="/explorer">results explorer</Link>. The
        file is read in your browser and is not sent anywhere.
      </p>
      <Code>{`rffm-wetspa bundle ~/rffm-workspace/mybasin/wetspa.json -o ~/results.json --include-observed`}</Code>
      <Shot
        name="explorer"
        size={[1800, 1814]}
        alt="The results explorer with the hydrograph of mybasin"
        text="The first run of mybasin. Rainfall hangs from the top, and below it are measured and simulated flow."
      />
      <p>
        If your settings file has gauges, the explorer also shows a table with the scores at each of
        them. Choose a gauge below the table to see its hydrograph.
      </p>
      <p>Ask yourself:</p>
      <ul>
        <li>
          <strong>Do rises in the river follow the rain?</strong> If the river rises before the
          rain, the dates or the time zone of one series are wrong.
        </li>
        <li>
          <strong>Is the amount of water about right?</strong> A volume that is many times too large
          or too small points to the area or a unit, not to a parameter.
        </li>
        <li>
          <strong>Does the water balance make sense?</strong> Rainfall should be about equal to
          evapotranspiration plus the three flows, apart from what stays in the ground.
        </li>
      </ul>
      <Note title="Repair data first, calibrate later.">
        A calibration can hide an error in the data by choosing strange parameter values. The model
        then looks good and is wrong.
      </Note>

      <h2>4. Count the cells</h2>
      <p>
        Cells without a land use or a soil are left out of the model. Compare the number of{' '}
        <code>cells</code> in <code>output/run.json</code>, times the area of a cell, with the area
        of your basin. In mybasin these are 4,578 cells of 30 by 30 m, so 4.12 km².
      </p>

      <h2>The files of a run</h2>
      <Table
        caption="Files of a run"
        head={['File', 'Content']}
        rows={[
          [
            <code>discharge.csv</code>,
            'Rainfall and flow at the outlet for every step, with its three parts',
          ],
          [<code>balance.csv</code>, 'Water balance of the whole basin for every step'],
          [<code>gauges.csv</code>, 'Flow at each gauge'],
          [<code>maps/</code>, 'Maps that you asked for in the settings file'],
          [<code>run.json</code>, 'Size of the basin, version of the model and run time'],
          [<code>wetspa.log</code>, 'What the model reported while it ran'],
        ]}
      />
      <p>
        A run in the terminal writes them into the folder <code>output</code>, and every new run
        replaces them. With a runner from version 0.3.0, each run from the website keeps them in a
        new folder in <code>runs</code>, beside the settings file. You can delete old ones there. To
        try other settings and keep both results, make a <strong>scenario</strong>, see{' '}
        <Page to="files">Files and settings</Page>.
      </p>
    </>
  )
}
