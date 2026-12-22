import { Link } from 'react-router'
import { WetSpaConcept } from '../components/WetSpaConcept'

export function RffmModel() {
  return (
    <section className="page narrow prose">
      <p className="eyebrow">Model</p>
      <h1>RFFM hydrological model</h1>
      <p className="lead">
        RFFM is a physically based land surface hydrological model in development, built on the
        ideas of WetSpa (Water and Energy Transfer between Soil, Plants and Atmosphere) from the
        Vrije Universiteit Brussel. It is designed to simulate how rainfall becomes river discharge,
        through interception, snow, infiltration, evapotranspiration, soil moisture, interflow and
        groundwater.
      </p>
      <p className="note">
        <strong>Status: under development.</strong> RFFM is not released yet. The figures and
        results on this site come from the WetSpa-based prototype it grows from; this page describes
        what RFFM is being built to do.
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
        Both will share their inputs, parameters and outputs, so a parameter means the same in each.
        A common route is to calibrate the semi-distributed model first, narrow the parameter ranges
        around its optimum, then calibrate the fully distributed model within them.
      </p>

      <h2>Automatic calibration</h2>
      <p>
        RFFM will calibrate a compact set of global parameters, such as the runoff exponents, the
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
        Built-in optimisers (DDS, SCE-UA, differential evolution and others) let methods be compared
        at the same number of model runs. The calibration tools already run on the WetSpa-based
        prototype.
      </p>
      <p>
        <Link to="/calibration" className="button">
          How calibration works, step by step
        </Link>
      </p>

      <h2>Design goals</h2>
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
          Calibration can be set up and followed on this website, while your own computer runs the
          model. It also runs from Python and the command line.
        </li>
      </ul>

      <h2>Scientific basis</h2>
      <p>RFFM builds on these studies of the WetSpa model:</p>
      <ul className="refs">
        <li>
          Safari, A., De Smedt, F. (2015). Improving the confidence in hydrologic model calibration
          and prediction by transformation of model residuals.{' '}
          <em>Journal of Hydrologic Engineering</em> 20(9).{' '}
          <a href="https://doi.org/10.1061/(ASCE)HE.1943-5584.0001141">
            doi:10.1061/(ASCE)HE.1943-5584.0001141
          </a>
        </li>
        <li>
          Safari, A., De Smedt, F. (2014). Improving WetSpa model to predict streamflows for gaged
          and ungaged catchments. <em>Journal of Hydroinformatics</em> 16(4), 758–771.
        </li>
        <li>
          Safari, A. (2012). Study and development of a distributed hydrologic model, WetSpa,
          applied to the DMIP2 basins in Oklahoma, USA. PhD thesis, Vrije Universiteit Brussel.
        </li>
      </ul>

      <p>
        <Link to="/explorer" className="button primary">
          See the prototype on a sample catchment
        </Link>
      </p>
    </section>
  )
}
