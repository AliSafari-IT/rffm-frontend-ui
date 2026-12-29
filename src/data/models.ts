/** The models that a run can use, and how to start a run of one of them. */
import { useEffect, useState } from 'react'
import { api, folderOf, type Computer, type Model } from './api'
import { settingsFiles } from './basinList'

/** Every runner knows this one, also those from before a run could name its model. */
export const WETSPA = 'wetspa'

export const MODEL_TYPES: Record<Model['type'], string> = {
  hydrological: 'Rainfall to river flow',
  hydraulic: 'Flood model',
}

/** The list of the API. undefined: still asking. Empty: an older API, or no connection. */
export function useModels(): Model[] | undefined {
  const [models, setModels] = useState<Model[]>()
  useEffect(() => {
    let left = false
    api
      .models()
      .catch(() => [])
      .then((list) => {
        if (!left) setModels(list)
      })
    return () => {
      left = true
    }
  }, [])
  return models
}

const has = (computer: Computer, model: string) =>
  computer.features?.includes(`model_${model}`) ?? false

/** Whether a linked computer can run this model. */
export const canRun = (model: string, computers: Computer[] | undefined) =>
  model === WETSPA || (computers ?? []).some((computer) => has(computer, model))

/**
 * Starts a run. A computer whose runner is older only knows the older kind of run, which is always
 * WetSpa. When the file is on such a computer, that kind is used, so that the run does not go to
 * another computer or wait for an update.
 */
export function startModelRun(model: string, path: string, computers: Computer[] | undefined) {
  const all = computers ?? []
  const holders = all.filter((c) => c.basins?.settings.some((file) => file.path === path))
  const may = holders.length ? holders : all
  const older = !may.length || may.some((computer) => !has(computer, model))
  if (model === WETSPA && older) return api.startRun(path)
  const title = settingsFiles(computers)
    .find((file) => file.path === path)
    ?.title?.trim()
  return api.startModel({
    format: 'rffm-run',
    schema: 1,
    solver: model,
    title: (title || folderOf(path)).slice(0, 120),
    domain: { path },
  })
}
