import { METHOD_CHOICES, OBJECTIVE_CHOICES } from '../../data/calibration'
import { AM_CLASSES } from '../../data/scores'
import { Note, Page, Table } from './parts'

export function Scores() {
  return (
    <>
      <h1>Scores, objectives and methods</h1>
      <p className="lead">
        A score tells how close the simulated flow is to the measured flow. An objective is the
        number that a calibration makes as small as possible. A method is the way it searches.
      </p>

      <h2>Scores</h2>
      <p>
        S is simulated and O is measured flow. Steps without a measurement are left out, and so is
        the warm-up.
      </p>
      <Table
        caption="The scores that you see with a run"
        head={['Score', 'Formula', 'Perfect', 'Tells about']}
        rows={[
          [
            'Aggregated measure (AM)',
            '(rmod + NSE + 1 − |MB|) / 3',
            '1',
            'Shape, efficiency and volume together',
          ],
          [
            'Nash–Sutcliffe (NSE)',
            '1 − Σ(S − O)² / Σ(O − mean O)²',
            '1',
            'Mostly the peaks. At 0, the mean flow would be as good as the model.',
          ],
          ['NSE of high flows', 'As NSE, each step weighted with O + mean O', '1', 'Floods'],
          ['NSE of low flows', 'NSE of the logarithms of the flows', '1', 'Dry periods'],
          [
            'Kling–Gupta (KGE)',
            '1 − √((r − 1)² + (σS/σO − 1)² + (mean S/mean O − 1)²)',
            '1',
            'Timing, variation and mean flow',
          ],
          [
            'Volume bias (MB)',
            '(ΣS − ΣO) / ΣO',
            '0',
            'Too much water when above 0, too little when below',
          ],
        ]}
      />
      <p>
        r is the correlation. rmod is r times the smaller of the two standard deviations, divided by
        the larger one, so it is only high when the size of the variations is right too.
      </p>
      <Table
        caption="Classes of AM"
        head={['Class', 'AM']}
        rows={AM_CLASSES.map(({ name, range }) => [name, range])}
      />

      <h2>Objectives</h2>
      <Table
        caption="What a calibration can minimise"
        head={['Objective', 'Formula', 'Good for']}
        rows={OBJECTIVE_CHOICES.map(({ name, formula, use }) => [name, formula, use])}
      />
      <p>
        <strong>Box–Cox</strong> transforms the flows first, so that errors in high and low flows
        become more alike. How strongly is estimated from your data. That needs a first search,
        which takes 40 % of the runs. <strong>ARIMA errors</strong> also remove what today’s error
        has in common with yesterday’s.
      </p>
      <Note title="Compare runs with AM, not with the objective.">
        Values of two different objectives cannot be compared. AM is calculated for every run,
        whatever the objective is.
      </Note>

      <h2>Search methods</h2>
      <Table
        caption="How the best values are searched"
        head={['Method', 'How it works']}
        rows={METHOD_CHOICES.map(({ name, use }) => [name, use])}
      />
      <p>
        Start with DDS. GML needs a sum of squares, so it does not work with AM, KGE or low flows.
      </p>

      <h2>Sensitivity analysis</h2>
      <p>
        The method of Morris changes one parameter at a time, from different starting points. The
        size 10 means ten such rounds, and each round costs one run more than there are parameters.
        The bars show how much AM changes on average over the whole range of a parameter. A long bar
        means that this parameter matters. See also{' '}
        <Page to="results">Follow and judge a calibration</Page>.
      </p>
    </>
  )
}
