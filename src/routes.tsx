import { Navigate, type RouteObject } from 'react-router'
import { Layout } from './components/Layout'
import { Account } from './pages/Account'
import { Calibration } from './pages/Calibration'
import { Explorer } from './pages/Explorer'
import { GuideRoute } from './pages/guide'
import { Home } from './pages/Home'
import { NewCalibration } from './pages/NewCalibration'
import { NotFound } from './pages/NotFound'
import { People } from './pages/People'
import { Planned } from './pages/Planned'
import { RffmModel } from './pages/RffmModel'
import { RunPage } from './pages/RunPage'
import { Runs } from './pages/Runs'
import { RegisterPage, SignInPage } from './pages/SignIn'

export const routes: RouteObject[] = [
  {
    path: '/',
    element: <Layout />,
    children: [
      { index: true, element: <Home /> },
      { path: 'models/rffm', element: <RffmModel /> },
      // the model page used to be /models/wetspa: keep old links working
      { path: 'models/wetspa', element: <Navigate to="/models/rffm" replace /> },
      { path: 'calibration', element: <Calibration /> },
      { path: 'explorer', element: <Explorer /> },
      { path: 'guide', element: <GuideRoute /> },
      { path: 'guide/:page', element: <GuideRoute /> },
      {
        path: 'map',
        element: (
          <Planned title="Map">
            River networks, gauges, model domains and flood layers on an interactive map.
          </Planned>
        ),
      },
      {
        path: 'scenarios',
        element: (
          <Planned title="Scenarios">
            Set up model inputs, boundary conditions and options for a run, checked as you type.
          </Planned>
        ),
      },
      { path: 'runs', element: <Runs /> },
      { path: 'runs/new-calibration', element: <NewCalibration /> },
      { path: 'runs/:id', element: <RunPage /> },
      { path: 'sign-in', element: <SignInPage /> },
      { path: 'register', element: <RegisterPage /> },
      { path: 'account', element: <Account /> },
      { path: 'people', element: <People /> },
      { path: '*', element: <NotFound /> },
    ],
  },
]
