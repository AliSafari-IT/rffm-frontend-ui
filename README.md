# rffm-frontend-ui

Web-based visualization & user interface for the **River Flow & Flood Modelling (RFFM) Platform**.

## Role in the platform

The UI is where engineers and analysts set up scenarios and read the results:

- **Map interface** (MapLibre GL) showing river networks, gauges, model domains and inundation layers.
- **Scenario configuration**: forms for model inputs, boundary conditions and solver settings, validated client-side.
- **Job tracking**: submit runs and follow their progress.
- **Result viewing**: depth/extent maps, time sliders, hydrographs at gauges, and scenario comparison.

Planned stack: React + TypeScript (Vite), MUI, MapLibre GL, Vitest + Testing Library and Storybook.
It talks only to [rffm-backend-api](https://github.com/AliSafari-IT/rffm-backend-api).

## Getting started

Needs Node.js 22.22 or newer.

```bash
npm ci
npm run dev          # http://localhost:5173, API calls to /api go to RFFM_API_URL (default localhost:8000)
npm run lint && npm run typecheck && npm test -- --run && npm run build
```

| Path | |
|---|---|
| `src/pages/` | Home, the RFFM model page, and the results explorer |
| `src/pages/Scenarios.tsx`, `ProjectPage.tsx`, `ScenarioPage.tsx` | Saved projects, their boundary files, and scenarios with their revisions and runs. `src/data/scenarios.ts` turns the form into a run config and back |
| `src/pages/StudyPage.tsx`, `NewExperiment.tsx`, `ExperimentPage.tsx`, `AnalysisPage.tsx`, `src/components/study/` | Studies: a research question, controlled experiments with the land cover, and the comparison of their floods. Calculated results and what people state are kept in parts of their own |
| `src/pages/MapPage.tsx`, `src/components/FloodMap.tsx`, `src/data/floodMap.ts` | The flood map (MapLibre GL). The background comes from [OpenFreeMap](https://openfreemap.org) |
| `public/data/sample-flood-map.*` | Sample flood, made by `scripts/make_sample_flood_map.py` from a run of the Illinois River pilot in [rffm-simulation-engine](https://github.com/AliSafari-IT/rffm-simulation-engine). The grey picture holds the depths: value × `step_m`, 0 is dry |
| `src/pages/Runs.tsx`, `RunPage.tsx` | Start a model run, follow it, and open its results. The model runs on the modeler's computer, by the runner from [rffm-simulation-engine](https://github.com/AliSafari-IT/rffm-simulation-engine) |
| `src/pages/NewCalibration.tsx`, `src/components/setup/` | Set up a calibration step by step, and start it from the review |
| `src/components/Calibration*.tsx`, `src/data/calibration.ts` | What can be chosen for a calibration, its progress and its result |
| `src/pages/guide/`, `src/data/guide.ts` | The user guide and manual at `/guide`. When a screen, a command or a setting changes, change its page here too. The pictures are in `public/guide-pictures/`, and show an invented basin |
| `src/components/` | Layout and the hydrograph chart |
| `public/data/sample-runs.json` | Sample WetSpa results on a synthetic catchment, made by `scripts/make_sample_data.py` from [rffm-wetspa](https://github.com/AliSafari-IT/rffm-wetspa) |
| `src/data/api.ts`, `src/data/api.generated.ts`, `api/`, `tools/api-client/` | The requests to the API: see [The API client](#the-api-client) |
| `src/data/resultsFile.ts` | Reads a results file (`rffm-wetspa bundle`) opened in the results explorer; nothing is uploaded |
| `src/pages/SignIn.tsx`, `Account.tsx`, `People.tsx` | Sign-in with [`@asafarim/app-auth`](vendor/README.md), linked computers, and the role `modeler`. Only these pages need the API |
| `deploy/` | Server setup and deployment to **rffm.cloud** |

To try the sign-in pages, start [rffm-backend-api](https://github.com/AliSafari-IT/rffm-backend-api) with
`docker compose up`. The sign-in codes are in its log: `docker compose logs auth`.

The backend URL comes from `VITE_API_BASE_URL` (see `.env.example`).

## The API client

`src/data/api.ts` is the only file that calls the API. Its paths, parameters, request bodies and answers are checked
against `src/data/api.generated.ts`, which is made from the OpenAPI description of rffm-backend-api. After a change of
the API:

```bash
npm run api:install                          # once: the generator, with its own TypeScript 5
npm run api:sync -- ../rffm-backend-api      # copies the description of its last commit, and generates
npm run typecheck                            # shows what no longer fits
```

`api/source.json` names the commit of the API that the description comes from. CI runs `npm run api:check`, which fails
when the copy was changed here or the generated file is old. It cannot see that the API has moved on, because
rffm-backend-api is private and this repository has no key for it.

- The paths in the description start with `/api`, and so does `VITE_API_BASE_URL`. The client takes it off once.
- Requests use the session cookie of this website (`credentials: 'same-origin'`), and never a token.
- An `ApiError` has the text for people, the HTTP status, and the `code` of the API, such as `job_not_found`. The older
  error answers of the API before 0.2.0 are read too, so the website and the API can be updated one after the other.
- The routes of the sign-in service, `/api/auth/*`, are not in the description.

## Deployment

The site is deployed to <https://rffm.cloud> by the *Deploy* workflow when a version tag
(`v*`) is pushed from `main`, or by hand from the Actions tab. Server setup, secrets and
rollback are in the maintainers' private deployment runbook.

## Platform components

| Repository | Role |
|---|---|
| [rffm-data-pipeline](https://github.com/AliSafari-IT/rffm-data-pipeline) | Data ingestion, validation & preprocessing |
| [rffm-simulation-engine](https://github.com/AliSafari-IT/rffm-simulation-engine) | Hydraulic model execution & orchestration |
| [rffm-backend-api](https://github.com/AliSafari-IT/rffm-backend-api) | Scenario management, job queuing & result storage |
| [rffm-frontend-ui](https://github.com/AliSafari-IT/rffm-frontend-ui) | Web-based visualization & user interface |

Planning happens on the [RFFM Platform Roadmap](https://github.com/users/AliSafari-IT/projects/13) board.
Work is grouped into four milestones: Phase 1 (Prototype & Pilot), Phase 2 (Productionize Core Platform),
Phase 3 (Expand & Enhance) and Phase 4 (Operationalize & Scale).

## Contributing

- Branch from `main`, open a pull request, and reference the issue with `Closes #<n>` so the roadmap board moves it automatically.
- Open PRs as **draft** while work is in progress (board: *In Progress*); mark them *Ready for review* when done (board: *In Review*). Merging moves the issue to *Done*.
- Label issues with one `priority:`, one `type:` and one `component:` label, and a Phase milestone.
