import { Navigate, type RouteObject } from 'react-router'
import { Layout } from './components/Layout'
import { Account } from './pages/Account'
import { AnalysisPage } from './pages/AnalysisPage'
import { Calibration } from './pages/Calibration'
import { ExperimentPage } from './pages/ExperimentPage'
import { ParameterSetsPage } from './pages/ParameterSetsPage'
import { Explorer } from './pages/Explorer'
import { GuideRoute } from './pages/guide'
import { Home } from './pages/Home'
import { MapPage } from './pages/MapPage'
import { NewCalibration } from './pages/NewCalibration'
import { NewExperimentPage } from './pages/NewExperiment'
import { NotFound } from './pages/NotFound'
import { People } from './pages/People'
import { PrepareData } from './pages/PrepareData'
import { ProjectPage } from './pages/ProjectPage'
import { RffmModel } from './pages/RffmModel'
import { RunPage } from './pages/RunPage'
import { SetUpComputer } from './pages/SetUpComputer'
import { Runs } from './pages/Runs'
import { NewScenario, ScenarioPage } from './pages/ScenarioPage'
import { Scenarios } from './pages/Scenarios'
import { RegisterPage, SignInPage } from './pages/SignIn'
import { StudyPage } from './pages/StudyPage'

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
      { path: 'map', element: <MapPage /> },
      { path: 'scenarios', element: <Scenarios /> },
      { path: 'scenarios/projects/:id', element: <ProjectPage /> },
      { path: 'scenarios/projects/:id/new', element: <NewScenario /> },
      { path: 'scenarios/:id', element: <ScenarioPage /> },
      { path: 'studies/:id', element: <StudyPage /> },
      { path: 'studies/:id/new-experiment', element: <NewExperimentPage /> },
      { path: 'experiments/:id', element: <ExperimentPage /> },
      { path: 'experiments/:id/sets/:jobId', element: <ParameterSetsPage /> },
      { path: 'analyses/:id', element: <AnalysisPage /> },
      { path: 'prepare', element: <PrepareData /> },
      { path: 'runs', element: <Runs /> },
      { path: 'runs/new-calibration', element: <NewCalibration /> },
      { path: 'runs/:id', element: <RunPage /> },
      { path: 'sign-in', element: <SignInPage /> },
      { path: 'register', element: <RegisterPage /> },
      { path: 'account', element: <Account /> },
      { path: 'account/computer', element: <SetUpComputer /> },
      { path: 'people', element: <People /> },
      { path: '*', element: <NotFound /> },
    ],
  },
]
