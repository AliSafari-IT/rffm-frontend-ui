import { Fragment } from 'react'

const WORDS: [string, string][] = [
  [
    'AM, aggregated measure',
    'Score that combines shape, efficiency and volume of the flow. 1 is perfect.',
  ],
  ['Basin', 'All land from which water flows to one point of a river. Also called catchment.'],
  ['Calibration', 'Searching for the parameter values with which the model fits measured flow.'],
  ['Cell', 'One square of the map.'],
  ['CRS', 'Coordinate reference system: how the numbers x and y belong to a place on earth.'],
  [
    'DEM',
    'Digital elevation model: a raster with the real elevation of the land in each cell, in metres.',
  ],
  ['DSM', 'Digital surface model: a DEM that includes trees and buildings.'],
  ['DTM', 'Digital terrain model: a DEM of the bare ground.'],
  ['Discharge', 'River flow: the volume of water that passes in a second, in m³/s.'],
  ['Docker', 'Program that runs another program with everything it needs.'],
  ['Evapotranspiration', 'Water that goes back to the air from soil, water and plants.'],
  ['Field capacity', 'Water that a soil can hold after it has drained.'],
  ['Forcing', 'The weather that drives the model: rainfall, evaporation and temperature.'],
  ['Gauge', 'Place where river flow is measured.'],
  ['Hydrograph', 'Chart of river flow over time.'],
  ['Interception', 'Rain that stays on leaves and evaporates.'],
  ['Interflow', 'Water that flows sideways through the soil to the river.'],
  ['Objective', 'The number that a calibration makes as small as possible.'],
  ['Outlet', 'Lowest point of the basin, where all its water leaves.'],
  [
    'Parameter',
    'Number in the model that you can set, such as the speed at which groundwater empties.',
  ],
  [
    'PET',
    'Potential evapotranspiration: how much would evaporate if there were always enough water.',
  ],
  ['Raster, grid', 'Map made of cells that each hold one value.'],
  ['Runner', 'Program on your computer that carries out the runs you start on this website.'],
  [
    'Revision',
    'A scenario on this website as it was saved once. It never changes, and each run names its revision.',
  ],
  [
    'Scenario',
    'Another version of a run, to compare. On this website it is saved in a project. On your computer it is a settings file that changes only a few things of another one.',
  ],
  ['Sensitivity', 'How much the result changes when one parameter changes.'],
  [
    'Settings file',
    'File that tells the model which data and parameters to use, such as wetspa.json.',
  ],
  ['Sub-basin', 'Part of the basin that drains to one part of the river.'],
  ['Token', 'Secret text with which your computer shows who it is.'],
  ['Validation', 'Testing the calibrated values on years that were not used to find them.'],
  ['Warm-up', 'First part of a run, needed to fill the stores of the model. It is not scored.'],
  ['Vertical datum', 'The level from which elevations are measured, such as mean sea level.'],
  ['WetSpa', 'The model of the Vrije Universiteit Brussel on which RFFM is built.'],
  ['Workspace', 'Folder on your computer that holds your basins for the runner.'],
]

export function Glossary() {
  return (
    <>
      <h1>Glossary</h1>
      <p className="lead">Short explanations of the words in this guide.</p>
      <dl className="guide-words">
        {WORDS.map(([word, meaning]) => (
          <Fragment key={word}>
            <dt>{word}</dt>
            <dd>{meaning}</dd>
          </Fragment>
        ))}
      </dl>
    </>
  )
}
