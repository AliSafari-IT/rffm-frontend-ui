import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter } from 'react-router'
import { RouterProvider } from 'react-router/dom'
import { describe, expect, it } from 'vitest'
import { routes } from '../routes'

function renderAt(path: string) {
  const router = createMemoryRouter(routes, { initialEntries: [path] })
  render(<RouterProvider router={router} />)
  return router
}

describe('app', () => {
  it('shows the platform and its eight stages on the home page', () => {
    renderAt('/')
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent(/one platform/i)
    const stages = screen.getAllByRole('listitem').filter((li) => li.classList.contains('stage'))
    expect(stages).toHaveLength(8)
    expect(within(stages[0]!).getByText('Available')).toBeInTheDocument()
  })

  it('shows a hydrograph on the home page and says that its basin is invented', () => {
    renderAt('/')
    const picture = screen.getByRole('img', { name: /hydrograph of an invented basin/i })
    const paths = picture.querySelectorAll('path')
    expect(paths).toHaveLength(4) // rain, water, observed and modelled flow
    for (const path of paths) {
      expect(path.getAttribute('d')).toMatch(/^M[\d.,MLhvZ]+$/)
    }
    expect(screen.getByText(/example with an invented basin/i)).toBeInTheDocument()
  })

  it('navigates to the RFFM model page', async () => {
    const router = renderAt('/')
    const nav = screen.getByRole('navigation', { name: 'Main' })
    await userEvent.click(within(nav).getByRole('link', { name: 'RFFM model' }))
    expect(router.state.location.pathname).toBe('/models/rffm')
    expect(
      screen.getByRole('heading', { level: 1, name: 'RFFM hydrological model' }),
    ).toBeInTheDocument()
    expect(screen.getByText(/pestpp-glm\./)).toBeInTheDocument()
  })

  it('shows next to the logo that RFFM is in development, with a link to what is missing', async () => {
    const router = renderAt('/map')
    await userEvent.click(screen.getByRole('link', { name: 'In development' }))
    expect(router.state.location.pathname).toBe('/guide/limits')
    await userEvent.click(screen.getByRole('link', { name: 'RFFM home' }))
    expect(router.state.location.pathname).toBe('/')
  })

  it('sends the old WetSpa address to the RFFM model page', () => {
    const router = renderAt('/models/wetspa')
    expect(router.state.location.pathname).toBe('/models/rffm')
    expect(
      screen.getByRole('heading', { level: 1, name: 'RFFM hydrological model' }),
    ).toBeInTheDocument()
  })

  it('has skeleton routes for the planned views', () => {
    renderAt('/scenarios')
    expect(screen.getByRole('heading', { level: 1, name: 'Scenarios' })).toBeInTheDocument()
    expect(screen.getByText('Planned')).toBeInTheDocument()
  })

  it('shows a not-found page for unknown addresses', () => {
    renderAt('/no/such/page')
    expect(screen.getByRole('heading', { name: 'Page not found' })).toBeInTheDocument()
  })
})
