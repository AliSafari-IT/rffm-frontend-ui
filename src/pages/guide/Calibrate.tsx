import { Link } from 'react-router'
import { METHOD_CHOICES, OBJECTIVE_CHOICES } from '../../data/calibration'
import { Note, Page, Shot, Table } from './parts'

export function Calibrate() {
  return (
    <>
      <h1>Set up a calibration</h1>
      <p className="lead">
        A calibration searches for the parameter values that make the simulated flow follow your
        measured flow. You choose everything in seven steps, and nothing starts before you press
        Start in the last one.
      </p>
      <p>
        Open <Link to="/runs">Runs</Link> and press “Set up a calibration”. You can go through the
        steps in any order. The panel “Your calibration” shows what is still open. Your choices stay
        in this browser, so you can close the page and go on later.
      </p>

      <h2>Step 1: Basin and model</h2>
      <Shot
        name="setup-1-basin"
        size={[1800, 1641]}
        alt="Step 1 of the setup, with the basin mybasin and the choice of the model"
        text="The basins that the runner found on your computer. Their facts appear after the first input check."
      />
      <p>
        The runner finds the basins in your workspace folder. Choose yours and press “Check the
        input data”. When a basin has a second set of tables, such as P_2.txt beside P.txt, the page
        asks if you want to use both. They can hold the test years.
      </p>
      <p>
        A basin that you just copied to the workspace appears after about a minute. If it does not,
        open “My basin is not in the list”. There you can also type the path of its settings file.
        The page says at once when the file is not on your computer.
      </p>
      <p>Both choices of the model search with the semi-distributed model:</p>
      <ul>
        <li>
          <strong>Semi-distributed</strong> is the fast one. Take it for a first try.
        </li>
        <li>
          <strong>Semi-distributed, checked in the full grid</strong> also runs the values before
          and after in the model with every grid cell. Take it for a result that you want to use, or
          when you will use the fully distributed model afterwards.
        </li>
      </ul>

      <h2>Step 2: Input data</h2>
      <Shot
        name="setup-2-data"
        size={[1800, 1707]}
        alt="Step 2 of the setup, with monthly charts and one warning"
        text="The check of mybasin found one gap in the measured flow. The charts appear only when you share monthly values."
      />
      <p>
        Items with “Must be fixed” block the start. Repair the file on your computer and press
        “Check again”. For “Look at this” you decide: tick the box when you know the reason. The
        messages are explained on the page <Page to="first-run">Check and run the model</Page>.
      </p>

      <h2>Step 3: Periods</h2>
      <Shot
        name="setup-3-periods"
        size={[1800, 1396]}
        alt="Step 3 of the setup, with warm-up, calibration and validation on a time line"
        text="One year of warm-up, four years to calibrate and three years to test."
      />
      <ul>
        <li>
          <strong>Warm-up:</strong> everything before the first period. The soil and the groundwater
          fill to a natural level, and these days are not scored. Take at least one year.
        </li>
        <li>
          <strong>Calibration:</strong> the years that the search learns from. Choose years with
          floods and dry periods.
        </li>
        <li>
          <strong>Validation:</strong> other years, to test the result. The search never sees them.
        </li>
      </ul>
      <p>
        “Use the whole record” makes a sensible division. Both periods must be inside your data and
        may not overlap. If measured flow changed for good in some year, keep both periods on the
        same side of it.
      </p>

      <h2>Step 4: Objective</h2>
      <p>
        After each model run, measured and simulated flow are turned into one number, which the
        search makes as small as possible. This choice decides which flows matter most, so start
        from the purpose of your study.
      </p>
      <Table
        caption="What you can minimise"
        head={['Objective', 'Good for', 'What it looks at']}
        rows={OBJECTIVE_CHOICES.map(({ name, use, looksAt }) => [name, use, looksAt])}
      />
      <Shot
        name="setup-4-objective"
        size={[1800, 1502]}
        alt="Step 4 of the setup, with seven objectives"
        text="The website never chooses an objective for you."
      />

      <h2>Step 5: Parameters</h2>
      <Shot
        name="setup-5-parameters"
        size={[1800, 2465]}
        alt="Step 5 of the setup, with six parameters and their ranges"
        text="The dot shows where the present value lies between the lowest and the highest."
      />
      <p>
        Six parameters are ticked, and that is a good start. Each one is searched between its lowest
        and highest value. The meaning of each is on the page{' '}
        <Page to="parameters">Parameters</Page>.
      </p>
      <ul>
        <li>
          Keep the suggested ranges the first time. They follow the time step of your basin, and the
          page says which step they are for.
        </li>
        <li>
          Do not add many parameters. When two of them have the same effect on the flow, the search
          cannot tell them apart.
        </li>
        <li>
          The present value must lie inside the range. It comes from the settings file of your
          basin.
        </li>
      </ul>

      <h2>Step 6: Search</h2>
      <Shot
        name="setup-6-search"
        size={[1800, 2008]}
        alt="Step 6 of the setup, with the task, the method and the number of model runs"
        text="The table counts all model runs before you start."
      />
      <p>
        “Test the parameters, then calibrate” first measures which parameters matter and then
        searches for the best values. “Only test the parameters” stops after the first part and
        changes nothing.
      </p>
      <Table
        caption="Search methods"
        head={['Method', 'How it searches']}
        rows={METHOD_CHOICES.map(({ name, use }) => [name, use])}
      />
      <ul>
        <li>
          <strong>Model runs for the search:</strong> 300 is suggested. With more parameters, or
          when the result still improves at the end, take more.
        </li>
        <li>
          <strong>Size of the sensitivity analysis:</strong> 10 is suggested. With six parameters it
          costs 70 runs.
        </li>
        <li>
          <strong>Random start number:</strong> the same number gives the same search. Repeat an
          important calibration with another number. When both give about the same values, you can
          trust them more.
        </li>
      </ul>
      <p>
        The estimated time is known after the first calibration of a basin. Before that, multiply
        the time of one semi-distributed run by the number of runs, and divide by{' '}
        <code>workers</code>.
      </p>

      <h2>Step 7: Review</h2>
      <Shot
        name="setup-7-review"
        size={[1800, 1901]}
        alt="Step 7 of the setup, with all settings and the button to start"
        text="The table tells for each setting whether you chose it or it was suggested."
      />
      <p>
        Read the sentence at the top. It tells in words what will happen. When something is still
        open, the page lists it with a button to go there. Press “Start the calibration”, and the
        page of the run opens.
      </p>
      <Note title="Leave the computer on.">
        Other runs wait until the calibration is finished. You can close the browser. Next:{' '}
        <Page to="results">Follow and judge a calibration</Page>.
      </Note>
    </>
  )
}
