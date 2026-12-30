import { useCallback, useEffect, useRef, useState } from 'react'
import { api, isActive, type ModelRun } from './api'
import {
  readMapStep,
  type MapPreview,
  type MapStep,
  type MapStepResult,
  type StepTable,
} from './mapSteps'
import { usePolling } from './usePolling'

const anyActive = (jobs: ModelRun[]) => jobs.some(isActive)

/** One map project: its last known state, and the maps of the steps that were done here. */
export function useMapProject(path: string) {
  const load = useCallback(() => api.mapSteps(path), [path])
  const { data: jobs, error, reload } = usePolling(load, anyActive)
  const [results, setResults] = useState<Record<string, MapStepResult>>({})
  const [problem, setProblem] = useState('')
  const asked = useRef(new Set<string>())

  /** Loads the results of a step that was done, once. */
  const read = useCallback((job: ModelRun | undefined) => {
    if (!job || asked.current.has(job.id)) return
    asked.current.add(job.id)
    api.runResults(job.id).then(
      (file) => {
        try {
          const result = readMapStep(file)
          setResults((before) => ({ ...before, [job.id]: result }))
          setProblem('')
        } catch (reason) {
          setProblem(reason instanceof Error ? reason.message : String(reason))
        }
      },
      (reason: unknown) => {
        asked.current.delete(job.id) // it is tried again when the page asks for it again
        setProblem(reason instanceof Error ? reason.message : String(reason))
      },
    )
  }, [])

  const done = jobs?.filter((job) => job.status === 'succeeded')
  const last = done?.[0]
  useEffect(() => read(last), [last, read])
  // Until the newest result is read, the one before it is shown.
  const shown = done?.find((job) => results[job.id])
  const project = shown && results[shown.id]?.project

  /** The job that made the maps of this step, when it was started here. */
  const makerOf = (step: string) => done?.find((job) => job.step === step)

  /** Only maps of the last time that the step was done, also when that was in the terminal. */
  const previewsOf = (step: MapStep | undefined): MapPreview[] => {
    if (!step?.done) return []
    const found = new Map<string, MapPreview>()
    for (const job of done ?? []) {
      const result = results[job.id]
      const then = result?.project.steps.find((each) => each.name === step.name)?.done
      if (then?.at !== step.done.at) continue
      for (const map of result?.previews ?? []) {
        // A later step can cut a map, and then shows it again under its own name.
        if (map.name in step.done.maps && (job.step === step.name || job.step === 'look')) {
          if (!found.has(map.name)) found.set(map.name, map)
        }
      }
    }
    return Object.keys(step.done.maps).flatMap((name) => found.get(name) ?? [])
  }

  /** The tables of the last time that the step was done. */
  const tablesOf = (step: MapStep): StepTable[] => {
    const all = (done ?? []).flatMap((job) => {
      const result = results[job.id]
      const then = result?.project.steps.find((each) => each.name === step.name)?.done
      return then && then.at === step.done?.at ? result.tables : []
    })
    return Object.keys(step.done?.tables ?? {}).flatMap(
      (name) => all.find((table) => table.name === name) ?? [],
    )
  }

  return {
    jobs,
    error,
    problem,
    reload,
    project,
    last,
    results,
    read,
    makerOf,
    previewsOf,
    tablesOf,
  }
}
