/**
 * The parameters that a calibration changes (Safari, 2012: m1–m6), with the ranges of
 * `rffm_wetspa.parameters` for a daily and an hourly time step.
 */
export const PARAMETERS: {
  name: string
  thesis: string
  meaning: string
  daily: string
  hourly: string
}[] = [
  {
    name: 'k_run',
    thesis: 'm1',
    meaning: 'Surface runoff exponent at low rainfall intensity',
    daily: '1 – 8',
    hourly: '1 – 25',
  },
  {
    name: 'p_max',
    thesis: 'm2',
    meaning: 'Rainfall intensity where the exponent reaches 1 (mm/step)',
    daily: '10 – 500, log',
    hourly: '10 – 200, log',
  },
  {
    name: 'k_ep',
    thesis: 'm3',
    meaning: 'Correction factor for potential evapotranspiration',
    daily: '0.5 – 1.5',
    hourly: '0.75 – 1.25',
  },
  {
    name: 'g_max',
    thesis: 'm4',
    meaning: 'Maximum groundwater storage (mm)',
    daily: '50 – 2000',
    hourly: '50 – 300',
  },
  {
    name: 'ki',
    thesis: 'm5',
    meaning: 'Interflow scaling factor',
    daily: '0.5 – 100, log',
    hourly: '0.1 – 25, log',
  },
  {
    name: 'kg',
    thesis: 'm6',
    meaning: 'Baseflow recession coefficient (1/step)',
    daily: '0.0001 – 0.1, log',
    hourly: '0.000001 – 0.01, log',
  },
]

export const meaning = (name: string) => PARAMETERS.find((p) => p.name === name)?.meaning
