import { Link } from 'react-router'
import { GUIDE_PAGES } from '../../data/guide'
import { Note, Page, Table } from './parts'

export function Overview() {
  return (
    <>
      <h1>RFFM user guide and manual</h1>
      <p className="lead">
        RFFM calculates river flow from rainfall, for any river basin that you have data of. This
        guide takes you from your own files to a calibrated model.
      </p>
      <Note title="RFFM is in development.">
        The model that runs today is the prototype based on WetSpa. This guide describes what works
        now. What is still missing is on the page <Page to="limits">What RFFM cannot do yet</Page>.
      </Note>

      <h2>How the parts work together</h2>
      <p>
        The model and your data are on <strong>your own computer</strong>. This website is where you
        choose, start and follow the work. A small program on your computer, the{' '}
        <strong>runner</strong>, connects the two.
      </p>
      <ol className="guide-flow">
        <li>
          <strong>Your files</strong>
          <span>Maps, rainfall, evaporation, measured flow</span>
        </li>
        <li>
          <strong>Map tool</strong>
          <span>
            <code>rffm-maps</code> makes a basin folder
          </span>
        </li>
        <li>
          <strong>Model</strong>
          <span>
            <code>rffm-wetspa</code> calculates the flow
          </span>
        </li>
        <li>
          <strong>Runner</strong>
          <span>
            <code>rffm-runner</code> takes your runs from the website
          </span>
        </li>
        <li>
          <strong>This website</strong>
          <span>You choose, start, follow and compare</span>
        </li>
      </ol>
      <p>
        You can also use the model without the website and the runner. Every step has a command, and
        the page <Page to="commands">Commands</Page> lists them all.
      </p>

      <h2>The work in eight steps</h2>
      <Table
        caption="From your own files to a calibrated model"
        head={['Step', 'Where', 'What you have afterwards']}
        rows={[
          [
            <Page to="install">1. Install</Page>,
            'Your computer',
            'The model runs on a small practice basin',
          ],
          [<Page to="connect">2. Connect</Page>, 'Both', 'The website can reach your computer'],
          [
            <Page to="your-data">3. Collect data</Page>,
            'Your computer',
            'Three maps, station points and measured series',
          ],
          [
            <Page to="prepare">4. Prepare</Page>,
            'Your computer',
            'One folder with everything the model reads',
          ],
          [
            <Page to="first-run">5. Check the input</Page>,
            'Website or computer',
            'A list of problems to repair, or none',
          ],
          [
            <Page to="first-run">6. Run once</Page>,
            'Website or computer',
            'A first hydrograph and its scores',
          ],
          [
            <Page to="calibrate">7. Calibrate</Page>,
            'Website or computer',
            'Parameter values that fit your measured flow',
          ],
          [
            <Page to="results">8. Judge and use</Page>,
            'Website',
            'A model that was tested on other years',
          ],
        ]}
      />

      <h2>The example in this guide</h2>
      <p>
        All pictures and numbers are from <strong>mybasin</strong>, an invented basin of 4 km² with
        eight years of invented daily weather. Its “measured” flow was made with the model itself,
        with some errors added. That is why its scores are so high. Expect lower scores for a real
        river.
      </p>
      <p>
        To look around first, open the <Link to="/explorer">results explorer</Link>. It needs no
        account.
      </p>

      {(['User guide', 'Reference'] as const).map((part) => (
        <section key={part}>
          <h2>{part === 'User guide' ? 'User guide, step by step' : 'Reference, to look up'}</h2>
          <ul className="guide-pages">
            {GUIDE_PAGES.filter((page) => page.part === part).map((page) => (
              <li key={page.slug}>
                <Page to={page.slug}>{page.title}</Page>
                <span>{page.about}</span>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </>
  )
}
