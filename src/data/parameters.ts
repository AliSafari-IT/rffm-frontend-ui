/**
 * The parameters that a calibration changes (Safari, 2012: m1–m6), with the ranges of
 * `rffm_wetspa.parameters`.
 */
export const PARAMETERS: { name: string; thesis: string; meaning: string; range: string }[] = [
  {
    name: 'k_run',
    thesis: 'm1',
    meaning: 'Surface runoff exponent at low rainfall intensity',
    range: '1 – 25',
  },
  {
    name: 'p_max',
    thesis: 'm2',
    meaning: 'Rainfall intensity where the exponent reaches 1 (mm/step)',
    range: '10 – 500, log',
  },
  {
    name: 'k_ep',
    thesis: 'm3',
    meaning: 'Correction factor for potential evapotranspiration',
    range: '0.75 – 1.5',
  },
  { name: 'g_max', thesis: 'm4', meaning: 'Maximum groundwater storage (mm)', range: '50 – 500' },
  { name: 'ki', thesis: 'm5', meaning: 'Interflow scaling factor', range: '0.5 – 20, log' },
  {
    name: 'kg',
    thesis: 'm6',
    meaning: 'Baseflow recession coefficient (1/step)',
    range: '0.0001 – 0.2 per day, log',
  },
]

export const meaning = (name: string) => PARAMETERS.find((p) => p.name === name)?.meaning
