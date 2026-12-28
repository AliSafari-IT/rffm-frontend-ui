import { isMapFile, shownValue, type StepOption } from '../../data/mapSteps'

/** A place for a map offers no tables. */
const filesFor = ({ key }: StepOption, files: string[]) =>
  /^inputs\.(elevation|landuse|soil)$/.test(key) ? files.filter(isMapFile) : files

const CHOICE_NAMES: Record<string, string> = {
  corine: 'CORINE, codes 111 to 523',
  'corine-raster': 'CORINE, numbers 1 to 44 of the raster',
  nlcd: 'NLCD',
  worldcover: 'ESA WorldCover',
  long: 'A row for each station and time (long)',
  wide: 'A column for each station (wide)',
  files: 'A file for each station (files)',
  wetspa: 'A table of WetSpa',
  T2: '2 years',
  T10: '10 years',
  T100: '100 years',
}

/** The input for each option of a step. `typed` holds only what was changed. */
export function OptionFields(props: {
  options: StepOption[]
  files: string[]
  typed: Record<string, string>
  onType: (key: string, text: string) => void
}) {
  return (
    <div className="fields map-options">
      {props.options.map((option) => {
        const text = props.typed[option.key] ?? shownValue(option.value)
        return (
          <label key={option.key}>
            {option.label}
            {option.unit && ` (${option.unit})`}
            {option.required && ' *'}
            <Field {...props} option={option} text={text} />
            {option.help && <small>{option.help}</small>}
          </label>
        )
      })}
    </div>
  )
}

function Field(props: {
  option: StepOption
  text: string
  files: string[]
  onType: (key: string, text: string) => void
}) {
  const { option, text, files, onType } = props
  const shared = {
    className: 'app-auth-input',
    value: text,
    required: option.required,
    onChange: (event: { target: { value: string } }) => onType(option.key, event.target.value),
  }
  if (option.type === 'choice' || option.type === 'file' || option.type === 'yesno') {
    const known =
      option.type === 'yesno'
        ? ['true', 'false']
        : option.type === 'file'
          ? filesFor(option, files)
          : option.choices
    const names = option.type === 'yesno' ? { true: 'Yes', false: 'No' } : CHOICE_NAMES
    // A file can be gone. It stays visible, so that it is clear what the project asks for.
    const all = text && !known.includes(text) ? [text, ...known] : known
    return (
      <select {...shared}>
        <option value="">{option.type === 'file' ? 'No file' : 'Not chosen'}</option>
        {all.map((value) => (
          <option key={value} value={value}>
            {(names as Record<string, string>)[value] ?? value}
          </option>
        ))}
      </select>
    )
  }
  if (option.type === 'number' || option.type === 'whole') {
    return (
      <input
        {...shared}
        type="number"
        step={option.type === 'whole' ? 1 : 'any'}
        min={option.min ?? undefined}
        max={option.max ?? undefined}
        placeholder={shownValue(option.default)}
      />
    )
  }
  if (option.type === 'point') {
    return (
      <input
        {...shared}
        pattern="\s*-?\d+(\.\d+)?[\s;,]+-?\d+(\.\d+)?\s*"
        title="Two numbers: x and y"
        placeholder="x y"
        inputMode="text"
      />
    )
  }
  return <input {...shared} type={option.type === 'date' ? 'date' : 'text'} maxLength={500} />
}
