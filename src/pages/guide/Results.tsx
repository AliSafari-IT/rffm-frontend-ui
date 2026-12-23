import { AM_CLASSES } from '../../data/scores'
import { Code, Note, Page, Shot, Table } from './parts'

export function Results() {
  return (
    <>
      <h1>Follow and judge a calibration</h1>
      <p className="lead">
        While the search runs you see how it goes. Afterwards, look at the test years first, and
        only then use the new values.
      </p>

      <h2>While it runs</h2>
      <Shot
        name="run-live"
        size={[1800, 2081]}
        alt="The page of a calibration during the search"
        text="Each dot is one model run, and the line is the best so far."
      />
      <Table
        caption="The four steps of a calibration"
        head={['Step', 'What your computer does']}
        rows={[
          ['Values you have now', 'Runs the model with the present values, to compare with later'],
          ['Sensitivity', 'Changes one parameter at a time, to see which ones matter'],
          ['Search', 'Looks for the best values'],
          ['Best values, all years', 'Runs the best values also over the test years'],
        ]}
      />
      <p>Three things tell you if the search goes well:</p>
      <ul>
        <li>
          <strong>Is it still improving?</strong> When the line has been flat for a long time, more
          runs will hardly help.
        </li>
        <li>
          <strong>Do best values stay at the end of a range?</strong> Then the range may be too
          narrow.
        </li>
        <li>
          <strong>Which parameters matter most?</strong> One without any effect can stay fixed the
          next time.
        </li>
      </ul>

      <h2>Stop or cancel</h2>
      <Table
        caption="Two ways to end a calibration early"
        head={['Button', 'What happens']}
        rows={[
          [
            'Stop and keep the best values',
            'The search ends after the run that is going on. A few last runs follow, and you get a normal result with the best values so far. The button appears when the search has something to keep.',
          ],
          ['Cancel the run', 'The model stops within half a minute. There is no result.'],
        ]}
      />

      <h2>Judge the result</h2>
      <Shot
        name="run-result"
        size={[1800, 1941]}
        alt="The result of a calibration with the aggregated measure for both periods"
        text="In mybasin, AM rises from 0.81 to 0.98 in the calibration years and from 0.82 to 0.97 in the test years. This is an invented basin; real ones score lower."
      />
      <h3>1. Look at AM in the validation period</h3>
      <p>
        The aggregated measure AM combines the shape, the efficiency and the volume of the flow in
        one number. 1 is a perfect fit.
      </p>
      <Table
        caption="Classes of AM"
        head={['Class', 'AM']}
        rows={AM_CLASSES.map(({ name, range }) => [name, range])}
      />
      <h3>2. Compare both periods</h3>
      <ul>
        <li>
          <strong>Both good, and about the same:</strong> the values also work in other years.
        </li>
        <li>
          <strong>Good in the calibration years, clearly worse in the test years:</strong> the
          values follow the calibration years too closely, or the data of the two periods differ.
        </li>
        <li>
          <strong>Not better than before in the test years:</strong> do not use the new values. Look
          at the data of both periods.
        </li>
      </ul>
      <h3>3. Look at the hydrograph</h3>
      <p>
        A good number can hide a bad peak. Look at some floods and some dry summers. Measured flow
        is only in the chart when you set <code>include_observed</code> to true in the settings of
        the runner.
      </p>
      <h3>4. Look at the parameter values</h3>
      <ul>
        <li>
          <strong>A value at the end of its range:</strong> a better one may lie outside. Widen the
          range if a wider one is still possible in nature, and calibrate again.
        </li>
        <li>
          <strong>A parameter with a small effect:</strong> its new value says little. In mybasin,{' '}
          <code>g_max</code> went to 495, although 180 was used to make the flow. The flow hardly
          changes with it, so the search could not find it.
        </li>
      </ul>
      <h3>5. Look at the other measures</h3>
      <p>
        They show where the model is weak: high flows, low flows or the total volume. The formulas
        are on the page <Page to="scores">Scores, objectives and methods</Page>.
      </p>

      <h2>Use the calibrated values</h2>
      <p>
        On your computer, each calibration has its own folder beside the settings file of the basin.
        Nothing in an earlier one is changed.
      </p>
      <Code name="Example">{`~/rffm-workspace/mybasin/calibrations/2026-12-23-<number>/
  report.md            the whole result, to read
  calibrated.json      settings file with the new values
  calibration.json     details of the search
  sensitivity.json     details of the sensitivity analysis
  runs/                the model runs before and after`}</Code>
      <ul>
        <li>
          <strong>Run it from here:</strong> press “Start a model run with it” on the page of the
          calibration.
        </li>
        <li>
          <strong>Every grid cell:</strong> the file uses the model that was searched, normally the
          semi-distributed one. For maps and more detail, change <code>"model": "semi"</code> to{' '}
          <code>"model": "distributed"</code> in a copy of the file.
        </li>
        <li>
          <strong>For your report:</strong> <code>report.md</code> has all tables, also the 95 %
          intervals for objectives based on squared errors. Those intervals are only right when the
          errors of following steps are independent, which is rare for daily or hourly flow.
        </li>
      </ul>
      <Note title="Do not move the basin folder after a calibration.">
        The calibrated settings file holds the full path of your data. When you do move the folder,
        correct the paths in that file.
      </Note>

      <h2>What to try next</h2>
      <ol>
        <li>Repeat it with another random start number. Do you find about the same values?</li>
        <li>
          Repeat it with another objective, for example one for low flows, and compare the
          hydrographs.
        </li>
        <li>
          If the fit stays poor, go back to the data before you add parameters: rainfall that misses
          storms in the mountains, water that is taken out or stored, or a wrong soil map.
        </li>
      </ol>
    </>
  )
}
