import { Link } from 'react-router'
import { Page, Table } from './parts'

export function Experiments() {
  return (
    <>
      <h1>Study a change of land or climate</h1>
      <p className="lead">
        What happens to floods when grassland becomes a town, or when the air gets two degrees
        warmer? An experiment runs the same model for both, and compares the floods at every place
        that you choose.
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
          Press “New experiment”. The page asks four things, one after the other, and shows at every
          step what your computer does and what comes next.
          <ul>
            <li>
              <strong>The model</strong>: the basin, and the calibration that gives the parameters.
            </li>
            <li>
              <strong>What changes</strong>: another land cover or another weather. One of them is
              enough. With both you can also run the two together.
            </li>
            <li>
              <strong>Where to compare</strong>: the outlet and your gauges are in already.
            </li>
            <li>
              <strong>Check and start</strong>: one button saves the plan and starts all its runs.
            </li>
          </ul>
        </li>
        <li>
          On the page of the experiment, press “Compare the runs” when they are finished. The first
          year is left out, because the first soil moisture is a guess. You can compare again with
          other settings.
        </li>
        <li>
          To try something else, press “Make a changed copy”. A saved plan does not change, so its
          results always belong to it.
        </li>
        <li>Write your interpretation, and download the report and the tables.</li>
      </ol>

      <h2>A percentage of a land cover</h2>
      <p>
        With a percentage you also choose which cells change: those nearest to the new land cover,
        the flattest ones, or random ones. Make 10, 20 and 30 % with the same rule to see how the
        floods grow with the change: the smaller change is then a part of the larger one. For random
        cells that is so only with the same seed.
      </p>
      <p>
        With random cells, make several draws. They have the same amount of change in other places,
        and the comparison shows the lowest, median and highest change over the draws. That tells
        how much the place matters. It is not the uncertainty of the model.
      </p>

      <h2>Another weather</h2>
      <p>There are two ways, and they answer different questions:</p>
      <ul>
        <li>
          <strong>A change that you give</strong>: rainfall in percent and temperature in °C, for
          the year or for each month. It shows how sensitive your basin is. Every storm of the
          record gets the same percentage, and dry days stay dry.
        </li>
        <li>
          <strong>The record without its trend</strong>: the straight line through the yearly values
          goes away. You need ten whole years, and thirty are better. The page first shows the
          trend, how uncertain it is, and whether it can be chance. What is left is not a world
          without climate change.
        </li>
      </ul>
      <p>
        When the temperature changes, you choose what potential evapotranspiration does. It is
        calculated again if your project calculates it. A measured series can follow the
        temperature, or get a percentage that you give. Without snow, the temperature only works
        through evapotranspiration. Neither way is a projection of a climate model.
      </p>

      <h2>Measured flow</h2>
      <p>
        Add the flow that was measured at the outlet, or at another place of the experiment. Each
        comparison then tells how well the baseline follows it: the whole flow, the floods, their
        time and their volume. You say what its role is:
      </p>
      <ul>
        <li>
          <strong>Calibration</strong>: the model was fitted to it. Good scores only show the fit.
        </li>
        <li>
          <strong>Validation</strong>: the model was not fitted to it, such as other years.
        </li>
        <li>
          <strong>Independent</strong>: no calibration used it in any way, such as a gauge inside
          the basin. You write down why.
        </li>
      </ul>
      <p>
        The website refuses a role that does not fit the calibration of the experiment. It cannot
        see a calibration that you made elsewhere. Places without measured flow are marked as not
        validated. Nobody measured the alternatives, so they have no scores.
      </p>

      <h2>Other parameter values</h2>
      <p>
        A calibration gives one set of values, and others often fit almost as well. On the page of
        an experiment your computer can run all its models with 20 to 500 sets. You give the range
        of each parameter. Every set runs with the baseline and with each alternative, so you see
        how far an effect moves when the parameters do, and which parameter moves it.
      </p>
      <p>
        When the basin has measured flow, you choose how well a set must fit to count. The ranges
        and that choice decide the answer, so write down why you took them. The interval is not a
        confidence interval: errors of the model, the maps and the rain are not in it. It needs
        runner 0.7.0, and as much time as all the runs together.
      </p>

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
          [
            'Land cover and weather together',
            'The effect of each alone, of both, and what both do beyond the sum. Needs four runs',
          ],
          [
            'Is the effect steady?',
            'Interval, effect size and two tests over the years and floods, from six pairs on',
          ],
        ]}
      />
      <p>
        <strong>Is it a fair comparison?</strong> Your runner sends a fingerprint of every file that
        the model read. The page compares them, and says so when anything but the planned maps and
        tables differs.
      </p>

      <h2>What it cannot tell</h2>
      <ul>
        <li>
          All differences are of one model. A small p-value says that an effect goes the same way in
          most years. It does not say that the effect is real or that the model is right.
        </li>
        <li>
          The streams, the soil and the calibrated parameters stay those of the present. With
          another land cover, potential evapotranspiration stays too.
        </li>
        <li>
          With another weather, storms come on the same days as in the record. Real climate change
          can bring other storms.
        </li>
        <li>The rules for a percentage are simple. They do not predict where towns will grow.</li>
        <li>
          A few years are too few for rare floods. The page shows return periods from five years on.
        </li>
      </ul>
    </>
  )
}
