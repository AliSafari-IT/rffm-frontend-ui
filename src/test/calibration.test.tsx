import { render, screen, within } from '@testing-library/react'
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
import { routes } from '../routes'

describe('calibration concept model', () => {
  it('multi-start GML finds the global minimum and a local one', () => {
    const ends = trajectories.map((t) => t.phi.at(-1)!)
    const best = trajectories[bestIndex]!.points.at(-1)!
    expect(fromUnit(best[0])).toBeCloseTo(TRUTH.kFast, 1)
    expect(fromUnit(best[1])).toBeCloseTo(TRUTH.kSlow, 1)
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
  })

  it('lets the reader pause the animation and pick a residual view', async () => {
    const router = createMemoryRouter(routes, { initialEntries: ['/calibration'] })
    render(<RouterProvider router={router} />)
    const button = screen.getByRole('button', { name: /animation/i })
    await userEvent.click(button)
    expect(button.textContent).toMatch(/animation/i)
    await userEvent.click(screen.getByRole('button', { name: 'ARIMA disturbances' }))
    expect(
      screen.getByRole('img', { name: /ARIMA disturbances at the best fit/ }),
    ).toBeInTheDocument()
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
