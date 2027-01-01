import { Link } from 'react-router'
import { FirstSteps } from '../components/FirstSteps'
import { HeroHydrograph } from '../components/HeroHydrograph'
import { MyUpdates } from '../components/UpdateNotice'
import { isModeler } from '../data/api'
import { SITE_PAGES } from '../data/pages'
import { useSession } from '../data/session'

type Status = 'ready' | 'first' | 'planned'

const STAGES: { n: number; title: string; text: string; status: Status }[] = [
  {
    n: 1,
    title: 'Model selection',
    text: 'Pick a model for the study. The RFFM model, in development and built on WetSpa, will run fully distributed or semi-distributed.',
    status: 'ready',
  },
  {
    n: 2,
    title: 'Data preparation',
    text: 'Climate series and terrain, soil and land-use rasters, checked and turned into model inputs.',
    status: 'first',
  },
  {
    n: 3,
    title: 'Model setup',
    text: 'Parameters, time step, routing and calibration ranges for a catchment.',
    status: 'first',
  },
  {
    n: 4,
    title: 'Execution',
    text: 'Model runs and calibrations, started here, carried out on your own computer and followed while they run.',
    status: 'first',
  },
  {
    n: 5,
    title: 'Evaluation',
    text: 'Goodness of fit against observed discharge, at the outlet and at inner gauges.',
    status: 'first',
  },
  {
    n: 6,
    title: 'Visualization',
    text: 'Hydrographs, water balances and maps of the results.',
    status: 'first',
  },
  {
    n: 7,
    title: 'Reporting',
    text: 'Figures and tables ready for reports and papers.',
    status: 'planned',
  },
  {
    n: 8,
    title: 'Sharing',
    text: 'Results and news published on this site.',
    status: 'first',
  },
]

const STATUS_LABEL: Record<Status, string> = {
  ready: 'Available',
  first: 'First version',
  planned: 'Planned',
}

export function Home() {
  const { user } = useSession()
  const access = user !== null && isModeler(user)
  return (
    <>
      <section className="hero">
        <div className="page">
          <p className="eyebrow">River Flow &amp; Flood Modelling</p>
          <h1>From rain to river flow, one platform for the whole study</h1>
          <p className="lead">
            RFFM brings catchment data, hydrological models, evaluation and results together, so a
            flood or water-balance study can go from raw inputs to shared findings in one place.
          </p>
          <div className="actions">
            <Link to="/explorer" className="button primary">
              Explore sample results
            </Link>
            <Link to="/models/rffm" className="button">
              About the RFFM model
            </Link>
            <Link to="/guide" className="button">
              Read the user guide
            </Link>
          </div>
        </div>
        <HeroHydrograph />
      </section>

      <div className="page">
        <FirstSteps />
        {access && <MyUpdates />}
        <section aria-labelledby="site-pages">
          <h2 id="site-pages">What you find on this website</h2>
          <ul className="site-pages">
            {SITE_PAGES.map((page) => (
              <li key={page.to}>
                <Link to={page.to}>{page.label}</Link>
                {!page.open && !access && <span className="badge">Needs access</span>}
                <p>{page.about}</p>
              </li>
            ))}
          </ul>
        </section>
      </div>

      <section className="page">
        <h2>How a study moves through the platform</h2>
        <p className="muted">
          The platform is built stage by stage, modelling first. This site is its public face and
          grows with it.
        </p>
        <ol className="stages">
          {STAGES.map((s) => (
            <li key={s.n} className={`stage ${s.status}`}>
              <span className="stage-n" aria-hidden="true">
                {s.n}
              </span>
              <div>
                <h3>
                  {s.title} <span className={`badge ${s.status}`}>{STATUS_LABEL[s.status]}</span>
                </h3>
                <p>{s.text}</p>
              </div>
            </li>
          ))}
        </ol>
      </section>
    </>
  )
}
