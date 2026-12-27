export const fixed = (v: number | null, digits: number) =>
  v === null ? '–' : v.toFixed(digits).replace('-', '−')

/** With its sign, also above 0. */
export const signed = (v: number, digits: number) =>
  `${Number(v.toFixed(digits)) > 0 ? '+' : ''}${fixed(v, digits)}`

/** Classes of the aggregated measure (Safari et al. 2012; Safari & De Smedt 2015, Table 5). */
export const AM_CLASSES = [
  { name: 'excellent', range: 'above 0.85' },
  { name: 'very good', range: '0.70–0.85' },
  { name: 'good', range: '0.55–0.70' },
  { name: 'poor', range: '0.40–0.55' },
  { name: 'very poor', range: 'below 0.40' },
]

/** The class of an AM value, with the limits that rffm-wetspa uses. */
export function amClass(am: number): string {
  if (am > 0.85) return 'excellent'
  if (am > 0.7) return 'very good'
  if (am > 0.55) return 'good'
  return am > 0.4 ? 'poor' : 'very poor'
}

const CLEARLY = 0.15

/** What the validation says about the calibrated values, or '' when it says nothing special. */
export function validationVerdict(
  calibration: number | null,
  validation: number | null,
  before: number | null,
): string {
  if (calibration === null || validation === null) return ''
  if (before !== null && validation <= before) {
    return 'In the validation years, the calibrated values are not better than those before the calibration. Do not use them without looking at the data of both periods.'
  }
  if (calibration - validation >= CLEARLY) {
    return 'The fit is clearly worse in the validation years than in the calibration years. The values may follow the calibration years too closely, or the data of the two periods differ.'
  }
  return ''
}
