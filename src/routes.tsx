import { Navigate, type RouteObject } from 'react-router'
import { Layout } from './components/Layout'
import { Calibration } from './pages/Calibration'
import { Explorer } from './pages/Explorer'
import { Home } from './pages/Home'
import { NotFound } from './pages/NotFound'
import { Planned } from './pages/Planned'
import { RffmModel } from './pages/RffmModel'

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
      {
        path: 'runs',
        element: (
          <Planned title="Runs">Submit runs, follow their progress and open their results.</Planned>
        ),
      },
      { path: '*', element: <NotFound /> },
    ],
  },
]
