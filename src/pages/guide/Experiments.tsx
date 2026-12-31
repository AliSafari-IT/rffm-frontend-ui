import { Link } from 'react-router'
import { Page, Table } from './parts'

export function Experiments() {
  return (
    <>
      <h1>Study a land-use change</h1>
      <p className="lead">
        What happens to floods when grassland becomes a town, or fields become forest? An experiment
        runs the same model for both, and compares the floods at every place that you choose.
      </p>

      <h2>What you need</h2>
      <ul>
        <li>
          A basin whose maps you made with <Page to="prepare">Prepare your basin</Page>, up to the
          last step.
        </li>
        <li>
          A calibration with a validation period, if you want to say how well the model works. An
          experiment without one is possible, and its report says so.
        </li>
        <li>
          Runner 0.6.0 or newer and a map tool of the same time on your computer. The page tells you
          when yours is too old.
        </li>
      </ul>

      <h2>The steps</h2>
      <ol>
        <li>
          Open a project under <Link to="/scenarios">Scenarios</Link>, and make a study with your
          research question. Write down what you expect: the date shows later that you wrote it
          before the results.
        </li>
        <li>
          Make an experiment. Let your computer read the present land cover, and choose what changes
          and in which subbasins. You can also take the other land cover from a second map.
        </li>
        <li>Choose the places inside the basin, and the calibration that gives the parameters.</li>
        <li>Save the plan and start the runs. The plan cannot be changed after that.</li>
        <li>
          Compare the runs. Leave out the first year or so, because the first soil moisture is a
          guess.
        </li>
        <li>Write your interpretation, and download the report and the tables.</li>
      </ol>

      <h2>What is calculated</h2>
      <Table
        caption="Results at each place"
        head={['Result', 'Meaning']}
        rows={[
          ['Flood', 'A time in which at least one run is above the threshold'],
          ['Threshold', 'A share of the flow of the baseline, first 95 %. The same for all runs'],
          ['Peak, time and volume', 'Of each flood, in the same window for every run'],
          ['Floods per year', 'How often each run goes above the threshold by itself'],
          [
            'Highest flow of a water year',
            'With the return period of its rank. No curve is fitted',
          ],
        ]}
      />
      <p>
        <strong>Is it a fair comparison?</strong> Your runner sends a fingerprint of every file that
        the model read. The page compares them, and says so when anything but the planned maps
        differs.
      </p>

      <h2>What it cannot tell</h2>
      <ul>
        <li>All differences are of one model. They do not say how uncertain they are.</li>
        <li>
          The potential evapotranspiration, the streams, the soil and the calibrated parameters stay
          those of the present land cover.
        </li>
        <li>
          A few years are too few for rare floods. The page shows return periods from five years on.
        </li>
      </ul>
    </>
  )
}
