import { Link } from 'react-router'
import { CalibrationConcept } from '../components/CalibrationConcept'

const PARAMETERS: { name: string; thesis: string; meaning: string; range: string }[] = [
  {
    name: 'k_run',
    thesis: 'm1',
    meaning: 'Surface runoff exponent at low rainfall intensity',
    range: '1 – 5',
  },
  {
    name: 'p_max',
    thesis: 'm2',
    meaning: 'Rainfall intensity where the exponent reaches 1 (mm/step)',
    range: '10 – 500, log',
  },
  {
    name: 'k_ep',
    thesis: 'm3',
    meaning: 'Correction factor for potential evapotranspiration',
    range: '0.8 – 1.5',
  },
  { name: 'g_max', thesis: 'm4', meaning: 'Maximum groundwater storage (mm)', range: '50 – 500' },
  { name: 'ki', thesis: 'm5', meaning: 'Interflow scaling factor', range: '0.5 – 10, log' },
  {
    name: 'kg',
    thesis: 'm6',
    meaning: 'Baseflow recession coefficient (1/step)',
    range: '0.0001 – 0.05, log',
  },
]

export function Calibration() {
  return (
    <section className="page narrow prose">
      <p className="eyebrow">Model calibration</p>
      <h1>Calibrating the RFFM model</h1>
      <p className="lead">
        Calibration adjusts a compact set of global parameters until simulated discharge matches the
        observations. RFFM, now in development, keeps the approach of WetSpa studies,
        Gauss–Marquardt–Levenberg least squares from several starting points with transformed
        residuals, and runs it with PEST++ through a Python workflow. The tools on this page already
        work on the WetSpa-based prototype.
      </p>

      <CalibrationConcept />

      <h2>1. Parameters and bounds</h2>
      <p>
        The global parameters scale the spatial maps derived from terrain, soil and land use, so a
        few numbers calibrate the whole catchment. Each has bounds, and those spanning orders of
        magnitude are searched on a log scale.
      </p>
      <div className="table-wrap">
        <table>
          <caption className="muted">Default calibration parameters (Safari, 2012: m1–m6)</caption>
          <thead>
            <tr>
              <th scope="col">Parameter</th>
              <th scope="col">Meaning</th>
              <th scope="col">Bounds</th>
            </tr>
          </thead>
          <tbody>
            {PARAMETERS.map((p) => (
              <tr key={p.name}>
                <th scope="row">
                  <code>{p.name}</code> <span className="muted">({p.thesis})</span>
                </th>
                <td>{p.meaning}</td>
                <td>{p.range}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <h2>2. Residuals and the objective</h2>
      <p>
        PEST++ minimises a sum of squared residuals. Discharge residuals break the assumptions of
        least squares in two ways: they grow with the flow, and at hourly steps each one follows the
        previous. RFFM offers residuals of
      </p>
      <ul>
        <li>discharge itself, which weights the flood peaks;</li>
        <li>log-transformed discharge, which weights low flows and recessions;</li>
        <li>Box-Cox transformed discharge, with λ estimated by maximum likelihood;</li>
        <li>
          the ARIMA disturbances of Box-Cox residuals, with the ARIMA coefficients calibrated as
          extra parameters (Safari and De Smedt, 2015). The remaining errors are white noise, so
          confidence intervals and prediction uncertainty can be trusted.
        </li>
      </ul>

      <h2>3. Search: multi-start pestpp-glm</h2>
      <p>
        <code>pestpp-glm</code>, the C++ Gauss–Marquardt–Levenberg solver of PEST++, gives fast,
        gradient-based convergence for a few physical parameters. Being a local method it can stop
        in a local minimum, so the Python workflow (pyEMU) starts several GML runs from a
        space-filling quasi-Monte Carlo sample of the parameter box: a scrambled Sobol sequence or a
        Latin hypercube from <code>scipy.stats.qmc</code>. The run with the lowest objective wins.
      </p>

      <h2>4. Parallel runs: PANTHER</h2>
      <p>
        Each GML iteration needs one model run per parameter for the Jacobian, plus a few to test
        the Marquardt lambda. PEST++&apos;s PANTHER run manager hands these runs to workers over
        TCP/IP, on the cores of one workstation or on machines in a cluster or the cloud.
      </p>

      <h2>5. Many parameters and uncertainty: pestpp-ies</h2>
      <p>
        When the model is run fully distributed with many parameters, or when the spread of the
        parameters and predictions is wanted, the same set-up runs with the iterative ensemble
        smoother <code>pestpp-ies</code>. It returns an ensemble of calibrated parameter sets
        instead of a single best one.
      </p>

      <h2>6. Semi-distributed first, then fully distributed</h2>
      <p>
        The semi-distributed model runs much faster, so it is calibrated first over the wide bounds.
        The bounds are then narrowed around its optimum and the fully distributed model is
        calibrated within them.
      </p>

      <h2>7. Other methods for comparison</h2>
      <p>
        The Python package also has built-in optimisers that need no PEST++: its own
        Gauss–Marquardt–Levenberg, Dynamically Dimensioned Search, SCE-UA, differential evolution
        and Latin hypercube sampling. They can be compared at the same number of model runs, with
        objectives such as NSE, KGE or the aggregated measure AM.
      </p>

      <h2>Running a calibration</h2>
      <pre className="code">
        <code>{`pip install "rffm-wetspa[pestpp]"
get-pestpp :python
rffm-wetspa pestpp project.json --mode glm \\
  --objective boxcox_arima --arima 2,1,0 \\
  --starts 8 --sampler sobol --workers 8 \\
  --calibration 1999-01-01..2009-12-31 \\
  --save-config calibrated.json`}</code>
      </pre>
      <p>
        Calibration runs from Python and the command line for now; starting it from this site is
        planned.
      </p>

      <h2>Further reading</h2>
      <ul>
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
        <li>
          PEST++ (U.S. Geological Survey):{' '}
          <a href="https://github.com/usgs/pestpp">github.com/usgs/pestpp</a>. pyEMU:{' '}
          <a href="https://github.com/pypest/pyemu">github.com/pypest/pyemu</a>.
        </li>
      </ul>

      <p>
        <Link to="/models/rffm" className="button">
          About the RFFM model
        </Link>{' '}
        <Link to="/explorer" className="button primary">
          See results on a sample catchment
        </Link>
      </p>
    </section>
  )
}
