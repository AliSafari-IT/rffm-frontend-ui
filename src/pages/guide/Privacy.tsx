import { Page, Table } from './parts'

export function Privacy() {
  return (
    <>
      <h1>Privacy and roles</h1>
      <p className="lead">
        Your maps, station tables and settings files stay on your computer. The website gets the
        list of your basins, the results of the runs that you start here with the measured flow
        beside the simulated flow, and small pictures of the maps that you make here. You can keep
        the measured flow of all basins, or of single ones, on your computer.
      </p>

      <h2>What is sent</h2>
      <Table
        caption="What your computer sends to this website"
        head={['Data', 'Sent?']}
        rows={[
          [
            'Maps in full, station places, and the series of rainfall, evaporation and temperature stations',
            'Never',
          ],
          [
            'Small copies of maps',
            'Only when you use the page “Prepare data”: each map of a step that you run there, thinned to at most 480 cells a side. A map that is smaller than that is sent with all its cells',
          ],
          [
            'List of the map projects in the workspace',
            <>
              Yes, when the map tool is installed beside the runner: titles, folders, names of data
              files, and how many steps are done. Not when you set <code>share_basin_list</code> to
              false
            </>,
          ],
          [
            'List of the basins in the workspace',
            <>
              Yes: titles, paths of the settings files inside the workspace, endings of second
              tables, and why a file cannot be used. Not when you set <code>share_basin_list</code>{' '}
              to false
            </>,
          ],
          [
            'Results of a run',
            'Yes: simulated flow and the mean rainfall of the basin for every step, totals of the water balance, parameter values and scores. With gauges inside the basin also their names, sub-basin numbers, simulated flow and scores',
          ],
          [
            'Result of the input check',
            'Yes: names of the tables, dates, number of stations, size of the basin, and the findings',
          ],
          [
            'The last lines of the log',
            'Yes, at most 50, without the names of folders outside the workspace',
          ],
          ['Progress of a calibration', 'Yes: scores of the runs, best values and sensitivity'],
          [
            'Measured flow for every step',
            <>
              Yes, with the results of a run or a calibration, at the outlet and at the gauges
              inside the basin, so that the charts can compare it with the simulated flow. Not for
              the basins in <code>private_basins</code>, and not at all when you set{' '}
              <code>include_observed</code> to false. A runner older than version 0.2.0 sends it
              only when <code>include_observed</code> is true
            </>,
          ],
          [
            'Monthly rainfall, evaporation and flow',
            <>
              Only when you set <code>share_monthly_values</code> to true, and never for the basins
              in <code>private_basins</code>
            </>,
          ],
        ]}
      />
      <p>
        If the rainfall of your basin is confidential too, run the model in the terminal and not
        from this website. Nothing is sent then.
      </p>
      <p>
        A results file that you open in the results explorer from your own disk is read in your
        browser and is not sent.
      </p>
      <p>
        The streets and place names on the map page come from{' '}
        <a href="https://openfreemap.org/privacy/">OpenFreeMap</a>. When you open that page, your
        browser asks their server for the part of the map that you look at, so it learns your
        internet address. No other page does this.
      </p>

      <h2>What you save on the website yourself</h2>
      <p>
        Projects and <Page to="scenarios">scenarios</Page> are kept here, with the paths of your
        files and the values that you type. A boundary file is only sent when you upload it. The
        runner then puts a copy in the folder <code>rffm-uploads</code> of your workspace. You can
        delete an uploaded file when no scenario and no experiment names it. Measured flow that you
        add to an experiment is such an uploaded file.
      </p>

      <h2>Who can see your runs</h2>
      <Table
        caption="Roles"
        head={['Role', 'Can do']}
        rows={[
          ['Without an account', 'Read the pages and use the results explorer'],
          ['User', 'The same, has an account, and can ask an admin for access'],
          [
            'Modeler',
            'Link computers, start runs, see and cancel their own runs, and keep their own projects',
          ],
          [
            'Admin',
            'The same, see and cancel the runs of everybody, open their projects, and see the e-mail address of everybody who registered. An admin approves, rejects, suspends or takes away access',
          ],
        ]}
      />
      <p>
        A modeler is somebody whose access was approved. Other modelers do not see your runs and
        projects. A run cannot be deleted on the website yet.
      </p>
      <p>
        When you ask for access, this website keeps your message, the decision, who took it and
        when. Only admins see them. If you ask for an e-mail about the answer, it goes to the
        address of your account. The website also counts the runs that you start and the size of
        their results, for the limits.
      </p>

      <h2>What the website can do on your computer</h2>
      <p>
        It can ask the runner for four things: prepare maps, check the input data, run a model, and
        calibrate one. The runner opens only settings files inside your workspace folder, and it
        makes contact itself, so your computer does not have to be open to the internet. The token
        of a computer works until you unlink it on the account page. See{' '}
        <Page to="connect">Connect your computer</Page>.
      </p>
    </>
  )
}
