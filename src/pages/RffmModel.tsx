import { Link } from 'react-router'
import { WetSpaConcept } from '../components/WetSpaConcept'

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
        RFFM calibrates a compact set of global parameters, such as the runoff exponents, the
        evapotranspiration correction, groundwater storage and the recession coefficients, against
        observed discharge.
      </p>
      <ul>
        <li>
          <strong>pestpp-glm.</strong> The Gauss–Marquardt–Levenberg solver of PEST++, run from
          Python with pyEMU, for fast gradient-based convergence.
        </li>
        <li>
          <strong>Multi-start.</strong> GML runs start from a Sobol or Latin hypercube sample of the
          parameter bounds (<code>scipy.stats.qmc</code>), so a local minimum does not decide the
          result.
        </li>
        <li>
          <strong>PANTHER.</strong> Model runs and Jacobian columns are spread over workers on a
          workstation or a cluster.
        </li>
        <li>
          <strong>pestpp-ies.</strong> The iterative ensemble smoother for fully distributed set-ups
          with many parameters, or when the posterior uncertainty is needed.
        </li>
        <li>
          <strong>Transformed residuals.</strong> Box-Cox or log transforms balance flood peaks and
          low-flow recessions; an ARIMA error model removes the autocorrelation of hourly residuals
          (Safari and De Smedt, 2015).
        </li>
      </ul>
      <p>
        Built-in optimisers (DDS, SCE-UA, differential evolution and others) remain available to
        compare methods at the same number of model runs.
      </p>
      <p>
        <Link to="/calibration" className="button">
          How calibration works, step by step
        </Link>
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
          Calibration runs from Python and the command line for now; starting it from this site is
          planned.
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
