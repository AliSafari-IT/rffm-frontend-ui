import type { Computer, Model } from '../data/api'
import { canRun, MODEL_TYPES } from '../data/models'

/** The models to choose from. One that no linked computer can run is shown, but cannot be chosen. */
export function ModelChoice(props: {
  models: Model[]
  computers: Computer[] | undefined
  chosen: string
  onChoose: (id: string) => void
}) {
  const { models, computers, chosen, onChoose } = props
  return (
    <fieldset className="options">
      <legend>Which model?</legend>
      <div className="option-grid">
        {models.map(({ id, name, type, description }) => {
          const usable = canRun(id, computers)
          return (
            <label key={id} className={usable ? 'option' : 'option off'}>
              <input
                type="radio"
                name="model"
                checked={chosen === id}
                disabled={!usable}
                onChange={() => onChoose(id)}
              />
              <span>
                <strong>{name}</strong>
                <span className="muted">{MODEL_TYPES[type]}</span>
                <span>{description}</span>
                {!usable && (
                  <span className="error">
                    No linked computer can run it yet. Update the runner on your computer.
                  </span>
                )}
              </span>
            </label>
          )
        })}
      </div>
    </fieldset>
  )
}
