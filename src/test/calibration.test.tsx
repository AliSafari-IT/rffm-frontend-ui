import { act, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter } from 'react-router'
import { RouterProvider } from 'react-router/dom'
import { describe, expect, it } from 'vitest'
import {
  TRUTH,
  bestIndex,
  dw,
  fromUnit,
  residualViews,
  sse,
  trajectories,
} from '../components/calibrationConceptModel'
import { PARAMETERS } from '../data/parameters'
import { routes } from '../routes'

describe('calibration concept model', () => {
  it('multi-start GML finds the global minimum and a local one', () => {
    const ends = trajectories.map((t) => t.phi.at(-1)!)
    const best = trajectories[bestIndex]!.points.at(-1)!
    // relative bounds (the AR(1) observation noise biases kSlow low, to about 0.67 x truth)
    expect(fromUnit(best[0]) / TRUTH.kFast).toBeGreaterThan(0.95)
    expect(fromUnit(best[0]) / TRUTH.kFast).toBeLessThan(1.05)
    expect(fromUnit(best[1]) / TRUTH.kSlow).toBeGreaterThan(0.6)
    expect(fromUnit(best[1]) / TRUTH.kSlow).toBeLessThan(0.8)
    // some starts stop in the local minimum with the constants swapped
    expect(ends.some((f) => f > 5 * Math.min(...ends))).toBe(true)
    expect(sse(TRUTH.kSlow, TRUTH.kFast)).toBeGreaterThan(sse(TRUTH.kFast, TRUTH.kSlow))
    // every GML step lowers the objective
    for (const t of trajectories) {
      t.phi.slice(1).forEach((f, i) => expect(f).toBeLessThan(t.phi[i]!))
    }
  })

  it('the ARIMA step whitens the Box-Cox residuals', () => {
    const r = residualViews()
    expect(r.dw.raw).toBeLessThan(1)
    expect(r.dw.eps).toBeGreaterThan(1.7)
    expect(r.phi1).toBeGreaterThan(0.5)
    expect(dw([1, -1, 1, -1])).toBeGreaterThan(2)
  })
})

describe('calibration page', () => {
  it('is in the navigation before the results and explains the PEST++ workflow', async () => {
    const router = createMemoryRouter(routes, { initialEntries: ['/'] })
    render(<RouterProvider router={router} />)
    const nav = screen.getByRole('navigation', { name: 'Main' })
    const labels = within(nav)
      .getAllByRole('link')
      .map((a) => a.textContent)
    expect(labels.indexOf('Calibration')).toBeLessThan(labels.indexOf('Results explorer'))
    await userEvent.click(within(nav).getByRole('link', { name: 'Calibration' }))
    expect(router.state.location.pathname).toBe('/calibration')
    expect(
      screen.getByRole('heading', { level: 1, name: 'Calibrating the RFFM model' }),
    ).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: /multi-start pestpp-glm/i })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: /PANTHER/ })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: /pestpp-ies/ })).toBeInTheDocument()
    expect(screen.getByRole('img', { name: /objective surface/i })).toBeInTheDocument()
    expect(screen.queryByText(/PD_MS2/)).toBeNull()
    expect(screen.getByText(/must be checked for each calibration/)).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Set up a calibration' })).toHaveAttribute(
      'href',
      '/runs/new-calibration',
    )
  })

  it('gives the parameters the ranges of rffm_wetspa.parameters', () => {
    expect(
      Object.fromEntries(PARAMETERS.map(({ name, daily, hourly }) => [name, [daily, hourly]])),
    ).toEqual({
      k_run: ['1 – 8', '1 – 25'],
      p_max: ['10 – 500, log', '10 – 200, log'],
      k_ep: ['0.5 – 1.5', '0.75 – 1.25'],
      g_max: ['50 – 2000', '50 – 300'],
      ki: ['0.5 – 100, log', '0.1 – 25, log'],
      kg: ['0.0001 – 0.1, log', '0.000001 – 0.01, log'],
    })
  })

  it('lets the reader pause the animation and pick a residual view', async () => {
    const router = createMemoryRouter(routes, { initialEntries: ['/calibration'] })
    render(<RouterProvider router={router} />)
    const figure = screen.getByRole('img', { name: /objective surface/i })
    await userEvent.click(screen.getByRole('button', { name: 'Pause animation' }))
    expect(screen.getByRole('button', { name: 'Play animation' })).toBeInTheDocument()
    // paused: the frames stop advancing
    const still = figure.innerHTML
    await new Promise((r) => setTimeout(r, 150))
    expect(figure.innerHTML).toBe(still)
    const tab = screen.getByRole('button', { name: 'ARIMA disturbances' })
    // the tabs sit outside any role="img", so screen readers can reach them
    expect(tab.closest('[role="img"]')).toBeNull()
    await userEvent.click(tab)
    expect(
      screen.getByRole('img', { name: /ARIMA disturbances at the best fit/ }),
    ).toBeInTheDocument()
  })

  it('stops the animation when the reader turns on reduced motion', async () => {
    let listener: (() => void) | undefined
    const mq = {
      matches: false,
      addEventListener: (_: string, f: () => void) => (listener = f),
      removeEventListener: () => {},
    }
    const original = window.matchMedia
    window.matchMedia = (() => mq) as unknown as typeof window.matchMedia
    try {
      const router = createMemoryRouter(routes, { initialEntries: ['/calibration'] })
      render(<RouterProvider router={router} />)
      expect(screen.getByRole('button', { name: 'Pause animation' })).toBeInTheDocument()
      mq.matches = true
      act(() => listener?.())
      expect(screen.getByRole('button', { name: 'Play animation' })).toBeInTheDocument()
    } finally {
      window.matchMedia = original
    }
  })

  it('the model page says RFFM is in development and cites its WetSpa basis', () => {
    const router = createMemoryRouter(routes, { initialEntries: ['/models/rffm'] })
    render(<RouterProvider router={router} />)
    expect(screen.getByText(/Status: under development/)).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Scientific basis' })).toBeInTheDocument()
    expect(screen.getByText(/Journal of Hydroinformatics/)).toBeInTheDocument()
    expect(screen.getByText(/Journal of Hydrologic Engineering/)).toBeInTheDocument()
    expect(screen.getByText(/DMIP2 basins in Oklahoma/)).toBeInTheDocument()
  })

  it('the model page no longer mentions PD_MS2 and links to the calibration page', () => {
    const router = createMemoryRouter(routes, { initialEntries: ['/models/rffm'] })
    render(<RouterProvider router={router} />)
    expect(screen.queryByText(/PD_MS2/)).toBeNull()
    expect(screen.getByRole('link', { name: /how calibration works/i })).toHaveAttribute(
      'href',
      '/calibration',
    )
  })
})
