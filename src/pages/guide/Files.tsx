import { Code, Page, Table } from './parts'

export function Files() {
  return (
    <>
      <h1>Files and settings</h1>
      <p className="lead">
        The settings of the map tool, the settings of the model, and the form of all tables and
        maps.
      </p>

      <h2>maps.toml: how your data become a basin</h2>
      <p>
        A full example is on the page <Page to="prepare">Prepare your basin</Page>. These are the
        settings that you are most likely to need.
      </p>
      <Table
        caption="[project], [inputs] and [terrain]"
        head={['Setting', 'Meaning', 'When you leave it out']}
        rows={[
          [
            <code>crs</code>,
            'Coordinate system of the project, for example EPSG:32631. In metres.',
            'Needed',
          ],
          [
            <code>vertical_datum</code>,
            'Level of the elevations, such as EGM2008. A note only, not used to calculate.',
            'Nothing is noted',
          ],
          [<code>dt_hours</code>, 'Time step of the model in hours', '24'],
          [<code>outlet</code>, 'x and y of the outlet', 'The whole map is used as the basin'],
          [
            <code>outlet_snap</code>,
            'The outlet moves to the largest stream within this many cells',
            '5',
          ],
          [
            <code>stream_threshold</code>,
            'Cells that must drain into a cell to make it a stream',
            '100',
          ],
          [
            <code>subcatchment_threshold</code>,
            'The same for a stream that gets its own sub-basin. Higher gives fewer sub-basins.',
            'As stream_threshold',
          ],
          [<code>min_slope</code>, 'Smallest slope, in percent', '0.01'],
          [<code>gauges</code>, 'Point layer with gauges inside the basin', 'None'],
          [<code>station_id_field</code>, 'Field with the number of each station', 'NR1'],
        ]}
      />
      <Table
        caption="[translate]"
        head={['Setting', 'Meaning', 'When you leave it out']}
        rows={[
          [
            <code>landuse</code>,
            'Translation of the land-use numbers: corine, corine-raster, nlcd, worldcover, or the path of your own table',
            'The map must have the numbers 1 to 17',
          ],
          [
            <code>soil</code>,
            'Translation of the soil numbers: the path of your own table',
            'The map must have the numbers 1 to 12',
          ],
        ]}
      />
      <Table
        caption="[wetspa]"
        head={['Setting', 'Meaning', 'When you leave it out']}
        rows={[
          [
            <code>tables</code>,
            'Folder with your own tables for soil and land use',
            'The tables of the WetSpa manual',
          ],
          [
            <code>radius_frequency</code>,
            'Flood size for the travel times, as a return period',
            'T2 (two years)',
          ],
          [<code>impervious</code>, 'Part of a built-up cell that is sealed', '0.30'],
          [
            <code>initial_moisture</code>,
            'Makes a map with the first soil moisture',
            'k_ss is used',
          ],
        ]}
      />
      <Table
        caption="[forcing] and its tables"
        head={['Setting', 'Meaning', 'When you leave it out']}
        rows={[
          [<code>start</code>, 'First day of the model', 'Needed in practice'],
          [<code>end</code>, 'Last day of the model', 'Needed in practice'],
          [<code>series</code>, 'Your file, or the folder with files', 'Needed'],
          [
            <code>layout</code>,
            'wide: a column for each station. long: rows with station, time, value. files: one file for each station. wetspa: a table of the model.',
            'long',
          ],
          [<code>scale</code>, 'Your values are multiplied by this. 0.1 for tenths of mm.', '1'],
          [<code>missing_values</code>, 'Numbers that mean “no value”', 'Only empty, NA and NaN'],
          [
            <code>timestamp</code>,
            '"start" or "end": which side of its interval a time names',
            'Dates name their own day, other times are the end',
          ],
          [
            <code>time_shift_hours</code>,
            'Hours to add to the times. -1 to go from UTC+1 to UTC.',
            '0',
          ],
          [
            <code>time_format</code>,
            'Form of the dates, for example "%d/%m/%Y"',
            '2010-01-31 or 2010-01-31 13:00',
          ],
          [
            <code>min_coverage</code>,
            'Part of a step that must have values, for temperature and flow',
            '1.0',
          ],
          [
            <code>fill</code>,
            'How gaps are filled: nearest station, interpolate or zero. Flow is not filled.',
            'Rainfall: nearest. Others: interpolate, then nearest.',
          ],
          [<code>max_gap_steps</code>, 'Longest gap that is interpolated', '3'],
          [
            <code>qc</code>,
            'Limits for values that cannot be right',
            'Limits that fit most climates',
          ],
        ]}
      />
      <Table
        caption="[package]"
        head={['Setting', 'Meaning']}
        rows={[
          [
            <code>config</code>,
            'Settings to put in wetspa.json, such as parameters or the model variant',
          ],
          [<code>gauges.NAME</code>, 'Place of an inner gauge: subbasin = 4, or location = [x, y]'],
        ]}
      />

      <h2>wetspa.json: the settings of the model</h2>
      <Code name="wetspa.json, as the map tool writes it">{`{
  "title": "mybasin",
  "grid_dir": "grids",
  "precip_file": "tables/P.txt",
  "pet_file": "tables/PET.txt",
  "obs_discharge_file": "tables/Q.txt",
  "output_dir": "output",
  "dt_hours": 24,
  "model": "distributed",
  "routing": "river",
  "gauges": [{ "name": "outlet", "subbasin": 7, "obs_file": "tables/Q.txt" }]
}`}</Code>
      <p>Paths are seen from the folder of this file. More settings that you can add:</p>
      <Table
        caption="Other settings of wetspa.json"
        head={['Setting', 'Meaning']}
        rows={[
          [
            <code>parameters</code>,
            <>
              Values that differ from the first values, see <Page to="parameters">Parameters</Page>
            </>,
          ],
          [<code>temp_file</code>, 'Table with temperature, for snow'],
          [
            <code>maps</code>,
            'Maps to write: runoff, interflow, recharge, evapotranspiration or moisture, over a period',
          ],
          [
            <code>routing</code>,
            'river goes through the sub-basins. outlet goes straight to the outlet, without inner gauges.',
          ],
          [
            <code>drainage_exponent</code>,
            'How fast water leaves the soil. brooks_corey keeps wet soil wet for longer. The map tool writes it for steps shorter than a day. table is used when you leave it out.',
          ],
          [
            <code>precip_grid_file</code>,
            'Rainfall as a grid for every step, instead of stations. Also pet_grid_file and temp_grid_file.',
          ],
        ]}
      />
      <Code name="Maps of one year">{`"maps": [
  { "variable": "runoff", "start": "2015-01-01T00:00", "end": "2015-12-31T00:00" },
  { "variable": "evapotranspiration", "start": "2015-01-01T00:00", "end": "2015-12-31T00:00" }
]`}</Code>

      <h2>Scenarios: try something without changing the basin</h2>
      <p>
        A scenario is a small file that names another settings file and tells only what is
        different. Give it its own output folder.
      </p>
      <Code name="~/rffm-workspace/mybasin/wetter-soil.json">{`{
  "extends": "wetspa.json",
  "output_dir": "output-wetter-soil",
  "parameters": { "k_run": 1.5 }
}`}</Code>
      <p>
        Use it like any settings file, here or in the terminal:{' '}
        <code>mybasin/wetter-soil.json</code>. You can also{' '}
        <Page to="scenarios">save scenarios on this website</Page>, without such a file.
      </p>

      <h2>Tables of the model</h2>
      <p>
        The map tool makes these for you. If you write them yourself: one heading line, then for
        every step the year, month, day, hour, and one value for each station. The columns follow
        the station numbers.
      </p>
      <Code name="tables/P.txt">{`year month day hour 1 2 3
2010 1 1 0 0.5 0.5 0.6
2010 1 2 0 0 0 0
2010 1 3 0 12.4 11.8 10.9`}</Code>
      <Table
        caption="Tables"
        head={['File', 'Values', 'Missing values']}
        rows={[
          ['P.txt', 'Rainfall, mm in each step', 'Not allowed'],
          ['PET.txt', 'Potential evapotranspiration, mm in each step', 'Not allowed'],
          ['T.txt', 'Temperature, °C, only for snow', 'Not allowed'],
          ['Q.txt', 'Measured flow, m³/s, one column', '-9999'],
        ]}
      />

      <h2>Maps of the model</h2>
      <p>
        All maps are ESRI ASCII grids with the same size, in the folder <code>grids</code>. Cells
        outside the basin hold the NODATA value.
      </p>
      <Table
        caption="Files in the folder grids"
        head={['File (.asc)', 'Content', 'Unit']}
        rows={[
          ['watershed, link', 'Number of the sub-basin, and of the river part', ''],
          ['slope', 'Slope', '%'],
          ['runoff_co', 'Potential runoff coefficient', '0 to 1'],
          ['depression', 'Depression storage', 'mm'],
          ['interc_min, interc_max', 'Interception in winter and summer', 'mm'],
          ['rootdepth', 'Depth of the roots', 'm'],
          ['conductivity', 'Saturated conductivity', 'mm/h'],
          ['porosity, fieldcap, wiltingpoint, residual', 'Water content of the soil', 'm³/m³'],
          ['poreindex', 'Pore size index', ''],
          ['t0_s, delta_s', 'Travel time to the river, and its spread', 'h'],
          ['t0_h, delta_h', 'Travel time to the outlet, and its spread', 'h'],
          ['thiessen_p, thiessen_e, thiessen_t', 'Station that each cell uses', ''],
          ['imperviousness', 'Sealed part of a cell. You may add this one yourself.', '0 to 1'],
        ]}
      />

      <h2>Output</h2>
      <Table
        caption="Columns of the output tables"
        head={['File', 'Columns']}
        rows={[
          [
            'discharge.csv',
            'time, rain_mm, qs_m3s (surface runoff), qi_m3s (interflow), qg_m3s (groundwater), q_m3s (total), q_obs_m3s (measured)',
          ],
          [
            'balance.csv',
            'time, then in mm: rain, interception, soil moisture, infiltration, evapotranspiration, percolation, surface runoff, interflow, groundwater flow, total runoff, groundwater storage',
          ],
          ['gauges.csv', 'time, then the same flow columns for each gauge'],
        ]}
      />
    </>
  )
}
