import { Code, Note, Page, Table } from './parts'

export function Parameters() {
  return (
    <>
      <h1>Parameters</h1>
      <p className="lead">
        The model has two kinds of parameters. Most come from your maps and stay fixed. A few count
        for the whole basin, and these are the ones that you calibrate.
      </p>

      <h2>The six that are normally calibrated</h2>
      <Table
        caption="First values are for a daily time step"
        head={[
          'Name',
          'Meaning',
          'What a higher value does',
          'First value',
          'Daily range',
          'Hourly range',
        ]}
        rows={[
          [
            <code>k_run</code>,
            'How strongly surface runoff depends on wet soil when rain is light',
            'Less surface runoff from dry soil',
            '1',
            '1 to 8',
            '1 to 25',
          ],
          [
            <code>p_max</code>,
            'Rainfall of one step (mm) from which that extra effect of dry soil ends',
            'More storms count as light rain, so less surface runoff',
            '100',
            '10 to 500, log',
            '10 to 200, log',
          ],
          [
            <code>k_ep</code>,
            'Correction of potential evapotranspiration',
            'More evapotranspiration, so less river flow',
            '1',
            '0.5 to 1.5',
            '0.75 to 1.25',
          ],
          [
            <code>g_max</code>,
            'Groundwater store (mm) at which plants can take all they still need from it',
            'Less evaporation from groundwater, so a little more flow in dry periods. Often it has little effect.',
            '400',
            '50 to 2000',
            '50 to 300',
          ],
          [
            <code>ki</code>,
            'Strength of interflow',
            'More and faster flow through the soil after rain',
            '1',
            '0.5 to 100, log',
            '0.1 to 25, log',
          ],
          [
            <code>kg</code>,
            'Part of the groundwater that flows out in one step',
            'Groundwater empties faster, so flow drops faster in dry periods',
            '0.01',
            '0.0001 to 0.1, log',
            '0.000001 to 0.01, log',
          ],
        ]}
      />
      <p>
        “Log” means that the search looks at ratios: from 0.001 to 0.01 is as large a step as from
        0.01 to 0.1.
      </p>

      <h2>Others, normally kept fixed</h2>
      <Table
        caption="Change these only for a reason"
        head={['Name', 'Meaning', 'First value', 'Range']}
        rows={[
          [
            <code>k_ss</code>,
            'Soil moisture at the start, as a part of field capacity. A warm-up year removes its effect.',
            '1',
            '0.5 to 1.2',
          ],
          [
            <code>g0</code>,
            'Groundwater at the start (mm). A long warm-up removes its effect.',
            '10',
            '0 to 200',
          ],
          [<code>t0</code>, 'Temperature at which snow melts (°C)', '0', '-2 to 2'],
          [
            <code>k_snow</code>,
            'Melt for each degree and day (mm). Below 0, snow is switched off.',
            '-1 (no snow)',
            '1 to 6',
          ],
          [<code>k_rain</code>, 'Extra melt when rain falls on snow (1/°C/day)', '0', '0 to 0.05'],
          [
            <code>gws_exp</code>,
            'Shape of the groundwater outflow. With 1 it is in proportion to the store.',
            '1',
            '1 to 2',
          ],
          [
            <code>m7</code>,
            'Only with the runoff scheme “antecedent”, which is an experiment: rain (mm) after which it begins',
            'none',
            '1 to 5',
          ],
          [
            <code>m8</code>,
            'Only with the same scheme: scale of the rainfall intensity (mm/h)',
            'none',
            '0.02 to 500, log',
          ],
        ]}
      />
      <Note title="Snow and calibration.">
        The present value of a parameter must lie inside its range. To calibrate <code>k_snow</code>
        , switch snow on first, with a value such as 3.
      </Note>

      <h2>Another time step</h2>
      <p>
        The website suggests the range for the time step of your basin, and says which one that is.{' '}
        <code>kg</code> and <code>p_max</code> are for one time step, so never copy their values
        from a daily to an hourly model. For an hourly model, start with <code>kg</code> 0.00042 and{' '}
        <code>g_max</code> 250. The map tool writes both in the settings file; if you made that file
        yourself, add them. For other steps, such as 6 hours, there are no published ranges, so look
        at the suggested ones with care. This command shows the table for any time step:
      </p>
      <Code>{`rffm-wetspa parameters --dt-hours 1`}</Code>

      <h2>Give your own values</h2>
      <p>
        Write them in the settings file of the basin or, better, in a scenario. What you leave out
        keeps its first value.
      </p>
      <Code name="Part of wetspa.json">{`"parameters": {
  "k_run": 2.5,
  "p_max": 46,
  "kg": 0.033
}`}</Code>

      <h2>Values from the maps</h2>
      <p>
        The map tool looks these up for each cell in tables. The tables are the same for all basins
        and come from the WetSpa manual of 2009.
      </p>
      <Table
        caption="Where the values of a cell come from"
        head={['From', 'Values']}
        rows={[
          [
            'Soil class',
            'Conductivity, porosity, field capacity, wilting point, residual moisture, pore size index',
          ],
          ['Land-use class', 'Root depth, roughness (Manning), interception, share of plants'],
          ['Land use, soil and slope', 'Runoff coefficient, depression storage'],
          ['Elevation and land use', 'Travel times to the river and to the outlet'],
        ]}
      />
      <p>
        If you know better values for your region, copy the tables with{' '}
        <code>rffm-maps tables</code>, change them, and name the folder in <code>maps.toml</code>.
        See <Page to="files">Files and settings</Page>.
      </p>
    </>
  )
}
