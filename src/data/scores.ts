export const fixed = (v: number | null, digits: number) =>
  v === null ? '–' : v.toFixed(digits).replace('-', '−')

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
