import { Link } from 'react-router'
import { Page, Table } from './parts'

export function Model() {
  return (
    <>
      <h1>How the model works</h1>
      <p className="lead">
        The model follows the water of every time step from rain to river. It is the prototype of
        RFFM, built on WetSpa.
      </p>
      <p>
        The page <Link to="/models/rffm">RFFM model</Link> shows the same in a picture that you can
        click.
      </p>

      <h2>In every grid cell</h2>
      <Table
        caption="The processes, in the order of the calculation"
        head={['Process', 'How it is calculated', 'Depends on']}
        rows={[
          [
            'Snow',
            'Below a threshold temperature, precipitation is stored as snow. Above it, a fixed amount melts for each degree and day, and more when rain falls on it.',
            <>
              <code>t0</code>, <code>k_snow</code>, <code>k_rain</code>
            </>,
          ],
          [
            'Interception',
            'Leaves hold back some rain. The amount changes with the season.',
            'Land use',
          ],
          [
            'Surface runoff',
            'A part of the rain runs off. The wetter the soil and the heavier the rain, the larger this part.',
            <>
              Land use, soil, slope, <code>k_run</code>, <code>p_max</code>
            </>,
          ],
          [
            'Depression storage',
            'Small hollows fill before water flows away',
            'Land use, soil, slope',
          ],
          [
            'Evapotranspiration',
            'Takes water from leaves, hollows and soil. It slows down when the soil dries, and stops at the wilting point.',
            <>
              <code>k_ep</code>, soil, plants
            </>,
          ],
          [
            'Percolation',
            'Water above field capacity drains to the groundwater. Wet soil drains much faster than dry soil.',
            'Soil',
          ],
          [
            'Interflow',
            'Water above field capacity also moves sideways through the soil, faster on steep slopes',
            <>
              Soil, slope, <code>ki</code>
            </>,
          ],
        ]}
      />
      <p>Surface runoff is the heart of the calculation. Its share of the rain is</p>
      <p className="guide-formula">
        C · (θ / θs)<sup>α</sup>, with α = k_run − (k_run − 1) · P / p_max, or α = 1 when P is p_max
        or more
      </p>
      <p>
        C is the potential runoff coefficient from land use, soil and slope. θ / θs is how full the
        soil is, from 0 to 1. P is all the rain of this step, before the leaves catch some of it. α
        is never below 1, so there is never more runoff than rain.
      </p>

      <h2>In every sub-basin</h2>
      <p>
        Groundwater is one store for each sub-basin. Percolation fills it, and it empties into the
        river. The outflow is
      </p>
      <p className="guide-formula">
        kg · (slope of the sub-basin / mean slope of the basin) · G<sup>gws_exp</sup>
      </p>
      <p>
        G is the water in the store, in mm. In dry periods, plants also take water from this store:
        the part of the potential evapotranspiration that the soil could not give, times G /{' '}
        <code>g_max</code>.
      </p>

      <h2>On the way to the outlet</h2>
      <p>
        The map tool calculates how long water travels from each cell to the river, and along the
        river to the outlet. Surface runoff and interflow of each cell arrive spread around that
        time. The flow at the outlet is the sum of surface runoff, interflow and groundwater flow of
        the whole basin.
      </p>
      <p>
        Water that is on its way does not push other water back. So there is no flooding of fields,
        no backwater and no water level. Dams, pumping and sewers are not in the model either.
      </p>

      <h2>Two variants</h2>
      <Table
        caption="Semi-distributed or fully distributed"
        head={['', 'Semi-distributed', 'Fully distributed']}
        rows={[
          ['Calculates', 'One average cell for each sub-basin', 'Every grid cell'],
          ['Speed', 'Very fast', 'Slower with every extra cell'],
          ['Use it for', 'Searching parameters, first tests', 'Maps, more detail, final results'],
          ['Files and parameters', 'The same', 'The same'],
          [
            'In the settings file',
            <code>"model": "semi"</code>,
            <code>"model": "distributed"</code>,
          ],
        ]}
      />
      <p>
        Calibrated values of the semi-distributed model are a good start for the fully distributed
        one, but they are not exactly the best there. Always check them with a run.
      </p>

      <h2>Time step</h2>
      <p>
        Use daily steps for the water balance of many years. Use hourly steps for floods, and for
        small basins where a flood passes within a day. Several parameters are for one time step, so
        values of a daily model do not fit an hourly one. See{' '}
        <Page to="parameters">Parameters</Page>.
      </p>
      <p>
        The exact files and options are described in the{' '}
        <a href="https://github.com/AliSafari-IT/rffm-wetspa/tree/master/docs">
          technical documents of the model
        </a>
        .
      </p>
    </>
  )
}
