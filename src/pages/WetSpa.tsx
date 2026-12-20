import { Link } from 'react-router'
import { WetSpaConcept } from '../components/WetSpaConcept'

export function WetSpa() {
  return (
    <section className="page narrow prose">
      <p className="eyebrow">Model</p>
      <h1>WetSpa</h1>
      <p className="lead">
        WetSpa (Water and Energy Transfer between Soil, Plants and Atmosphere) is a physically
        based, spatially distributed hydrological model developed at the Vrije Universiteit Brussel.
        It simulates how rainfall becomes river discharge, through interception, snow, infiltration,
        evapotranspiration, soil moisture, interflow and groundwater.
      </p>

      <WetSpaConcept />

      <h2>Two variants</h2>
      <div className="cards">
        <article className="card">
          <h3>Semi-distributed</h3>
          <p>
            One water store per subbasin. Fast enough to search wide parameter ranges, so it is
            calibrated first.
          </p>
        </article>
        <article className="card">
          <h3>Fully distributed</h3>
          <p>
            Every grid cell is modelled. It is then calibrated within the narrowed ranges, and maps
            the processes across the catchment.
          </p>
        </article>
      </div>
      <p>
        Both variants share their inputs, parameters and outputs, so a parameter means the same in
        each. Calibrating the distributed model directly from wide ranges would take far longer.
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
          original program exactly, so earlier studies can be repeated.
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
