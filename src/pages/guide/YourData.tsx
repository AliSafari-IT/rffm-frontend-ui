import { Code, Note, Page, Table } from './parts'

export function YourData() {
  return (
    <>
      <h1>Collect your data</h1>
      <p className="lead">
        RFFM works for any basin. You bring three maps, the places of your stations and your
        measured series. This page tells what each of them must look like.
      </p>

      <h2>What you need</h2>
      <Table
        caption="Input of the model"
        head={['Data', 'Needed?', 'Form']}
        rows={[
          [
            'Elevation map (DEM)',
            'Yes',
            'Raster with the real elevation of the ground in metres. It must cover the whole basin with some space around it.',
          ],
          [
            'Land use',
            'Yes',
            'Raster with class numbers. The map tool can translate them to the numbers 1 to 17 of the model.',
          ],
          [
            'Soil texture',
            'Yes',
            'Raster with class numbers. The map tool can translate them to the numbers 1 to 12 of the model.',
          ],
          ['Place of the outlet', 'Yes', 'One point, x and y, on the river'],
          ['Rainfall', 'Yes', 'One or more stations, hourly or daily, in mm'],
          [
            'Potential evapotranspiration',
            'Yes, or air temperature',
            'One or more stations, in mm. Without it, the map tool calculates it from air temperature.',
          ],
          [
            'Measured flow at the outlet',
            'For a calibration',
            'One series in m³/s. It may have gaps.',
          ],
          ['Air temperature', 'With snow', 'One or more stations, in °C'],
          [
            'Measured flow inside the basin',
            'No',
            'Gauges upstream of the outlet, to test the model there too',
          ],
        ]}
      />
      <p>
        <strong>How many years?</strong> Three parts are needed: a warm-up of about one year, years
        to calibrate and other years to test. With less than about three years the calibration page
        cannot suggest a division. Eight years or more, with wet and dry ones, is much better.
      </p>

      <h2>The elevation map</h2>
      <p>
        The model needs a <strong>digital elevation model (DEM)</strong>. It calculates slopes, flow
        directions, rivers and travel times from it, so each cell must hold a real, measured
        elevation. A picture of the relief does not work, for example a grayscale height map with
        values from 0 to 255 or a shaded relief map. Its values only tell what is lighter or darker.
      </p>
      <Table
        caption="What the DEM must have"
        head={['Property', 'Needed', 'Why']}
        rows={[
          [
            'Values',
            'Elevation in metres, with decimals if possible. Feet must be converted, see below.',
            'Slope is the difference in elevation divided by the distance, so both must be in metres',
          ],
          [
            'Coordinate system',
            'Projected, in metres, and written in the file or in maps.toml',
            'It gives the cells their real size and place',
          ],
          [
            'Vertical datum',
            'Known, and the same in the whole map',
            'It tells from which level the elevations are measured. Parts with different datums make false steps where they meet.',
          ],
          [
            'Surface',
            'The bare ground, if you can choose',
            'Trees, buildings and bridges in the map block or move the flow',
          ],
        ]}
      />
      <p>
        A DEM of the bare ground is called a <strong>digital terrain model (DTM)</strong>. Take one
        if your country offers it. A digital surface model (DSM) includes trees and buildings. It is
        usable for a first try, but check the rivers with extra care.
      </p>
      <p>
        Before you go on, open the map in QGIS and click on a few places with the Identify tool.
        Compare the values with known elevations, such as a hilltop and the river at the outlet. The
        information of the layer shows the coordinate system. The vertical datum is usually in the
        description of the data source.
      </p>
      <h3>Make it ready with one command</h3>
      <p>
        A downloaded DEM often comes in several files, in degrees, in feet or with very small cells.
        The <Page to="install">map tool</Page> makes one ready map from it. Go to your project
        folder first:
      </p>
      <Code>{`cd ~/rffm-data/mybasin
rffm-maps elevation downloads/tile1.tif downloads/tile2.tif \\
  --crs EPSG:32631 --cell 100 --area basin.gpkg -o data/elevation.tif`}</Code>
      <Table
        caption="Options of rffm-maps elevation"
        head={['Option', 'Meaning']}
        rows={[
          [
            <code>--crs</code>,
            'Coordinate system of the result, in metres, such as the UTM zone of your basin',
          ],
          [<code>--cell</code>, 'Cell size in metres'],
          [
            <code>--area</code>,
            'A layer with a polygon or points. The result is the rectangle around it, with 10 extra cells on each side.',
          ],
          [
            <code>--bounds</code>,
            'Instead of --area: the rectangle itself, as lowest x, lowest y, highest x and highest y',
          ],
          [
            <code>--unit</code>,
            'metres or feet, when the files do not name their unit or name a wrong one. Feet are converted.',
          ],
        ]}
      />
      <p>
        Take the area wide enough: the whole basin must fit in it, also the parts that you are not
        sure about. The command prints the lowest and highest elevation, and the lines for{' '}
        <code>maps.toml</code>. It does not change the vertical datum. You can also do these steps
        in QGIS.
      </p>

      <Note title="Always compare the lowest and highest elevation with your basin.">
        <code>rffm-maps status</code> shows them. It gives an error for a colour picture, for a map
        without a position, and for a file that names another unit than metres. It gives a warning
        for a grayscale picture with values from 0 to 255. But a file does not always name its unit,
        so a DEM in feet can still pass.
      </Note>

      <h2>Rules for all maps</h2>
      <ul>
        <li>
          <strong>Use coordinates in metres.</strong> Take a projected coordinate system, such as
          the UTM zone of your basin or your national grid. A map in degrees of longitude and
          latitude, or in feet, gives wrong slopes and areas. The map tool stops with an error when
          the file or <code>maps.toml</code> names such a system.
        </li>
        <li>
          <strong>The elevation map decides the grid.</strong> Its cell size, extent and coordinate
          system become those of the model. Land use and soil may have another grid. They are then
          fitted to the elevation map, each cell getting the most common class.
        </li>
        <li>
          <strong>Choose the cell size on purpose.</strong> Smaller cells show more detail and take
          more time. Halving the cell size makes four times as many cells. Keep the basin below
          about 2 million cells. For a first try, 50,000 cells is plenty.
        </li>
        <li>
          <strong>Files:</strong> ESRI ASCII grids (<code>.asc</code>) or GeoTIFF (<code>.tif</code>
          ). An <code>.asc</code> file does not name its coordinate system, so it must be the one
          that you write in the project file.
        </li>
        <li>
          <strong>No holes.</strong> Every cell of the basin needs an elevation, a land use and a
          soil.
        </li>
      </ul>

      <h2>Land-use classes</h2>
      <p>
        The model knows the 17 classes of the IGBP list. Most maps use other numbers. The map tool
        has ready translations for CORINE Land Cover (Europe), NLCD (USA) and ESA WorldCover, which
        the last three columns show.
      </p>
      <Table
        caption="Land-use numbers that the model knows"
        head={['Number', 'Land use', 'CORINE', 'NLCD', 'WorldCover']}
        rows={[
          ['1', 'Evergreen needleleaf forest', '312', '42', ''],
          ['2', 'Evergreen broadleaf forest', '', '', '95'],
          ['3', 'Deciduous needleleaf forest', '', '', ''],
          ['4', 'Deciduous broadleaf forest', '311', '41', '10'],
          ['5', 'Mixed forest', '313', '43', ''],
          ['6', 'Closed shrublands', '323', '', ''],
          ['7', 'Open shrublands', '322', '52', '20'],
          ['8', 'Woody savannah', '244, 324', '', ''],
          ['9', 'Savannahs', '', '', ''],
          ['10', 'Grasslands', '141, 142, 231, 321', '21, 71, 81', '30'],
          ['11', 'Permanent wetlands', '411, 412, 421, 422', '90, 95', '90'],
          ['12', 'Croplands', '211 to 213, 221 to 223, 241', '82', '40'],
          ['13', 'Urban and built-up', '111, 112, 121 to 124, 133', '22, 23, 24', '50'],
          ['14', 'Cropland and natural vegetation mosaic', '242, 243', '', ''],
          ['15', 'Snow and ice', '335', '12', '70'],
          ['16', 'Barren or sparsely vegetated', '131, 132, 331 to 334, 423', '31', '60, 100'],
          ['17', 'Water bodies', '511, 512, 521 to 523', '11', '80'],
        ]}
      />
      <p>
        WorldCover does not tell which kind of forest a cell has. Its tree cover becomes deciduous
        broadleaf forest. If your basin has other forest, change this in your own table, see below.
      </p>

      <h2>Soil classes</h2>
      <p>
        The soil map holds the texture of the soil, in the 12 classes of the USDA. Use the texture
        over the top 100 cm where your source gives several depths, because that is where most roots
        take their water.
      </p>
      <Table
        caption="Soil numbers that the model knows"
        head={['Number', 'Texture', 'Water passes through (mm/h)']}
        rows={[
          ['1', 'Sand', '208.8'],
          ['2', 'Loamy sand', '61.2'],
          ['3', 'Sandy loam', '25.9'],
          ['4', 'Silt loam', '13.3'],
          ['5', 'Silt', '6.8'],
          ['6', 'Loam', '5.6'],
          ['7', 'Sandy clay loam', '4.3'],
          ['8', 'Silty clay loam', '2.3'],
          ['9', 'Clay loam', '1.5'],
          ['10', 'Sandy clay', '1.2'],
          ['11', 'Silty clay', '0.9'],
          ['12', 'Clay', '0.6'],
        ]}
      />
      <p>
        Other lists use the same names with other numbers, so compare the names, not the numbers.
        When your source gives percentages of sand, silt and clay, turn them into a texture class
        first.
      </p>

      <h2>Translate the numbers of your maps</h2>
      <p>
        Name a translation table in <code>maps.toml</code>, the file that you write on the page{' '}
        <Page to="prepare">Prepare your basin</Page>. The map tool then translates the map while it
        prepares the basin. Your own file does not change. Leave out the line of a map that already
        has the numbers of the model.
      </p>
      <p>
        This needs a map tool of 24 December 2026 or later. An older one skips the translation
        without a message, so <Page to="install">update it</Page> first.
      </p>
      <Code name="In maps.toml">{`[translate]
landuse = "corine-raster"        # a ready table
soil = "tables/my-soil.csv"      # your own table`}</Code>
      <Table
        caption="Ready tables for land use"
        head={['Name', 'For']}
        rows={[
          [<code>corine</code>, 'CORINE maps that hold the class codes 111 to 523'],
          [
            <code>corine-raster</code>,
            'CORINE raster files that hold the numbers 1 to 44 instead of the codes. 48 means no data.',
          ],
          [<code>nlcd</code>, 'NLCD of the USA, without the classes that exist only in Alaska'],
          [<code>worldcover</code>, 'ESA WorldCover'],
        ]}
      />
      <Note title="Look at the numbers of a CORINE map before you choose.">
        When the highest number is 44 or 48, take corine-raster. Its numbers 1 to 17 look like
        numbers of the model, but mean something else: 1 is a city in CORINE and a forest in the
        model. If you forget the translation, the map tool cannot always see it.
      </Note>
      <h3>Your own table</h3>
      <p>
        There is no ready table for soil maps, because each source has its own list. Write a CSV
        file with one line for each number of your map. The name is only for people. Leave{' '}
        <code>to</code> empty for a number that means “no data”.
      </p>
      <Code name="tables/my-soil.csv">{`from,to,name
101,3,Sandy loam
102,6,Loam
103,12,Clay
255,,No data`}</Code>
      <p>
        To change a ready table, copy all tables with <code>rffm-maps tables tables</code>, edit the
        copy, and name it with its path, such as <code>tables/worldcover.csv</code>.
      </p>
      <p>
        A number that is not known does not stay hidden. <code>rffm-maps status</code> lists such
        numbers with their cells, and <code>rffm-maps prepare</code> stops when they are inside the
        basin.
      </p>

      <h2>Stations</h2>
      <p>
        Make one point layer for the rainfall stations and one for evaporation or temperature. Save
        them as GeoPackage, Shapefile or GeoJSON,{' '}
        <strong>in the coordinate system of the elevation map</strong>. Each point needs two fields:
      </p>
      <Table
        caption="Fields of a station layer"
        head={['Field', 'Meaning', 'Example']}
        rows={[
          [<code>ID</code>, 'The name of the station, as in your series', '1001'],
          [
            <code>NR1</code>,
            'Its number in the model, from 1 without gaps. It becomes the column of the table.',
            '1',
          ],
        ]}
      />
      <p>
        Each cell uses the nearest station. Every station of the layer needs a series, so leave out
        stations without data.
      </p>

      <h2>Series</h2>
      <p>
        The simplest form is a CSV file with a date column and one column for each station. The
        heading of a column is the ID of its station. An empty place means that there is no value.
      </p>
      <Code name="precip.csv">{`date,1001,1002,1003
2010-01-01,0.5,0.5,0.6
2010-01-02,0,0,0
2010-01-03,12.4,,10.9`}</Code>
      <ul>
        <li>
          <strong>Units:</strong> rainfall and evaporation in mm for each interval, temperature in
          °C, flow in m³/s. Another unit can be converted with <code>scale</code>, see{' '}
          <Page to="files">Files and settings</Page>.
        </li>
        <li>
          <strong>Time step:</strong> hourly data can be added up to daily steps, but daily data
          cannot be split into hours.
        </li>
        <li>
          <strong>Dates</strong> as 2010-01-31, or with a time as 2010-01-31 13:00. Another form can
          be described with <code>time_format</code>.
        </li>
        <li>
          <strong>One time zone</strong> for all series, without summer time. When one series is in
          another zone, move it with <code>time_shift_hours</code>.
        </li>
        <li>
          <strong>Missing values</strong> may be empty. If your files use a number such as -9999,
          you name that number in the project file.
        </li>
      </ul>
      <p>
        Two other forms are read as well: one row for each value (station, time, value), and one
        file for each station.
      </p>

      <h2>Where to find open data</h2>
      <Table
        caption="Sources to start with. Read the licence of each one."
        head={['Data', 'Source', 'Detail']}
        rows={[
          ['Elevation', 'Copernicus DEM GLO-30, almost the whole world (surface model)', '30 m'],
          ['Elevation, USA', 'USGS 3DEP (terrain model)', '10 to 30 m'],
          ['Land use', 'ESA WorldCover, the whole world', '10 m'],
          ['Land use, Europe', 'CORINE Land Cover', '100 m'],
          ['Soil', 'SoilGrids, the whole world', '250 m'],
          ['Rain and temperature, Europe', 'E-OBS', 'about 11 km, daily'],
          ['Rain and temperature', 'ERA5-Land, the whole world', 'about 9 km, hourly'],
          ['Measured flow', 'Your water authority, or GRDC', 'by station'],
        ]}
      />
      <p>
        Weather data on a grid must first be turned into series, for example one “station” in the
        middle of each weather cell. RFFM has no tool for this yet.
      </p>
    </>
  )
}
