import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { ModelResults } from '../data/sampleRuns'
import { Explorer } from '../pages/Explorer'

const run = (id: 'distributed' | 'semi', q: number[]) => ({
  id,
  label: id === 'semi' ? 'Semi-distributed' : 'Fully distributed',
  model: 'WetSpa',
  variant: id,
  series: { q, qs: q.map((v) => v / 2), qi: q.map(() => 0), qg: q.map((v) => v / 2) },
  balance_mm: {
    rain: 100,
    evapotranspiration: 50,
    surface_runoff: 20,
    interflow: 1,
    groundwater_flow: id === 'semi' ? 30 : 29.5,
  },
})

const SAMPLE: ModelResults = {
  basin: {
    name: 'Test catchment',
    description: 'A test.',
    cells: 4,
    subbasins: 2,
    area_km2: 0.04,
    dt_hours: 24,
  },
  time: ['2001-01-01', '2001-01-02'],
  rain_mm: [3, 0],
  runs: [
    run('distributed', [0.1, 0.2]),
    {
      ...run('semi', [0.1, 0.19]),
      vs_distributed: {
        nse: 0.98,
        volume_pct: -2.3,
        rmod: 0.96,
        am: 0.97,
        am_category: 'excellent',
      },
    },
  ],
}

afterEach(() => vi.unstubAllGlobals())

describe('Explorer', () => {
  it('loads the sample runs and lets the user switch series', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response(JSON.stringify(SAMPLE), { status: 200 })),
    )
    render(<Explorer />, { wrapper: MemoryRouter })
    expect(await screen.findByRole('heading', { name: 'Test catchment' })).toBeInTheDocument()
    expect(screen.getByTestId('line-distributed')).toBeInTheDocument()
    expect(screen.getByTestId('line-semi')).toBeInTheDocument()
    expect(screen.getByText(/2\.3 % less water/)).toBeInTheDocument()
    const am = screen.getByRole('region', { name: 'Aggregated measure' })
    expect(am).toHaveTextContent('0.97')
    expect(screen.getByText(/The sample has no observed discharge/)).toBeInTheDocument()
    // offered at the top and again where the scores would be
    expect(screen.getAllByRole('button', { name: 'Open results file' })).toHaveLength(2)
    expect(screen.getByRole('row', { name: /Groundwater flow/ })).toHaveTextContent('29.5')

    await userEvent.click(screen.getByRole('checkbox', { name: /Semi-distributed/ }))
    expect(screen.queryByTestId('line-semi')).not.toBeInTheDocument()

    await userEvent.selectOptions(screen.getByRole('combobox'), 'distributed')
    expect(screen.getByTestId('line-distributed-qg')).toBeInTheDocument()

    // hiding a run hides its components too, and showing it brings them back
    const dist = screen.getByRole('checkbox', { name: /Fully distributed/ })
    await userEvent.click(dist)
    expect(screen.queryByTestId('line-distributed-qg')).not.toBeInTheDocument()
    await userEvent.click(dist)
    expect(screen.getByTestId('line-distributed-qg')).toBeInTheDocument()
  })

  it('reports a failed load', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('', { status: 404 })),
    )
    render(<Explorer />, { wrapper: MemoryRouter })
    expect(await screen.findByRole('alert')).toHaveTextContent('HTTP 404')
  })
})
