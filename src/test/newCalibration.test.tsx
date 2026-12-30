import { act, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { isDay } from '../data/dates'
import type { ModelRunDetail } from '../data/api'
import { fewestRuns } from '../data/calibration'
import { perYear, readInspection } from '../data/inspection'
import { checkPeriods, EMPTY, periodPresets } from '../data/setup'
import { POLL_MS } from '../data/usePolling'
import { fakeApi, open, type Answer } from './fakeApi'

const ada = { id: 'a', email: 'ada@example.com', roles: ['modeler'] }
const computer = (seen: string | null) => ({
  id: 'c1',
  name: 'Laptop',
  created_at: '2026-12-21T10:00:00Z',
  last_seen_at: seen,
})
const CHECKS = 'GET /jobs?type=inspection&mine=true&limit=100'

const check = (change: Partial<ModelRunDetail> = {}): ModelRunDetail => ({
  id: 'check-1',
  type: 'inspection',
  owner_id: ada.id,
  config_path: 'oder/config.json',
  status: 'succeeded',
  attempts: 1,
  runner: 'Laptop',
  error: null,
  created_at: '2026-12-22T10:00:00Z',
  started_at: '2026-12-22T10:00:01Z',
  finished_at: '2026-12-22T10:00:02Z',
  needs_newer_runner: false,
  log: [],
  options: { validation_suffix: null },
  progress: null,
  ...change,
})

const JUMP = {
  severity: 'warning',
  code: 'flow_jump',
  message: 'Measured flow from 2010 on is on average 2.1 times as high.',
  table: 'flow',
  station: null,
  start: '2002-03-01T00:00',
  end: '2002-04-30T00:00',
}
const COPY = {
  severity: 'error',
  code: 'same_series',
  message: 'The rainfall table has exactly the same values as the evaporation table in 2010.',
  table: 'precipitation',
  station: 1,
  start: null,
  end: null,
}
const MONTHLY = {
  months: ['2001-12', '2002-01', '2002-02', '2002-03'],
  precipitation_mm: [30, 40, 50, null],
  evaporation_mm: [10, 20, 30, 40],
  flow_m3s: [1, 2, 3, 4],
}

const file = (change: object = {}) => ({
  format: 'rffm-inspection',
  schema: 1,
  created: '2026-12-22T10:00:02Z',
  generator: 'rffm-wetspa 2.0.0',
  basin: {
    name: 'Oder',
    start: '2001-12-01T00:00',
    end: '2002-03-31T00:00',
    steps: 121,
    dt_hours: 24,
    stations: { precipitation: 7, evaporation: 1, temperature: 0 },
    gridded: [],
    measured_flow: true,
    gauges: [],
    temperature: false,
    snow: false,
    grid: { rows: 2, columns: 2, cell_size_m: 100, cells: 4, subbasins: 3, area_km2: 1250 },
  },
  model: 'semi',
  parameters: [],
  findings: [],
  fingerprint: 'f1',
  monthly: null,
  ...change,
})

const answers = (more: Parameters<typeof fakeApi>[0] = {}) => ({
  'GET /me': [200, ada] as Answer,
  'GET /runners': [200, [computer(new Date().toISOString())]] as Answer,
  [CHECKS]: [200, [check()]] as Answer,
  'GET /jobs/check-1': [200, check()] as Answer,
  'GET /jobs/check-1/results': [200, file()] as Answer,
  'GET /jobs?limit=50&offset=0&map_steps=false': [200, []] as Answer,
  ...more,
})

const PAGE = '/runs/new-calibration'
const summary = () => screen.getByRole('complementary', { name: 'Your calibration' })

// This jsdom has no localStorage of its own.
beforeEach(() => {
  const saved = new Map<string, string>()
  vi.stubGlobal('localStorage', {
    getItem: (key: string) => saved.get(key) ?? null,
    setItem: (key: string, value: string) => void saved.set(key, value),
  })
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

describe('basin and model', () => {
  it('chooses nothing for the modeler, and keeps the choices through a reload', async () => {
    fakeApi(answers())
    open(PAGE)
    const basin = await screen.findByRole('radio', { name: /oder.*7 rain stations.*1,250 km²/ })
    expect(screen.getByText('Laptop is connected.')).toBeInTheDocument()
    const radios = screen.getAllByRole('radio')
    expect(radios).toHaveLength(3)
    for (const radio of radios) expect(radio).not.toBeChecked()
    expect(within(summary()).getByText('Choose a basin')).toBeInTheDocument()
    expect(within(summary()).getByText('Choose what to minimise')).toBeInTheDocument()

    await userEvent.click(basin)
    await userEvent.click(screen.getByRole('radio', { name: /checked in the full grid/ }))
    expect(within(summary()).queryByText(/Choose a (basin|model)/)).not.toBeInTheDocument()

    document.body.innerHTML = ''
    open(PAGE)
    expect(await screen.findByRole('radio', { name: /oder/ })).toBeChecked()
    expect(screen.getByRole('radio', { name: /checked in the full grid/ })).toBeChecked()
  })

  it('still shows a basin after a hundred checks of another one', async () => {
    const many = Array.from({ length: 100 }, (_, i) =>
      check({ id: `n${i}`, config_path: 'nida/config.json', status: 'failed' }),
    )
    fakeApi(answers({ [CHECKS]: [200, many], [`${CHECKS}&offset=100`]: [200, [check()]] }))
    open(PAGE)
    expect(await screen.findByRole('radio', { name: /oder/ })).toBeInTheDocument()
    expect(screen.getByRole('radio', { name: /nida/ })).toBeInTheDocument()
  })

  it('can be used with the keyboard only', async () => {
    fakeApi(answers())
    open(PAGE)
    const basin = await screen.findByRole('radio', { name: /oder/ })
    while (document.activeElement !== basin) {
      await userEvent.tab()
      expect(document.body).not.toHaveFocus() // past the end of the page
    }
    await userEvent.keyboard(' ')
    expect(basin).toBeChecked()
    const next = screen.getByRole('button', { name: 'Next: Input data' })
    while (document.activeElement !== next) {
      await userEvent.tab()
      expect(document.body).not.toHaveFocus()
    }
    await userEvent.keyboard('{Enter}')
    expect(await screen.findByRole('heading', { name: 'Input data of oder' })).toBeInTheDocument()
  })

  it('says when no computer is linked, or when it is switched off', async () => {
    fakeApi(answers({ 'GET /runners': [200, []] }))
    open(PAGE)
    expect(await screen.findByRole('link', { name: 'Set up a computer' })).toBeInTheDocument()

    document.body.innerHTML = ''
    fakeApi(answers({ 'GET /runners': [200, [computer('2026-12-01T10:00:00Z')]] }))
    open(PAGE)
    expect(await screen.findByText('Your computer is not connected.')).toBeInTheDocument()
  })

  it('adds a basin by checking its input data', async () => {
    let checks: ModelRunDetail[] = []
    fakeApi(
      answers({
        [CHECKS]: () => [200, checks],
        'POST /jobs': (body) => {
          expect(body).toEqual({
            type: 'inspection',
            config_path: 'oder/config.json',
            options: { validation_suffix: '_2' },
          })
          checks = [check({ status: 'queued' })]
          return [201, checks[0]]
        },
      }),
    )
    open(PAGE)
    expect(await screen.findByText(/No basin was checked yet/)).toBeInTheDocument()
    await userEvent.type(screen.getByLabelText(/Its settings file/), ' oder/config.json')
    await userEvent.type(screen.getByLabelText(/second set of tables/), '_2')
    await userEvent.click(screen.getByRole('button', { name: 'Add and check the input data' }))
    expect(await screen.findByRole('radio', { name: /oder.*are being checked/ })).toBeChecked()
  })
})

describe('input data', () => {
  const openData = async (more: Parameters<typeof fakeApi>[0]) => {
    localStorage.setItem('rffm.calibration.a', JSON.stringify({ path: 'oder/config.json' }))
    const calls = fakeApi(answers(more))
    open(`${PAGE}?step=data`)
    await screen.findByRole('heading', { name: 'Input data of oder' })
    return calls
  }

  it('asks for a basin first', async () => {
    fakeApi(answers())
    open(`${PAGE}?step=data`)
    expect(await screen.findByText(/Choose a basin first/)).toBeInTheDocument()
  })

  it('blocks on an error and wants a tick for each warning, until the data change', async () => {
    let fingerprint = 'f1'
    let findings = [COPY, JUMP]
    let checks = [check()]
    const result = (): Answer => [200, file({ findings, fingerprint })]
    await openData({
      [CHECKS]: () => [200, checks],
      'GET /jobs/check-1/results': result,
      'GET /jobs/check-2': [200, check({ id: 'check-2' })],
      'GET /jobs/check-2/results': result,
      'POST /jobs': () => {
        findings = [JUMP]
        fingerprint = 'f2'
        checks = [check({ id: 'check-2' }), ...checks]
        return [201, checks[0]]
      },
    })
    expect(await screen.findByText('Must be fixed')).toBeInTheDocument()
    expect(screen.getByText(COPY.message)).toBeInTheDocument()
    expect(within(summary()).getByText('Fix 1 problem in the input data')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('checkbox', { name: /I know this/ }))
    expect(screen.getByRole('checkbox')).toBeChecked()

    await userEvent.click(screen.getByRole('button', { name: 'Check again' }))
    expect(
      await within(summary()).findByText('Look at 1 warning in the input data'),
    ).toBeInTheDocument()
    expect(screen.getByRole('checkbox')).not.toBeChecked()
    await userEvent.click(screen.getByRole('checkbox'))
    expect(within(summary()).getByText('Checked')).toBeInTheDocument()
  })

  it('says why a check waits, and shows the result when it is there', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    let latest = check({ status: 'queued' })
    await openData({ [CHECKS]: () => [200, [latest]] })
    expect(screen.getByText(/The check waits. It starts when/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Check again' })).toBeDisabled()

    latest = check({ status: 'queued', needs_newer_runner: true })
    await act(() => vi.advanceTimersByTimeAsync(POLL_MS))
    expect(screen.getByText(/waits for a newer runner/)).toBeInTheDocument()

    latest = check()
    await act(() => vi.advanceTimersByTimeAsync(POLL_MS))
    expect(await screen.findByText(/No problems/)).toBeInTheDocument()
  })

  it('tries again when the result could not be loaded', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    let works = false
    await openData({
      'GET /jobs/check-1/results': () => (works ? [200, file()] : [503, { detail: 'Busy.' }]),
    })
    expect(await screen.findByText(/not available right now/)).toBeInTheDocument()
    works = true
    await act(() => vi.advanceTimersByTimeAsync(POLL_MS))
    expect(await screen.findByText(/No problems/)).toBeInTheDocument()
  })

  it('says why a check did not work', async () => {
    await openData({
      [CHECKS]: [200, [check({ status: 'failed', error: 'P.txt is missing.\n\nPut it back.' })]],
    })
    expect(screen.getByText(/P.txt is missing\./)).toBeInTheDocument()
    expect(screen.getByText('Put it back.')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /technical log of this check/ })).toBeInTheDocument()
    expect(within(summary()).getByText('Check the input data again')).toBeInTheDocument()
  })

  it('explains how to share monthly values, and draws them when they are there', async () => {
    await openData({})
    expect(await screen.findByText('share_monthly_values = true')).toBeInTheDocument()
    expect(screen.queryByRole('slider')).not.toBeInTheDocument()

    document.body.innerHTML = ''
    await openData({
      'GET /jobs/check-1/results': [200, file({ monthly: MONTHLY, findings: [JUMP] })],
    })
    expect(await screen.findByRole('img', { name: /Measured flow.*highest month 4/ })).toBeVisible()
    expect(document.querySelectorAll('.monthly .shade')).toHaveLength(1)
    const slider = screen.getByRole('slider', { name: 'Month' })
    expect(slider).toHaveAttribute('aria-valuetext', expect.stringContaining('Rainfall 30 mm'))
    await userEvent.click(screen.getByText('Show the numbers per year'))
    expect(screen.getByRole('row', { name: /2001 \(1 months?\) 30 10 1.00/ })).toBeInTheDocument()
    expect(
      screen.getByRole('row', { name: /2002 \(3 months\) Not complete 90 3.00/ }),
    ).toBeInTheDocument()
  })
})

/** Six parameters are searched by default, as in rffm-wetspa. */
const PARAMETERS = [
  ...['k_run', 'p_max', 'k_ep', 'g_max', 'ki'].map((name) => ({
    name,
    unit: '-',
    meaning: `Meaning of ${name}`,
    value: 2,
    lower: 1,
    upper: 25,
    log: false,
    calibrated: true,
  })),
  {
    name: 'kg',
    unit: '1/d',
    meaning: 'Groundwater recession',
    value: 0.01,
    lower: 0.0001,
    upper: 0.2,
    log: true,
    calibrated: true,
  },
  {
    name: 'k_ss',
    unit: '-',
    meaning: 'Initial soil moisture',
    value: 1,
    lower: 0.1,
    upper: 2,
    log: false,
    calibrated: false,
  },
  {
    name: 't0',
    unit: '°C',
    meaning: 'Snow threshold',
    value: 0,
    lower: -2,
    upper: 2,
    log: false,
    calibrated: false,
  },
]

const long = (change: object = {}) =>
  file({
    basin: { ...file().basin, start: '2000-01-01T00:00', end: '2010-12-31T00:00' },
    parameters: PARAMETERS,
    ...change,
  })

const DATES = {
  calStart: '2001-01-01',
  calEnd: '2006-12-31',
  valStart: '2007-01-01',
  valEnd: '2010-12-31',
}
const READY = {
  path: 'oder/config.json',
  distributed: false,
  dates: DATES,
  objective: 'nse',
}

async function openStep(
  step: string,
  saved: object = READY,
  more: Parameters<typeof fakeApi>[0] = {},
) {
  document.body.innerHTML = ''
  localStorage.setItem('rffm.calibration.a', JSON.stringify(saved))
  fakeApi(answers({ 'GET /jobs/check-1/results': [200, long()], ...more }))
  const router = open(`${PAGE}?step=${step}`)
  await within(await screen.findByRole('complementary')).findByText('Checked')
  return router
}

describe('periods', () => {
  it('fills in dates only when asked, and stays before a change in flow', async () => {
    const jump = { ...JUMP, start: '2008-01-01T00:00' }
    await openStep(
      'periods',
      { path: READY.path, accepted: { fingerprint: 'f1', keys: [] } },
      {
        'GET /jobs/check-1/results': [200, long({ findings: [] })],
      },
    )
    expect(screen.getByLabelText('Calibration starts')).toHaveValue('')
    await userEvent.click(screen.getByRole('button', { name: 'Use the whole record' }))
    expect(screen.getByLabelText('Calibration starts')).toHaveValue('2000-12-31')
    expect(screen.getByLabelText('Validation ends')).toHaveValue('2010-12-31')
    expect(screen.getByText('These periods fit together.')).toBeInTheDocument()

    const data = readInspection(long({ findings: [jump] }))
    const preset = periodPresets(data).find((p) => p.label.startsWith('Stay before'))
    expect(preset?.dates.valEnd).toBe('2007-12-31')
    const notes = checkPeriods({ ...EMPTY, dates: DATES }, data).notes
    expect(notes).toEqual([expect.stringContaining('The validation years include the change')])
  })

  it.each([
    ['ends before it starts', { calEnd: '2000-06-01' }, /calibration period ends before/],
    ['outside the record', { valEnd: '2011-06-01' }, /validation period is not inside the data/],
    ['overlaps', { calEnd: '2007-01-01' }, /overlap/],
  ])('refuses a period that %s', async (_, change, message) => {
    await openStep('periods', { ...READY, dates: { ...DATES, ...change } })
    expect(screen.getByText(message)).toBeInTheDocument()
    expect(within(summary()).getAllByText('Correct the periods').length).toBeGreaterThan(0)
  })

  it('warns about a short warm-up and about calibration only', async () => {
    await openStep('periods', { ...READY, dates: { ...DATES, calStart: '2000-03-01' } })
    expect(screen.getByText(/The warm-up is 60 days/)).toBeInTheDocument()
    await userEvent.click(screen.getByLabelText('Use no validation years'))
    expect(screen.getByText(/^Calibration only/)).toBeInTheDocument()
    expect(screen.queryByLabelText('Validation starts')).not.toBeInTheDocument()
  })
})

describe('objective, parameters and search', () => {
  it('chooses no objective', async () => {
    await openStep('objective', { ...READY, objective: null })
    const radios = screen.getAllByRole('radio')
    expect(radios).toHaveLength(7)
    for (const radio of radios) expect(radio).not.toBeChecked()
    await userEvent.click(screen.getByRole('radio', { name: /Kling–Gupta/ }))
    expect(screen.getByText(/What Kling–Gupta \(KGE\) looks at/)).toBeInTheDocument()
  })

  it('checks the ranges, and goes back to the suggested ones', async () => {
    await openStep('parameters')
    // Snow parameters mean nothing in a basin without snow.
    expect(screen.queryByText('t0')).not.toBeInTheDocument()
    const lowest = screen.getByLabelText('Lowest kg')
    for (const [text, message] of [
      ['0', 'must be above 0'],
      ['0.3', 'must be below the highest'],
      ['0.05', 'present value is outside'],
      ['x', 'Enter two numbers'],
    ] as const) {
      await userEvent.clear(lowest)
      await userEvent.type(lowest, text)
      expect(screen.getByRole('alert')).toHaveTextContent(message)
    }
    await userEvent.click(screen.getByRole('button', { name: /Back to the suggested/ }))
    expect(lowest).toHaveValue('0.0001')
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    // Beyond the usual range is allowed, but the modeler hears about it.
    expect(screen.queryByText(/beyond the usual range/)).not.toBeInTheDocument()
    await userEvent.clear(lowest)
    await userEvent.type(lowest, '0.00001')
    expect(screen.getByText(/beyond the usual range, 0.0001 to/)).toBeInTheDocument()
    expect(within(summary()).queryByText(/Correct the/)).not.toBeInTheDocument()
    for (const { name } of PARAMETERS.slice(0, 6)) {
      await userEvent.click(screen.getByRole('checkbox', { name: new RegExp(`^${name}`) }))
    }
    expect(within(summary()).getByText('Choose at least one parameter')).toBeInTheDocument()
  })

  it.each([
    [24, '1 day', 'for daily models', 'mm per day'],
    [1, '1 hour', 'for hourly models', 'mm per hour'],
    [6, '6 hours', 'only for hourly and daily models', 'mm per 6 hours'],
  ])('says which time step the ranges are for: %i hours', async (hours, step, kind, unit) => {
    const data = long({
      basin: { ...long().basin, dt_hours: hours },
      parameters: PARAMETERS.map((p) => ({
        ...p,
        unit: p.name === 'p_max' ? 'mm/step' : p.unit,
        range_source: p.name === 'kg' ? 'Source two' : 'Source one',
      })),
    })
    await openStep('parameters', READY, { 'GET /jobs/check-1/results': [200, data] })
    expect(
      screen.getByText(`This basin has a time step of ${step}.`).parentElement,
    ).toHaveTextContent(kind)
    expect(screen.getByText(new RegExp(`Meaning of p_max \\(${unit}\\)`))).toBeInTheDocument()
    await userEvent.click(screen.getByText('Where the suggested ranges come from'))
    expect(screen.getByText('k_run, p_max, k_ep, g_max, ki:')).toBeInTheDocument()
    // A changed range shows the suggested one.
    expect(screen.queryByText(/^Suggested: /)).not.toBeInTheDocument()
    const highest = screen.getByLabelText('Highest k_run')
    await userEvent.clear(highest)
    await userEvent.type(highest, '10')
    expect(screen.getByText('Suggested: 1 to 25')).toBeInTheDocument()
  })

  it('does not call the ranges of an older check daily or hourly', async () => {
    await openStep('parameters')
    expect(screen.getByText(/older version of RFFM and do not follow/)).toBeInTheDocument()
    expect(screen.queryByText('Where the suggested ranges come from')).not.toBeInTheDocument()
  })

  it.each([
    ['nse', false, 379],
    ['am', false, 373],
    ['boxcox', false, 380],
    ['boxcox_arima', false, 384],
    ['nse', true, 381],
  ])('counts the model runs for %s, full grid %s: %i', async (objective, distributed, total) => {
    await openStep('search', { ...READY, objective, distributed })
    expect(screen.getByRole('row', { name: `Total ${total}` })).toBeInTheDocument()
  })

  it('counts a test of the parameters, and refuses what the model would refuse', async () => {
    await openStep('search')
    await userEvent.click(screen.getByRole('radio', { name: /GML/ }))
    const budget = screen.getByLabelText(/Model runs for the search/)
    await userEvent.clear(budget)
    await userEvent.type(budget, '9')
    expect(screen.getByText('Enter a whole number from 10 to 5000.')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('radio', { name: /Only test the parameters/ }))
    expect(screen.getByRole('row', { name: 'Total 71' })).toBeInTheDocument()
    // The smallest budgets of rffm-wetspa (check_budget) for six parameters.
    expect(fewestRuns('gml', 'boxcox')).toBe(25)
    expect(fewestRuns('gml', 'boxcox_arima')).toBe(30)
    expect(fewestRuns('dds', 'boxcox')).toBe(4)
  })

  it('does not let GML use an objective without squares', async () => {
    await openStep('search', { ...READY, objective: 'am', search: { method: 'gml' } })
    expect(screen.getByRole('radio', { name: /GML/ })).toBeDisabled()
    expect(screen.getByRole('alert')).toHaveTextContent('This method cannot use the objective')
  })

  it('tells the time from an earlier calibration of the basin', async () => {
    const options = { budget: 300, objective: 'nse', method: 'dds', trajectories: 10 }
    const earlier = check({
      id: 'cal-0',
      type: 'calibrate_basin',
      started_at: '2026-12-22T10:00:00Z',
      finished_at: '2026-12-22T12:00:00Z',
      options: { ...options, warmup_days: 365, validation_suffix: null, distributed: false },
    })
    await openStep('search', READY, {
      'GET /jobs?limit=50&offset=0&map_steps=false': [200, [earlier]],
      'GET /jobs/cal-0': [200, earlier],
    })
    expect((await screen.findAllByText(/About 2\.0 hours/)).length).toBeGreaterThan(0)
  })
})

describe('the review', () => {
  const button = () => screen.getByRole('button', { name: /^Start the/ })

  it.each([
    ['model', { distributed: null }, 'Choose a model'],
    ['periods', { dates: {} }, 'Choose the calibration and validation periods'],
    ['objective', { objective: null }, 'Choose what to minimise'],
  ])('cannot start without the %s', async (_, change, text) => {
    await openStep('review', { ...READY, ...change })
    expect(button()).toBeDisabled()
    await userEvent.click(screen.getByRole('button', { name: text }))
    expect(screen.queryByRole('button', { name: /^Start the/ })).not.toBeInTheDocument()
  })

  it('cannot start without a basin', async () => {
    fakeApi(answers())
    open(`${PAGE}?step=review`)
    expect(await screen.findByRole('button', { name: 'Choose a basin' })).toBeInTheDocument()
    expect(button()).toBeDisabled()
  })

  it('sends exactly what it shows, and only once', async () => {
    const sent = vi.fn()
    const job = check({ id: 'cal-1', type: 'calibrate_basin', status: 'queued', options: null })
    const saved = {
      ...READY,
      parameters: { p_max: { on: false }, kg: { upper: '0.1' } },
      search: { seed: '7' },
    }
    const router = await openStep('review', saved, {
      'GET /jobs/check-1': [200, check({ options: { validation_suffix: '_2' } })],
      'POST /jobs': (body) => {
        sent(body)
        return [201, job]
      },
      'GET /jobs/cal-1': [200, job],
    })
    expect(
      screen.getByText(/^Calibrate oder .* 5 parameters that make 1 − NSE as small as possible/),
    ).toBeInTheDocument()
    expect(screen.getByRole('row', { name: /^Random start number 7 You/ })).toBeInTheDocument()
    expect(screen.getByRole('row', { name: /^Search method DDS Suggested/ })).toBeInTheDocument()
    expect(screen.getByRole('row', { name: /^Parameters .*kg: 0.0001 to 0.1 You/ })).toBeVisible()
    act(() => {
      button().click()
      button().click()
    })
    await vi.waitFor(() => expect(router.state.location.pathname).toBe('/runs/cal-1'))
    const range = { lower: 1, upper: 25 }
    expect(sent.mock.calls).toEqual([
      [
        {
          type: 'calibrate_basin',
          config_path: 'oder/config.json',
          options: {
            budget: 300,
            objective: 'nse',
            method: 'dds',
            trajectories: 10,
            seed: 7,
            distributed: false,
            warmup_days: 366,
            validation_suffix: '_2',
            calibration: { start: '2001-01-01', end: '2006-12-31' },
            validation: { start: '2007-01-01', end: '2010-12-31' },
            params: ['k_run', 'k_ep', 'g_max', 'ki', 'kg'],
            ranges: {
              k_run: range,
              k_ep: range,
              g_max: range,
              ki: range,
              kg: { lower: 0.0001, upper: 0.1 },
            },
            fingerprint: 'f1',
          },
        },
      ],
    ])
  })

  it('can be tried again when the start did not work', async () => {
    let works = false
    const job = check({ id: 'cal-1', type: 'calibrate_basin', status: 'queued', options: null })
    const sent = vi.fn<(body: { options: object }) => void>()
    const router = await openStep(
      'review',
      { ...READY, objective: null, noValidation: true, search: { onlyTest: true } },
      {
        'POST /jobs': (body) => {
          sent(body as { options: object })
          return works ? [201, job] : [409, { detail: 'Try again later.' }]
        },
        'GET /jobs/cal-1': [200, job],
      },
    )
    await userEvent.click(button())
    expect(await screen.findByText('Try again later.')).toBeInTheDocument()
    works = true
    await userEvent.click(button())
    await vi.waitFor(() => expect(router.state.location.pathname).toBe('/runs/cal-1'))
    const options = sent.mock.lastCall?.[0].options
    expect(options).toMatchObject({ budget: 0 })
    for (const left of ['objective', 'method', 'validation']) {
      expect(options).not.toHaveProperty(left)
    }
  })

  it('takes the basin from a link, and forgets the dates of the one before', async () => {
    localStorage.setItem(
      'rffm.calibration.a',
      JSON.stringify({ ...READY, path: 'nida/config.json' }),
    )
    fakeApi(answers({ 'GET /jobs/check-1/results': [200, long()] }))
    open(`${PAGE}?settings=oder/config.json`)
    const basin = await screen.findByRole('radio', { name: /oder/ })
    await vi.waitFor(() => expect(basin).toBeChecked())
    expect(
      within(summary()).getAllByText('Choose the calibration and validation periods'),
    ).toHaveLength(2)
  })

  it('takes the periods of a project from the link', async () => {
    fakeApi(answers({ 'GET /jobs/check-1/results': [200, long()] }))
    const days = ['2001-01-01', '2003-12-31', '2004-01-01', '2006-12-31']
    open(`${PAGE}?settings=oder/config.json&periods=${days.join()}`)
    await vi.waitFor(() => {
      const kept = JSON.parse(localStorage.getItem('rffm.calibration.a') ?? '{}')
      expect(Object.values(kept.dates ?? {})).toEqual(days)
    })
  })

  it('knows the days that do not exist', () => {
    expect(['2001-02-29', '2004-02-29', '2004-02-30', '2004-13-01', ''].map(isDay)).toEqual([
      false,
      true,
      false,
      false,
      false,
    ])
  })
})

describe('the file of a check', () => {
  it('is refused when it is something else or damaged', () => {
    for (const wrong of [
      null,
      { format: 'rffm-results' },
      file({ schema: 2 }),
      file({ findings: [{ severity: 'error' }] }),
      file({ monthly: { ...MONTHLY, flow_m3s: [1] } }),
      file({ fingerprint: undefined }),
      file({ parameters: [{ name: 'kg' }] }),
    ]) {
      expect(() => readInspection(wrong)).toThrow()
    }
  })

  it('may come from tables that could not be read', () => {
    const { basin } = file()
    const data = readInspection(file({ basin: { ...basin, start: null, end: null, grid: null } }))
    expect(data).toMatchObject({ start: null, cells: null, areaKm2: null })
  })

  it('leaves out a variable that is given as grids', () => {
    const data = readInspection(file({ monthly: { ...MONTHLY, precipitation_mm: null } }))
    expect(data.monthly && perYear(data.monthly)[0]?.precipitation).toBeNull()
  })
})
