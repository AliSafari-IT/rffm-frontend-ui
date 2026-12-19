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

The app itself is scaffolded by the first Phase 1 issue. CI already runs lint, type-check, tests
and build as soon as `package.json` exists:

```bash
npm ci
npm run lint && npm test && npm run build
```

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
