import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MAX_FILE_BYTES, parseResults, readResultsFile } from '../data/resultsFile'
import { Explorer } from '../pages/Explorer'

/** As written by `rffm-wetspa bundle` (rffm-wetspa docs/io-spec.md). */
const bundle = () => ({
  format: 'rffm-results',
  schema: 1,
  created: '2026-12-21T20:00:00Z',
  generator: 'rffm-wetspa 2.0.0',
  basin: { name: 'My basin', cells: 1998167, subbasins: 14, area_km2: 1798.35 as number | null },
  model: { name: 'wetspa', version: '2.0.0', variant: 'semi', routing: 'river' },
  dt_hours: 24,
  parameters: { ki: 1 },
  time: ['2001-01-01T00:00', '2001-01-02T00:00', '2001-01-03T00:00'],
  rain_mm: [3, 0, 1],
  discharge: {
    q_m3s: [1, 2, 1.5],
    qs_m3s: [0.5, 1, 0.5],
    qi_m3s: [0, 0, 0],
    qg_m3s: [0.5, 1, 1],
  } as Record<string, (number | null)[]>,
  balance_mm: {
    rain_mm: 4,
    et_mm: 1,
    surface_runoff_mm: 1,
    interflow_mm: 0,
    groundwater_flow_mm: 1.5,
  },
  metrics: {
    start: '2001-01-02T00:00',
    end: '2001-01-03T00:00',
    warmup_days: 1,
    scores: {
      nse: 0.71,
      nse_high: 0.77,
      rmod: 0.582,
      log_nse: null,
      kge: 0.8,
      pbias: 4.2,
      rmse: 0.2,
      am: 0.75,
      am_category: 'very good',
    },
  } as object | null,
})

const file = (content: unknown, name = 'results.json') =>
  new File([typeof content === 'string' ? content : JSON.stringify(content)], name, {
    type: 'application/json',
  })

describe('parseResults', () => {
  const problem = (change: (b: ReturnType<typeof bundle>) => void) => {
    const b = bundle()
    change(b)
    return () => parseResults(JSON.stringify(b))
  }

  it('reads a bundle', () => {
    const r = parseResults(JSON.stringify(bundle()))
    expect(r.time).toEqual(['2001-01-01', '2001-01-02', '2001-01-03'])
    expect(r.runs[0]).toMatchObject({ id: 'semi', series: { q: [1, 2, 1.5] } })
    expect(r.observed).toBeUndefined()
    expect(r.scores).toMatchObject({ nse: 0.71, log_nse: null, start: '2001-01-02' })
  })

  it('keeps the hour of steps shorter than a day', () => {
    expect(parseResults(JSON.stringify({ ...bundle(), dt_hours: 1 })).time[0]).toBe(
      '2001-01-01 00:00',
    )
  })

  it('says what is wrong with other files', () => {
    expect(() => parseResults('time,q\n1,2')).toThrow(/not valid JSON/)
    expect(() => parseResults('[1]')).toThrow(/not a results file/)
    expect(() => parseResults('{"schema":1}')).toThrow(/rffm-wetspa bundle/)
    expect(problem((b) => (b.schema = 2))).toThrow(/format version 2/)
    expect(problem((b) => delete b.discharge.q_m3s)).toThrow(/“q_m3s”/)
    expect(problem((b) => b.rain_mm.pop())).toThrow(/one value per time step/)
    expect(problem((b) => (b.time[1] = '<img>'))).toThrow(/dates/)
    expect(problem((b) => (b.model.variant = 'other'))).toThrow(/variant/)
    expect(problem((b) => (b.discharge.q_obs_m3s = [1]))).toThrow(/“q_obs_m3s”/)
  })

  it('refuses a huge file without reading it', async () => {
    const huge = file('{}')
    Object.defineProperty(huge, 'size', { value: MAX_FILE_BYTES + 1 })
    const text = vi.spyOn(huge, 'text')
    await expect(readResultsFile(huge)).rejects.toThrow(/too large/)
    expect(text).not.toHaveBeenCalled()
  })
})

describe('Explorer with a results file', () => {
  beforeEach(() => {
    const { basin, time, rain_mm } = parseResults(JSON.stringify(bundle()))
    const sample = { basin: { ...basin, name: 'Sample catchment' }, time, rain_mm, runs: [] }
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response(JSON.stringify(sample), { status: 200 })),
    )
  })
  afterEach(() => vi.unstubAllGlobals())

  const open = async (f: File) => {
    render(<Explorer />)
    await screen.findByRole('heading', { name: 'Sample catchment' })
    await userEvent.upload(screen.getByLabelText('Results file'), f)
  }

  it('shows the run, observed discharge and scores, and goes back to the sample', async () => {
    const b = bundle()
    b.discharge.q_obs_m3s = [1.1, null, 1.4]
    await open(file(b))
    expect(await screen.findByRole('heading', { name: 'My basin' })).toBeInTheDocument()
    expect(screen.getByRole('status')).toHaveTextContent('results.json')
    expect(screen.getByTestId('line-semi')).toBeInTheDocument()
    expect(screen.getByRole('row', { name: /Nash/ })).toHaveTextContent('0.71')
    expect(screen.getByRole('row', { name: /PBIAS/ })).toHaveTextContent('+4.2 %')
    expect(screen.getByRole('row', { name: /NSL/ })).toHaveTextContent('–')
    expect(screen.getByRole('row', { name: /NSH/ })).toHaveTextContent('0.77')

    const am = within(screen.getByRole('region', { name: 'Aggregated measure' }))
    expect(am.getByText('0.75')).toBeInTheDocument()
    expect(am.getByText('0.96')).toBeInTheDocument() // 1 − |MB|, from a bias of 4.2 %
    expect(am.getByRole('listitem', { current: true })).toHaveTextContent('very good')
    expect(fetch).toHaveBeenCalledTimes(1) // the sample only: the file is not sent anywhere

    fireEvent.change(screen.getByRole('slider'), { target: { value: '1' } })
    expect(screen.getByText(/Observed missing/)).toBeInTheDocument()
    await userEvent.click(screen.getByRole('checkbox', { name: 'Observed' }))
    expect(screen.queryByTestId('line-observed')).not.toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Back to the sample' }))
    expect(screen.getByRole('heading', { name: 'Sample catchment' })).toBeInTheDocument()
  })

  it('works without observed discharge, scores and area', async () => {
    const b = bundle()
    b.metrics = null
    b.basin.area_km2 = null
    await open(file(b))
    expect(await screen.findByRole('heading', { name: 'My basin' })).toBeInTheDocument()
    expect(screen.queryByTestId('line-observed')).not.toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: /Agreement/ })).not.toBeInTheDocument()
    expect(screen.queryByText('Area')).not.toBeInTheDocument()
  })

  it('explains a wrong file and keeps what is shown', async () => {
    await open(file('not json', 'notes.json'))
    expect(await screen.findByRole('alert')).toHaveTextContent('notes.json: This is not a results')
    expect(screen.getByRole('heading', { name: 'Sample catchment' })).toBeInTheDocument()
    await userEvent.upload(screen.getByLabelText('Results file'), file(bundle()))
    await waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument())
    expect(screen.getByRole('heading', { name: 'My basin' })).toBeInTheDocument()
  })
})
