import { Link } from 'react-router'
import { WetSpaConcept } from '../components/WetSpaConcept'

const METHODS: { name: string; search: string; text: string }[] = [
  {
    name: 'Gauss–Marquardt–Levenberg (PEST)',
    search: 'Local',
    text: 'The least-squares method of PEST, restarted from random points to avoid local minima, like the PD_MS2 driver.',
  },
  {
    name: 'Dynamically Dimensioned Search (DDS)',
    search: 'Global',
    text: 'Perturbs fewer parameters as the search goes on. Suits slow models and small budgets.',
  },
  {
    name: 'Shuffled Complex Evolution (SCE-UA)',
    search: 'Global',
    text: 'Evolves complexes of parameter sets and shuffles them, a standard method in hydrology.',
  },
  {
    name: 'Differential evolution',
    search: 'Global',
    text: 'Evolves a population of parameter sets; each generation runs in parallel.',
  },
  {
    name: 'Latin hypercube sampling',
    search: 'Global',
    text: 'The best of an even sample of the parameter space: a baseline for the other methods.',
  },
]

export function RffmModel() {
  return (
    <section className="page narrow prose">
      <p className="eyebrow">Model</p>
      <h1>RFFM hydrological model</h1>
      <p className="lead">
        The RFFM model is a physically based land surface hydrological model, built on the ideas of
        WetSpa (Water and Energy Transfer between Soil, Plants and Atmosphere) from the Vrije
        Universiteit Brussel. It simulates how rainfall becomes river discharge, through
        interception, snow, infiltration, evapotranspiration, soil moisture, interflow and
        groundwater.
      </p>

      <WetSpaConcept />

      <h2>Semi-distributed or fully distributed: the modeller chooses</h2>
      <div className="cards">
        <article className="card">
          <h3>Semi-distributed</h3>
          <p>
            One water store per subbasin. Fast enough to search wide parameter ranges and to compare
            calibration methods.
          </p>
        </article>
        <article className="card">
          <h3>Fully distributed</h3>
          <p>
            Every grid cell is modelled, so the processes are mapped across the catchment and
            discharge is available at inner gauges.
          </p>
        </article>
      </div>
      <p>
        Both share their inputs, parameters and outputs, so a parameter means the same in each. A
        common route is to calibrate the semi-distributed model first, narrow the parameter ranges
        around its optimum, then calibrate the fully distributed model within them.
      </p>

      <h2>Automatic calibration</h2>
      <p>
        The modeller picks the parameters and their ranges, a goal for the fit and one or more
        methods. Methods can be compared at the same number of model runs, on the same calibration
        and validation periods.
      </p>
      <ul className="methods" aria-label="Calibration methods">
        {METHODS.map((m) => (
          <li key={m.name}>
            <h3>
              {m.name} <span className="badge">{m.search} search</span>
            </h3>
            <p>{m.text}</p>
          </li>
        ))}
      </ul>
      <p>
        The fit can be judged by Nash–Sutcliffe efficiency, its log-flow version, Kling–Gupta
        efficiency, the aggregated measure AM, or least squares with an error model.
      </p>

      <h3>Least squares with a Box-Cox and ARIMA error model</h3>
      <p>
        Discharge residuals grow with the flow and follow each other in time, which plain least
        squares ignores. Following Safari (2012), the flows are Box-Cox transformed so that the
        residuals no longer grow with the flow, and an ARIMA model of the transformed residuals
        turns them into white noise. The ARIMA coefficients are calibrated together with the
        hydrological parameters, as was done with PEST in that study. Confidence intervals and
        parameter sensitivities then rest on residuals that meet their assumptions.
      </p>
      <p>
        Every calibration reports the fitted parameters with confidence intervals and sensitivity
        ranks, the goodness of fit for the calibration and validation periods, and how many model
        runs it took.
      </p>

      <h2>On the platform</h2>
      <ul>
        <li>
          Hourly steps for flood events and small catchments, daily steps for long-term water
          balance.
        </li>
        <li>
          Flow is routed from each cell to the river and along it, so discharge is available at
          inner gauges as well as at the outlet.
        </li>
        <li>
          A modern Fortran core with a Python interface. A legacy-compatible mode reproduces the
          original WetSpa program exactly, so earlier studies can be repeated.
        </li>
        <li>
          Calibration runs from the Python interface and the command line for now; running it from
          this site is planned.
        </li>
      </ul>

      <p>
        <Link to="/explorer" className="button primary">
          See both variants on a sample catchment
        </Link>
      </p>
    </section>
  )
}
