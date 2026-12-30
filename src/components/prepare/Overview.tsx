const PARTS = [
  {
    title: 'Your maps',
    give: 'Elevation, land use and soil, as .asc maps on one grid.',
    get: 'A check of the maps, and a picture of each one.',
  },
  {
    title: 'Terrain and rivers',
    give: 'The outlet, with a click on the river.',
    get: 'Flow direction, flow accumulation, streams, sub-basins and slope.',
  },
  {
    title: 'Weather and flow',
    give: 'Stations with rainfall, evapotranspiration and temperature, and measured flow.',
    get: 'Thiessen polygons, and checked series on the time step of the model.',
  },
  {
    title: 'Basin data for every model',
    give: 'The years for calibration and the years for validation.',
    get: 'A table with a row for each sub-basin, and one folder with weather, flow and periods that every model can start from.',
  },
  {
    title: 'WetSpa model',
    give: 'A few choices, such as the paved share of towns.',
    get: 'All parameter maps, their averages for each sub-basin (the mean.txt of mean.f90), and a model that is ready to calibrate.',
  },
]

/** The whole preparation on one page, so that it is clear before anything is installed. */
export function Overview() {
  return (
    <>
      <ol className="prepare-overview">
        {PARTS.map(({ title, give, get }) => (
          <li key={title}>
            <h3>{title}</h3>
            <dl>
              <dt>You give</dt>
              <dd>{give}</dd>
              <dt>You get</dt>
              <dd>{get}</dd>
            </dl>
          </li>
        ))}
      </ol>
      <p>
        After this you calibrate and validate the model. WetSpa is the only rainfall-runoff model
        that runs here now. The shared basin data are made so that other models can be compared with
        it later, on the same years.
      </p>
    </>
  )
}
