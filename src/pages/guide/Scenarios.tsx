import { Link } from 'react-router'
import { Code, Note, Page, Table } from './parts'

export function Scenarios() {
  return (
    <>
      <h1>Save projects and scenarios</h1>
      <p className="lead">
        On <Link to="/scenarios">Scenarios</Link> you keep the runs of one study together: what goes
        in, what enters at the edge, the options, and every run that you made with it.
      </p>
      <Table
        caption="The words on that page"
        head={['Word', 'Meaning']}
        rows={[
          ['Project', 'One study. It holds scenarios and boundary files.'],
          [
            'Scenario',
            'One question, such as “a wetter soil” or “80 m³/s in the river”. It belongs to one model.',
          ],
          [
            'Revision',
            'The scenario as it was when you saved it. A saved revision never changes, so you can always see what a run had as input.',
          ],
          ['Boundary file', 'An uploaded table with river flow or water levels.'],
        ]}
      />
      <Note title="Not the same as a map project">
        <Page to="prepare">Prepare your basin</Page> makes the maps of a basin, in a folder on your
        computer. A project here only tells how you run the models. You can note its computer and
        folder under “About this project”.
      </Note>

      <h2>1. Make a project and a scenario</h2>
      <ol>
        <li>Give the project a name, and press “Create the project”.</li>
        <li>Press “New scenario”, and choose the model.</li>
        <li>
          For WetSpa, choose the settings file of the basin. Fill in only what must be different:
          the period, <Page to="parameters">parameter values</Page>, or another table with rainfall.
        </li>
        <li>
          For SFINCS, choose the <Page to="flood-map">flood model</Page> and the river flow.
        </li>
        <li>Press “Save the scenario”. This starts nothing yet.</li>
      </ol>

      <h2>2. Run it, change it, run it again</h2>
      <p>
        “Run revision 1” starts the run on your computer, and the list below it shows how far it is.
        When you change something and save, the scenario gets revision 2. Earlier revisions and
        their runs stay. Open an old one under “All revisions”. To try another direction, copy a
        revision to a new scenario.
      </p>
      <Note title="A path is not a copy">
        A revision keeps the paths of the files on your computer, and not what is in them. When you
        change a table there, a new run of the same revision can give another result. Only an
        uploaded file always stays the same.
      </Note>

      <h2>3. Give the river flow yourself</h2>
      <p>
        A run of SFINCS can take the flow of a WetSpa run, or flow that you give: one value for the
        whole run, or a table over time. Each river needs a place. That is a name from{' '}
        <code>rffm-flood.json</code>, or x and y in the coordinate system of the flood model. When
        you use the names, give the flow at all of them.
      </p>
      <p>
        A flood model with cells that take a water level (mask value 2) can also get water levels,
        such as a tide. This and uploaded files need the runner 0.5.0 or newer:{' '}
        <Page to="install">update the runner</Page>.
      </p>
      <p>A table is a CSV file with two columns. The project page has “Upload a file” for it.</p>
      <Code name="flow.csv">{`time,value
2021-07-14T00:00,12.5
2021-07-14T01:00,18
2021-07-14T02:00,41`}</Code>
      <Table
        caption="Rules for a table"
        head={['What', 'Rule']}
        rows={[
          [
            'Unit',
            'm³/s for river flow. Metres for a water level, from the vertical datum that you name',
          ],
          [
            'Times',
            'Each one after the one before, without a time zone, on the clock of your other data',
          ],
          ['Gaps', 'Not allowed. Fill them first. Between two rows the value changes evenly'],
          ['Period', 'From the start to the end of the run, or longer'],
          ['Size', 'At most 10 MB'],
        ]}
      />
      <p>
        You do not have to upload it. A table in the runner's folder works too, and then stays on
        your computer: choose “Another file on my computer”.
      </p>

      <h2>Archive and delete</h2>
      <p>
        A scenario that has runs cannot be deleted, so that you always know where a result came
        from. Archive it to take it out of the list, and take it back when you need it. A boundary
        file can only be deleted when no scenario names it.
      </p>
    </>
  )
}
