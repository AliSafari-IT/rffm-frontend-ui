import { Link } from 'react-router'
import { Code, Note, Page, Table } from './parts'

export function FloodMap() {
  return (
    <>
      <h1>Make a flood map</h1>
      <p className="lead">
        WetSpa turns rainfall into river flow. The flood model SFINCS of Deltares lets that flow run
        over the land, and shows where the water comes and how deep it gets.
      </p>
      <Note title="Not a forecast">
        The flood peaks of WetSpa are often much too low, so the real flood can be larger than the
        map. Compare your basin with measured floods first, and do not use a map to judge the risk
        at a place.
      </Note>

      <h2>1. Switch SFINCS on</h2>
      <p>
        This needs <a href="https://docs.docker.com/engine/install/">Docker</a> on your computer,
        and a processor of the type x86-64. Install the runner again with its part for SFINCS:
      </p>
      <Code>{`~/rffm/bin/pip install --upgrade "$HOME/rffm-simulation-engine[sfincs]"`}</Code>
      <p>
        Then add this line to <code>~/.config/rffm/runner.toml</code>, and start the runner again.
        By using the program of Deltares you accept{' '}
        <a href="https://download.deltares.nl/sfincs">its license</a>.
      </p>
      <Code>{`sfincs_command = "docker"`}</Code>

      <h2>2. Put a flood model in your workspace</h2>
      <p>
        A flood model holds the ground, the roughness and the edges of one place. RFFM does not make
        it. You can make one with{' '}
        <a href="https://deltares.github.io/hydromt_sfincs/">HydroMT-SFINCS</a>, or use one that you
        have. It is a folder with the file <code>sfincs.inp</code>, and needs a regular grid.
      </p>
      <p>
        Add a file <code>rffm-flood.json</code> to that folder. It tells at which gauges of WetSpa
        the river enters the flood model, and in which cells. The flow of a gauge is shared equally
        by its cells, so name all cells across a wide river.
      </p>
      <Code name="rffm-flood.json">{`{
  "title": "Mill creek, from the bridge to the town",
  "vertical_datum": "NAVD88",
  "inflow": {
    "upstream": [[362550, 3996510], [362570, 3996510]]
  }
}`}</Code>
      <p>
        The gauge <code>upstream</code> must also be under <code>gauges</code> in the settings file
        of your basin, and both models must use the same coordinate system.
      </p>

      <h2>3. Calculate the river flow</h2>
      <p>
        On <Link to="/runs">Runs</Link>, choose WetSpa. Under “Also save the river flow for a flood
        model”, choose your flood model. Then choose the basin and start the run. Use hourly steps,
        because daily steps flatten a flood.
      </p>

      <h2>4. Make the map</h2>
      <p>
        About a minute after that run, choose SFINCS on <Link to="/runs">Runs</Link>. Choose the
        flood model, the river flow and the days of the flood, and press “Make the flood map”. The
        page of the run then has a button to open the map.
      </p>
      <Table
        caption="What stays on your computer"
        head={['File in runs/ of the flood model', 'What it holds']}
        rows={[
          [<code>water_depth_max.asc</code>, 'The deepest water in each cell, for QGIS'],
          [<code>water_level.csv</code>, 'Water levels at the points that the flood model names'],
          [<code>discharge.csv</code>, 'Flow through the lines that the flood model names'],
          [<code>sfincs_map.nc</code>, 'All maps, as SFINCS wrote them'],
        ]}
      />

      <h2>Without a run of WetSpa</h2>
      <p>
        You can also give the river flow yourself, such as a measured flood or a design flow, and a
        water level at the edge. Do that in a <Page to="scenarios">scenario</Page>.
      </p>

      <h2>What the map leaves out</h2>
      <ul>
        <li>Rain on the area itself, and side streams between the gauges.</li>
        <li>Bridges, dikes and pumps, unless they are in your flood model.</li>
        <li>Detail inside a cell. The map shows the mean depth of the cell.</li>
      </ul>
      <p>
        See also <Page to="limits">What RFFM cannot do yet</Page>.
      </p>
    </>
  )
}
