import { Code, Page, Table } from './parts'

export function Commands() {
  return (
    <>
      <h1>Commands</h1>
      <p className="lead">
        Everything that this website starts can also be done in a terminal, and some more. Add{' '}
        <code>--help</code> to any command to see all its options.
      </p>

      <h2>rffm-maps: from your data to a basin</h2>
      <Table
        caption="PROJECT is the folder with maps.toml"
        head={['Command', 'What it does']}
        rows={[
          [<code>rffm-maps status PROJECT</code>, 'Tells if everything is there and fits together'],
          [
            <code>rffm-maps elevation FILES --crs … --cell … -o FILE</code>,
            <>
              Makes the elevation map from downloaded files, see{' '}
              <Page to="your-data">Collect your data</Page>
            </>,
          ],
          [
            <code>rffm-maps check-grids PROJECT</code>,
            'Compares size, place and holes of the input maps',
          ],
          [<code>rffm-maps prepare PROJECT</code>, 'Makes all maps of the model'],
          [<code>rffm-maps forcing PROJECT</code>, 'Makes the tables, with a quality report'],
          [
            <code>rffm-maps package PROJECT -o FOLDER</code>,
            'Makes the basin folder that the model runs. --force replaces an old one and keeps its calibrations.',
          ],
          [
            <code>rffm-maps verify-package FOLDER</code>,
            'Checks if files in a basin folder were changed',
          ],
          [
            <code>rffm-maps tables FOLDER</code>,
            'Copies the soil and land-use tables and the translation tables, so that you can change them',
          ],
          [<code>rffm-maps synthetic FOLDER</code>, 'Makes an invented project to practise with'],
          [
            <code>rffm-maps dmip2 …</code>,
            'Downloads and prepares the public test basins in Oklahoma, USA',
          ],
        ]}
      />

      <h2>rffm-wetspa: the model</h2>
      <Table
        caption="CONFIG is a settings file such as wetspa.json"
        head={['Command', 'What it does']}
        rows={[
          [<code>rffm-wetspa inspect CONFIG</code>, 'Checks the input data. Runs nothing.'],
          [<code>rffm-wetspa run CONFIG</code>, 'Runs the model once and prints the scores'],
          [
            <code>rffm-wetspa evaluate FILE</code>,
            'Prints the scores of a discharge.csv or gauges.csv',
          ],
          [
            <code>rffm-wetspa bundle CONFIG -o FILE</code>,
            'Packs a run in one file for the results explorer',
          ],
          [
            <code>rffm-wetspa calibrate-basin CONFIG -o FOLDER</code>,
            'The full calibration, as this website starts it, with a report',
          ],
          [
            <code>rffm-wetspa bundle-calibration FOLDER -o FILE</code>,
            'Packs a calibration in one file',
          ],
          [
            <code>rffm-wetspa calibrate CONFIG</code>,
            'Only the search, with more choices. See below.',
          ],
          [<code>rffm-wetspa sensitivity CONFIG</code>, 'Only the sensitivity analysis'],
          [<code>rffm-wetspa pestpp CONFIG</code>, 'Calibration with PEST++'],
          [<code>rffm-wetspa parameters</code>, 'Shows all parameters with their ranges'],
          [
            <code>rffm-wetspa reference BASIN</code>,
            'Keeps a run to compare with later, for example after an update',
          ],
          [<code>rffm-wetspa compare-reference NEW OLD</code>, 'Compares two of them'],
          [<code>rffm-wetspa import-legacy PROJECT</code>, 'Reads a project of the old WetSpa'],
          [
            <code>rffm-wetspa list-basins FOLDER</code>,
            'Shows the settings files in a folder, as the website lists them',
          ],
          [<code>rffm-wetspa synthetic FOLDER</code>, 'Makes a small practice basin'],
        ]}
      />

      <h2>rffm-runner: the connection with this website</h2>
      <Table
        caption="Options of the runner"
        head={['Command', 'What it does']}
        rows={[
          [<code>rffm-runner</code>, 'Waits for runs until you stop it'],
          [<code>rffm-runner --once</code>, 'Does one waiting run and stops'],
          [<code>rffm-runner --settings FILE</code>, 'Uses another settings file'],
        ]}
      />

      <h2>A full calibration in the terminal</h2>
      <Code>{`rffm-wetspa calibrate-basin ~/rffm-workspace/mybasin/wetspa.json \\
  -o ~/rffm-workspace/mybasin/calibrations/first-try \\
  --calibration 2011-01-01..2014-12-31 --validation 2015-01-01..2017-12-31 \\
  --objective am --method dds --budget 300 --workers 4`}</Code>
      <Table
        caption="Options that you will use most"
        head={['Option', 'Meaning', 'When you leave it out']}
        rows={[
          [<code>--objective</code>, 'sse, nse, log_nse, kge, am, boxcox or boxcox_arima', 'nse'],
          [<code>--method</code>, 'dds, sce, de, gml or lhs', 'dds'],
          [
            <code>--budget</code>,
            'Model runs of the search. 0 does only the sensitivity analysis.',
            '300',
          ],
          [<code>--params</code>, 'Names with commas: k_run,p_max,kg', 'The six'],
          [<code>--range</code>, 'Another range: kg=0.001:0.1. You can repeat it.', 'As the table'],
          [<code>--trajectories</code>, 'Size of the sensitivity analysis', '10'],
          [
            <code>--distributed-budget</code>,
            'After the first search, also search with every grid cell, for this many runs. This can take very long.',
            '0',
          ],
          [<code>--semi-only</code>, 'Leave out the runs with every grid cell', 'They are done'],
          [<code>--workers</code>, 'Runs at the same time', '1'],
        ]}
      />

      <h2>More than the website can do today</h2>
      <h3>Compare search methods</h3>
      <Code>{`rffm-wetspa calibrate mybasin/wetspa.json --model semi \\
  --method dds --method sce --method lhs --budget 300 --workers 4 \\
  --calibration 2011-01-01..2014-12-31 --validation 2015-01-01..2017-12-31 \\
  -o comparison.json`}</Code>
      <h3>Calibrate at a gauge inside the basin</h3>
      <Code>{`rffm-wetspa calibrate mybasin/wetspa.json --model semi --target upper \\
  --calibration 2011-01-01..2014-12-31 -o upper.json`}</Code>
      <h3>First the fast model, then every grid cell</h3>
      <p>
        The second search uses narrower ranges around the first result. The option{' '}
        <code>--save-config</code> writes a settings file with the best values.
      </p>
      <Code>{`rffm-wetspa calibrate mybasin/wetspa.json --two-stage --budget 200 --workers 4 \\
  --calibration 2011-01-01..2014-12-31 -o two-stage.json --save-config best.json`}</Code>
      <h3>Uncertainty with PEST++</h3>
      <p>
        <code>--mode glm</code> searches from several starting points. <code>--mode ies</code> gives
        a group of parameter sets that all fit your data, which shows how uncertain the values are.
        Both need an extra package and the PEST++ programs. See the{' '}
        <a href="https://github.com/AliSafari-IT/rffm-wetspa/blob/master/docs/calibration.md">
          calibration document of the model
        </a>
        .
      </p>
      <p>
        What the objectives and methods mean is on the page{' '}
        <Page to="scores">Scores, objectives and methods</Page>.
      </p>
    </>
  )
}
