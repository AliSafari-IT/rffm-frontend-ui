import { Link } from 'react-router'
import { Code, Note, Page, Table } from './parts'

export function Prepare() {
  return (
    <>
      <h1>Prepare your basin</h1>
      <p className="lead">
        The map tool turns your files into one basin folder with everything the model reads. You
        describe your data in one text file, and then give four commands.
      </p>
      <Note title="You can also do this on the website, one step at a time.">
        The page <Link to="/prepare">Prepare data</Link> makes each map on your linked computer and
        shows it to you before you go on. Put your maps in a folder of the workspace, such as{' '}
        <code>~/rffm-workspace/mybasin/dem30.asc</code>, and start there. It reads <code>.asc</code>{' '}
        maps on one grid. For other maps, use the commands on this page.
      </Note>

      <h2>Averages for each sub-basin</h2>
      <p>
        On that page, the step “Averages per subbasin (mean)” does the work of the old program{' '}
        <code>mean.f90</code>. It gives the average of each parameter map for each sub-basin, as a
        table and as a map, and writes <code>maps/averages.csv</code> and <code>maps/mean.txt</code>
        . You can add one more <code>.asc</code> map of your own. In a terminal it is{' '}
        <code>rffm-maps step PROJECT averages</code>, after the steps before it.
      </p>
      <p>
        The step “Shared data and periods” writes the folder <code>basin-data</code>: the weather of
        each sub-basin, the measured flow, and the years for calibration and validation. It belongs
        to no model, so that other models can be compared with WetSpa on the same data later.
      </p>

      <h2>1. Make a project folder</h2>
      <p>
        Keep your own files apart from the workspace of the runner. This guide uses{' '}
        <code>~/rffm-data</code> for your files and <code>~/rffm-workspace</code> for the basins
        that are ready.
      </p>
      <Code name="Example of a project folder">{`~/rffm-data/mybasin/
  maps.toml                  the description of your project
  data/elevation.tif         elevation of the ground in metres (DEM)
  data/landuse.tif           land-use classes
  data/soil.tif              soil classes
  stations/precip.gpkg       points of the rainfall stations
  stations/pet.gpkg          points of the evaporation or temperature stations
  series/precip.csv
  series/temperature.csv
  series/discharge.csv`}</Code>

      <h2>2. Describe your project</h2>
      <p>
        Make the file <code>maps.toml</code> in this folder. Copy the example and change it to your
        basin. Text after <code>#</code> is an explanation.
      </p>
      <Code name="maps.toml">{`[project]
name = "mybasin"
crs = "EPSG:32631"           # the coordinate system of the elevation map, in metres
vertical_datum = "EGM2008"   # a note for yourself: the level of the elevations
dt_hours = 24                # time step of the model: 24 is daily, 1 is hourly

[inputs]
elevation = "data/elevation.tif"
landuse = "data/landuse.tif"
soil = "data/soil.tif"

[translate]                  # leave this out when the map has the numbers 1 to 17
landuse = "worldcover"

[inputs.stations]
p = "stations/precip.gpkg"   # rainfall
e = "stations/pet.gpkg"      # evaporation, or temperature to calculate it from

[terrain]
outlet = [500915.0, 4500015.0]   # x and y of the outlet, on the river
stream_threshold = 100           # cells that must drain into a cell to make it a stream
subcatchment_threshold = 2000    # cells that must drain into a stream that gets its own sub-basin

[forcing]
start = "2010-01-01"         # first day of the model
end = "2017-12-31"           # last day of the model

[forcing.precipitation]
series = "series/precip.csv"
layout = "wide"              # one column for each station
missing_values = [-9999]

[forcing.pet]                # calculated from temperature
method = "oudin"
series = "series/temperature.csv"
layout = "wide"
latitude = 40.7              # degrees north; negative in the south

[[forcing.discharge]]
name = "outlet"
series = "series/discharge.csv"
layout = "wide"
station = "outlet"           # the heading of the column with the flow`}</Code>

      <h3>When you have measured evapotranspiration</h3>
      <Code>{`[forcing.pet]
series = "series/pet.csv"
layout = "wide"`}</Code>

      <h3>Choosing a method for evapotranspiration</h3>
      <Table
        caption="Methods that need only air temperature"
        head={['Method', 'Needs', 'Remark']}
        rows={[
          [<code>oudin</code>, 'Daily mean', 'Simple, made for rainfall-runoff models'],
          [
            <code>hargreaves</code>,
            'Daily minimum and maximum',
            'Give them with tmin_series and tmax_series, or give hourly values',
          ],
          [<code>hamon</code>, 'Daily mean', 'Uses the length of the day'],
        ]}
      />

      <h3>When snow matters</h3>
      <p>
        Add the temperature stations and the temperature table, and switch snow on in the model. The
        two snow numbers are first values, which you can calibrate later.
      </p>
      <Code>{`[inputs.stations]
p = "stations/precip.gpkg"
e = "stations/pet.gpkg"
t = "stations/pet.gpkg"      # temperature

[forcing.temperature]
series = "series/temperature.csv"
layout = "wide"

[package]
config = { parameters = { k_snow = 3.0, k_rain = 0.01 } }`}</Code>

      <h3>When you have gauges inside the basin</h3>
      <p>
        Put the gauges in a point layer, so that a sub-basin ends at each of them. Then add a flow
        series with a place for each gauge. The outlet must stay the first one.
      </p>
      <Code>{`[terrain]
gauges = "stations/gauges.gpkg"      # add this line to [terrain]

[[forcing.discharge]]                # after the one of the outlet
name = "upper"
series = "series/discharge.csv"
layout = "wide"
station = "upper"

[package.gauges.upper]
location = [500900.0, 4501200.0]`}</Code>

      <h2>3. Look if everything is there</h2>
      <Code>{`rffm-maps status ~/rffm-data/mybasin`}</Code>
      <p>
        You see a table of your maps, stations and series, and then READY, WARNINGS or NOT READY.
        Repair every error. Read every warning and decide if it is right for your basin. A warning
        that land use or soil “will be resampled” is normal when they have another grid.
      </p>
      <p>
        The table also shows the lowest and highest elevation. Compare them with your basin. A
        warning about unknown land-use or soil numbers names the numbers and their cells. See
        “Translate the numbers of your maps” on the page{' '}
        <Page to="your-data">Collect your data</Page>.
      </p>

      <h2>4. Make the maps and the tables</h2>
      <Code>{`rffm-maps prepare ~/rffm-data/mybasin
rffm-maps forcing ~/rffm-data/mybasin
rffm-maps status ~/rffm-data/mybasin`}</Code>
      <p>
        The first command makes the folder <code>maps</code>. It finds the rivers, the sub-basins
        and the slope, and gives each cell its soil and land-use values. The second one makes the
        folder <code>forcing</code> with the tables of rainfall, evaporation and flow, and fills
        small gaps.
      </p>

      <h2>5. Look at the result before you go on</h2>
      <p>Mistakes are easy to see now and hard to find later. Take ten minutes for this:</p>
      <ol>
        <li>
          Open <code>maps/watershed.asc</code> and <code>maps/link.asc</code> in QGIS, on top of a
          background map. Is the shape of the basin right, and are the rivers where they should be?
          If not, move the outlet onto the river, or change <code>stream_threshold</code>.
        </li>
        <li>
          Open <code>maps/runoff_co.asc</code>. Holes inside the basin mean that the land-use or
          soil map has no value there.
        </li>
        <li>
          Read the area in the line “water balance” of the last command. Compare it with the area
          that the water authority gives. A difference of more than a few percent usually means that
          the outlet is in the wrong place.
        </li>
        <li>
          Look at Q/P in the same line. This is the part of the rainfall that leaves as river flow.
          Above 1 is not possible without water from elsewhere. It often means a wrong area or a
          wrong unit.
        </li>
        <li>
          Read <code>forcing/qc-report.md</code>. It lists values that cannot be right, long gaps,
          and stations that do not agree with their neighbours.
        </li>
      </ol>

      <h2>6. Make the basin folder</h2>
      <Code>{`rffm-maps package ~/rffm-data/mybasin -o ~/rffm-workspace/mybasin`}</Code>
      <p>
        The folder <code>~/rffm-workspace/mybasin</code> is now ready for the model. Its settings
        file is <code>wetspa.json</code>. On this website you call it{' '}
        <code>mybasin/wetspa.json</code>.
      </p>
      <h3>When your data change</h3>
      <p>
        Repair your files and run the commands again. Then make a new folder such as mybasin-2, or
        replace the files in the old one with <code>--force</code>:
      </p>
      <Code>{`rffm-maps package ~/rffm-data/mybasin -o ~/rffm-workspace/mybasin --force`}</Code>
      <p>
        This replaces only the files that the map tool made. Calibrations, scenario files and
        results stay. If you changed <code>wetspa.json</code> yourself, the old one is kept as{' '}
        <code>wetspa.json.bak</code>, and you copy your changes to the new file.
      </p>
      <Note title="Old calibrations belong to the old data.">
        After a change of the maps or the series, calibrate again before you trust the parameter
        values. A new folder keeps the two apart.
      </Note>

      <h2>If you already have a WetSpa project</h2>
      <p>
        A project of the old WetSpa program, with the folders <code>ArcView/ASCii</code> and{' '}
        <code>Model/Input</code>, needs no map tool:
      </p>
      <Code>{`rffm-wetspa import-legacy path/to/project -o ~/rffm-workspace/mybasin/wetspa.json`}</Code>
      <p>
        The settings file points to the files of the old project, so leave that project where it is.
        Next step: <Page to="first-run">Check and run the model</Page>.
      </p>
    </>
  )
}
