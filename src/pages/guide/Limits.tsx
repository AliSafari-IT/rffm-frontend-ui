import { Link } from 'react-router'
import { Page, Table } from './parts'

export function Limits() {
  return (
    <>
      <h1>What RFFM cannot do yet</h1>
      <p className="lead">
        RFFM is in development. This page lists what is missing, so that you do not search for it,
        and what you can do meanwhile.
      </p>
      <Table
        caption="Your own data"
        head={['Missing', 'What you can do now']}
        rows={[
          [
            'Preparing a basin on the website',
            <>
              Use the commands of the page <Page to="prepare">Prepare your basin</Page>
            </>,
          ],
          [
            'Model and map tool for everybody',
            'Ask an admin for access. The documentation of the model is public already.',
          ],
          [
            'Ready translations of soil maps',
            <>
              Write your own table, see <Page to="your-data">Collect your data</Page>
            </>,
          ],
          [
            'A warning for elevations in feet when the file does not name its unit',
            'Compare the lowest and highest elevation that rffm-maps status shows with your basin',
          ],
          [
            'Reading weather grids such as E-OBS and ERA5-Land',
            'Turn the weather cells into stations with a series',
          ],
          ['Installation on Windows without WSL', 'Use WSL'],
        ]}
      />
      <Table
        caption="Calibration"
        head={['Missing on the website', 'What you can do now']}
        rows={[
          [
            'Search with every grid cell',
            <>
              Use <code>--distributed-budget</code> or <code>--two-stage</code> in the terminal
            </>,
          ],
          [
            'Calibrate at gauges inside the basin',
            <>
              Use <code>--target</code> in the terminal
            </>,
          ],
          ['Compare search methods', 'Give --method more than once in the terminal'],
          ['Uncertainty of the predicted flow', 'Use PEST++ in the terminal'],
          ['Names for calibrations', 'You recognise them by basin and date'],
          ['Deleting old runs', 'Nothing yet. You can only cancel a run that is active.'],
        ]}
      />
      <Table
        caption="The model"
        head={['Missing', 'Meaning for you']}
        rows={[
          [
            'Water levels and flooded areas',
            <>
              WetSpa gives river flow only. A second model, SFINCS, makes a{' '}
              <Page to="flood-map">flood map</Page> from it. You make the flood model of your place
              yourself.
            </>,
          ],
          [
            'Experiments with another climate, or with a part of a land cover',
            'Only whole classes in whole subbasins can change yet, and only the land cover',
          ],
          ['Dams, pumping, irrigation and sewers', 'Take care in basins where these are large'],
          [
            'Forecasts',
            'The model runs over a period in your files. You can put forecast rainfall in them yourself.',
          ],
          [
            'Your own maps on the website',
            <>
              Open them in QGIS. The <Link to="/map">map page</Link> only shows floods.
            </>,
          ],
          [
            'Two runs beside each other',
            <>
              An <Page to="experiments">experiment</Page> compares two land covers. For all else, a{' '}
              <Page to="scenarios">scenario</Page> lists its runs, and you open the results of each
              one.
            </>,
          ],
        ]}
      />
      <p>
        How to run these commands is on the page <Page to="commands">Commands</Page>.
      </p>
    </>
  )
}
